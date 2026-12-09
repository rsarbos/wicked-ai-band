"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.estimateTempoFromSamples = estimateTempoFromSamples;
exports.midiToFretPosition = midiToFretPosition;
exports.transcribeAudioToExercise = transcribeAudioToExercise;
const music_1 = require("../types/music");
const pitchDetector_1 = require("./pitchDetector");
/**
 * Estimate tempo (BPM) and first downbeat offset from a mono PCM buffer
 * using 10ms RMS onset-flux autocorrelation across 65..150 BPM.
 */
function estimateTempoFromSamples(mono, sampleRate) {
    const hop = Math.max(1, Math.floor(sampleRate * 0.01)); // 10 ms per frame
    const frames = Math.floor(mono.length / hop);
    if (frames < 80) {
        return { bpm: 90, firstBeatSec: 0, confidence: 0 };
    }
    const rms = new Float32Array(frames);
    for (let f = 0; f < frames; f++) {
        let sum = 0;
        const offset = f * hop;
        for (let i = 0; i < hop; i++) {
            const v = mono[offset + i];
            sum += v * v;
        }
        rms[f] = Math.sqrt(sum / hop);
    }
    // Half-wave rectified onset flux
    const onset = new Float32Array(frames);
    for (let f = 1; f < frames; f++) {
        const diff = rms[f] - rms[f - 1];
        onset[f] = diff > 0 ? diff : 0;
    }
    // Choose an active 16s analysis window so quiet intros on full MP3s don't skew BPM
    let windowStart = 0;
    const windowLen = Math.min(frames, 1600);
    if (frames > 1600) {
        const midStart = Math.floor(frames * 0.25);
        let earlyEnergy = 0;
        let midEnergy = 0;
        for (let f = 0; f < windowLen; f++)
            earlyEnergy += onset[f];
        for (let f = midStart; f < Math.min(frames, midStart + windowLen); f++)
            midEnergy += onset[f];
        if (midEnergy > earlyEnergy * 1.45) {
            windowStart = midStart;
        }
    }
    const maxFrames = Math.min(frames - windowStart, windowLen);
    let bestBpm = 90;
    let bestScore = -1;
    let totalScore = 0;
    let count = 0;
    for (let bpm = 65; bpm <= 150; bpm++) {
        const lagFrames = Math.round((60 / bpm) * 100); // 100 frames/sec
        if (lagFrames <= 0 || lagFrames >= maxFrames - 4)
            continue;
        let corr = 0;
        for (let f = 0; f < maxFrames - lagFrames; f++) {
            corr += onset[windowStart + f] * onset[windowStart + f + lagFrames];
        }
        // Slight preference for mid-tempo 80..125 BPM to avoid half/double-time lock
        const prior = bpm >= 80 && bpm <= 125 ? 1.08 : 1.0;
        const weighted = (corr / (maxFrames - lagFrames)) * prior;
        totalScore += weighted;
        count++;
        if (weighted > bestScore) {
            bestScore = weighted;
            bestBpm = bpm;
        }
    }
    // Find strongest onset near the beginning (first 2.0s) as beat-1 anchor
    const searchLimit = Math.min(frames, 200);
    let peakFrame = 0;
    let peakVal = 0;
    for (let f = 0; f < searchLimit; f++) {
        if (onset[f] > peakVal) {
            peakVal = onset[f];
            peakFrame = f;
        }
    }
    const avgScore = count > 0 ? totalScore / count : 0;
    const confidence = avgScore > 1e-9 ? Math.min(1, bestScore / (avgScore * 3)) : 0;
    return {
        bpm: bestBpm,
        firstBeatSec: (peakFrame * hop) / sampleRate,
        confidence,
    };
}
function midiToFretPosition(targetMidi, anchorFret = 5) {
    // Clamp into playable standard guitar range E2 (40) .. G5 (79)
    let midi = targetMidi;
    while (midi < 40)
        midi += 12;
    while (midi > 79)
        midi -= 12;
    let best = null;
    for (const s of music_1.STRINGS) {
        const fret = midi - s.baseMidi;
        if (fret < 0 || fret > 15)
            continue;
        const inBox = fret >= anchorFret && fret <= anchorFret + 4;
        const distFromAnchor = Math.abs(fret - (anchorFret + 1.5));
        const score = (inBox ? 0 : 12) + distFromAnchor;
        const offset = Math.max(0, Math.min(3, fret - anchorFret));
        const finger = fret === 0 ? undefined : (offset + 1);
        if (!best || score < best.score) {
            best = { string: s.num, fret, finger, score };
        }
    }
    if (!best) {
        return { string: 3, fret: 5, finger: 1, midi: 60 };
    }
    return { string: best.string, fret: best.fret, finger: best.finger, midi };
}
/**
 * Auto-transcribe a mono audio buffer into a full-duration playable Exercise + BackingData.
 */
function transcribeAudioToExercise(mono, sampleRate, opts) {
    const est = estimateTempoFromSamples(mono, sampleRate);
    const bpm = opts.forcedBpm ? Math.max(50, Math.min(140, opts.forcedBpm)) : Math.max(55, Math.min(140, est.bpm));
    const availableSec = Math.max(2, mono.length / sampleRate - est.firstBeatSec);
    const secPerBar = music_1.BEATS_PER_BAR * (60 / bpm);
    const fullSongBars = Math.max(4, Math.min(180, Math.ceil(availableSec / secPerBar)));
    const totalBars = opts.maxBars ?? fullSongBars;
    const totalSteps = totalBars * music_1.BEATS_PER_BAR * 2; // eighth-note grid
    const secPerEighth = 60 / bpm / 2;
    const frameSize = 2048;
    const detected = [];
    for (let step = 0; step < totalSteps; step++) {
        const startSample = Math.floor((est.firstBeatSec + step * secPerEighth) * sampleRate);
        if (startSample + frameSize >= mono.length)
            break;
        const slice = mono.subarray(startSample, startSample + frameSize);
        const res = (0, pitchDetector_1.analyzePitchFrame)(slice, sampleRate, {
            noiseGatePct: 4,
            clarityThreshold: 0.65,
        });
        if (res.valid) {
            detected.push({ step, midi: res.midi, clarity: res.clarity });
        }
    }
    const merged = [];
    for (const d of detected) {
        const prev = merged[merged.length - 1];
        if (prev && prev.midi === d.midi && d.step <= prev.startStep + prev.durSteps + 1) {
            prev.durSteps = Math.max(prev.durSteps, d.step - prev.startStep + 1);
        }
        else {
            merged.push({ startStep: d.step, durSteps: 1, midi: d.midi });
        }
    }
    // If audio was purely percussive/silent in window, provide a playable root pulse chart
    if (merged.length === 0) {
        for (let bar = 0; bar < totalBars; bar++) {
            merged.push({ startStep: bar * 8, durSteps: 2, midi: 57 });
            merged.push({ startStep: bar * 8 + 4, durSteps: 2, midi: 60 });
        }
    }
    // Determine most common pitch class as Root
    const pcCounts = new Array(12).fill(0);
    for (const m of merged) {
        pcCounts[((m.midi % 12) + 12) % 12] += m.durSteps;
    }
    let rootPc = 9; // A default
    let bestCount = -1;
    for (let pc = 0; pc < 12; pc++) {
        if (pcCounts[pc] > bestCount) {
            bestCount = pcCounts[pc];
            rootPc = pc;
        }
    }
    const keyLabel = music_1.NOTE_NAMES[rootPc];
    const rootBassMidi = 40 + (((rootPc - 4) % 12 + 12) % 12);
    const anchorFret = Math.max(1, Math.min(10, rootBassMidi - 40 || 5));
    const noteCap = Math.max(24, totalBars * 8);
    const notes = merged.slice(0, noteCap).map((m, idx, arr) => {
        const pos = midiToFretPosition(m.midi, anchorFret);
        const gBeat = m.startStep * 0.5;
        const bar = Math.floor(gBeat / music_1.BEATS_PER_BAR) + 1;
        const beat = (gBeat % music_1.BEATS_PER_BAR) + 1;
        const durationBeats = Math.max(0.5, Math.min(3.5, m.durSteps * 0.5));
        let articulation = pos.fret === 0 ? 'open' : 'strum';
        let slideToFret;
        const next = arr[idx + 1];
        if (next && pos.fret > 0) {
            const nextPos = midiToFretPosition(next.midi, anchorFret);
            if (nextPos.string === pos.string && Math.abs(nextPos.fret - pos.fret) >= 1 && Math.abs(nextPos.fret - pos.fret) <= 3) {
                articulation = 'slide';
                slideToFret = nextPos.fret;
            }
        }
        return {
            id: `auto-${idx + 1}`,
            bar,
            beat,
            durationBeats,
            string: pos.string,
            fret: pos.fret,
            finger: pos.finger,
            midi: pos.midi,
            noteName: (0, music_1.midiToName)(pos.midi),
            intervalRole: (0, music_1.intervalRoleFromMidi)(pos.midi, rootBassMidi),
            articulation,
            slideToFret,
            vibratoExpected: durationBeats >= 1.25 && articulation !== 'open',
            isStarPower: idx % 4 === 2,
        };
    });
    // Scale context dots from observed pitch classes inside [anchorFret..anchorFret+4]
    const seenPcs = new Set(notes.map((n) => ((n.midi - rootBassMidi) % 12 + 12) % 12));
    seenPcs.add(0);
    seenPcs.add(7);
    const scaleContextDots = [];
    for (const s of music_1.STRINGS) {
        for (let f = Math.max(0, anchorFret - 1); f <= Math.min(15, anchorFret + 4); f++) {
            const pc = ((s.baseMidi + f - rootBassMidi) % 12 + 12) % 12;
            if (seenPcs.has(pc)) {
                scaleContextDots.push({ string: s.num, fret: f, isRoot: pc === 0 });
            }
        }
    }
    // Per-bar chord estimation (carry forward previous harmonic root on quiet/percussive bars)
    const chordProgression = [];
    const chords = [];
    const bassRoots = [];
    let prevBarRoot = rootBassMidi;
    for (let b = 1; b <= totalBars; b++) {
        const barNotes = notes.filter((n) => n.bar === b);
        const barRoot = barNotes[0] ? 40 + ((((barNotes[0].midi % 12) - 4 + 12) % 12)) : prevBarRoot;
        prevBarRoot = barRoot;
        const barName = music_1.NOTE_NAMES[((barRoot % 12) + 12) % 12];
        const hasMinorThird = barNotes.some((n) => ((n.midi - barRoot) % 12 + 12) % 12 === 3);
        chordProgression.push(hasMinorThird ? `${barName}m7` : `${barName}7`);
        chords.push([barRoot, barRoot + (hasMinorThird ? 3 : 4), barRoot + 7, barRoot + 10]);
        bassRoots.push(barRoot);
    }
    const exercise = {
        id: `audio-${Date.now()}`,
        title: opts.title,
        subtitle: `Casper Auto-Transcribed · ${totalBars} bars · ${bpm} BPM · Key of ${keyLabel}`,
        totalBars,
        groove: {
            key: keyLabel,
            mode: 'minor_pentatonic',
            style: 'rock_drive',
            tempoBpm: bpm,
            chordProgression,
        },
        scaleContextDots,
        notes,
    };
    return {
        exercise,
        backing: { chords, bassRoots },
        detectedBpm: bpm,
        firstBeatSec: est.firstBeatSec,
    };
}
