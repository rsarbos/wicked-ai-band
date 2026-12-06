"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateDynamicExercise = generateDynamicExercise;
const music_1 = require("../types/music");
const KEY_TO_SEMITONE = {
    C: 0,
    'C#': 1,
    DB: 1,
    D: 2,
    'D#': 3,
    EB: 3,
    E: 4,
    F: 5,
    'F#': 6,
    GB: 6,
    G: 7,
    'G#': 8,
    AB: 8,
    A: 9,
    'A#': 10,
    BB: 10,
    B: 11,
};
const MODE_INTERVALS = {
    major_pentatonic: [0, 2, 4, 7, 9],
    minor_pentatonic: [0, 3, 5, 7, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    mixolydian: [0, 2, 4, 5, 7, 9, 10],
    lydian: [0, 2, 4, 6, 7, 9, 11],
    blues: [0, 3, 5, 6, 7, 10],
};
const MODE_LABELS = {
    major_pentatonic: 'Major Pentatonic',
    minor_pentatonic: 'Minor Pentatonic',
    dorian: 'Dorian',
    mixolydian: 'Mixolydian',
    lydian: 'Lydian',
    blues: 'Blues',
};
const STYLE_LABELS = {
    bass_groove: 'Bass Rhythm Pocket',
    blues_shuffle: 'Blues Shuffle',
    funk_pocket: 'Funk Pocket',
    rock_drive: 'Melodic Rock Drive',
    ambient_drone: 'Ambient Sustain',
};
function normalizeKey(rawKey) {
    const upper = rawKey.trim().toUpperCase();
    const semi = KEY_TO_SEMITONE[upper];
    if (semi !== undefined) {
        return { label: music_1.NOTE_NAMES[semi], semitone: semi };
    }
    return { label: 'A', semitone: 9 };
}
function buildChordProgression(keyLabel, rootMidi, mode) {
    const iv = (offset) => rootMidi + offset;
    const nameAt = (offset) => music_1.NOTE_NAMES[((rootMidi + offset) % 12 + 12) % 12];
    if (mode === 'dorian') {
        const ivRoot = nameAt(5);
        const iiRoot = nameAt(2);
        return {
            chordProgression: [`${keyLabel}m7`, `${ivRoot}9`, `${keyLabel}m7`, `${iiRoot}m7-${nameAt(7)}7`],
            backing: {
                chords: [
                    [iv(0), iv(3), iv(7), iv(10)],
                    [iv(5), iv(9), iv(12), iv(14)],
                    [iv(0), iv(3), iv(7), iv(10)],
                    [iv(2), iv(5), iv(9), iv(12)],
                ],
                bassRoots: [iv(0), iv(5), iv(0), iv(2)],
            },
        };
    }
    if (mode === 'mixolydian' || mode === 'blues') {
        const ivName = nameAt(5);
        const vName = nameAt(7);
        return {
            chordProgression: [`${keyLabel}7`, `${ivName}9`, `${keyLabel}7`, `${vName}7-${ivName}7`],
            backing: {
                chords: [
                    [iv(0), iv(4), iv(7), iv(10)],
                    [iv(5), iv(9), iv(12), iv(15)],
                    [iv(0), iv(4), iv(7), iv(10)],
                    [iv(7), iv(11), iv(14), iv(17)],
                ],
                bassRoots: [iv(0), iv(5), iv(0), iv(7)],
            },
        };
    }
    if (mode === 'lydian') {
        const iiName = nameAt(2);
        return {
            chordProgression: [
                `${keyLabel}maj7`,
                `${iiName}/${keyLabel}`,
                `${keyLabel}maj7#11`,
                `${nameAt(11)}m7-${nameAt(7)}`,
            ],
            backing: {
                chords: [
                    [iv(0), iv(4), iv(7), iv(11)],
                    [iv(0), iv(6), iv(9), iv(14)],
                    [iv(0), iv(4), iv(6), iv(11)],
                    [iv(7), iv(11), iv(14), iv(18)],
                ],
                bassRoots: [iv(0), iv(0), iv(0), iv(7)],
            },
        };
    }
    if (mode === 'minor_pentatonic') {
        const ivName = nameAt(5);
        const b7Name = nameAt(10);
        return {
            chordProgression: [`${keyLabel}m7`, `${ivName}m7`, `${keyLabel}m7`, `${b7Name}7`],
            backing: {
                chords: [
                    [iv(0), iv(3), iv(7), iv(10)],
                    [iv(5), iv(8), iv(12), iv(15)],
                    [iv(0), iv(3), iv(7), iv(10)],
                    [iv(10), iv(14), iv(17), iv(20)],
                ],
                bassRoots: [iv(0), iv(5), iv(0), iv(10)],
            },
        };
    }
    // major_pentatonic
    const ivName = nameAt(5);
    const vName = nameAt(7);
    return {
        chordProgression: [`${keyLabel}maj7`, `${ivName}6`, `${keyLabel}maj7`, `${vName}9`],
        backing: {
            chords: [
                [iv(0), iv(4), iv(7), iv(11)],
                [iv(5), iv(9), iv(12), iv(14)],
                [iv(0), iv(4), iv(7), iv(11)],
                [iv(7), iv(11), iv(14), iv(17)],
            ],
            bassRoots: [iv(0), iv(5), iv(0), iv(7)],
        },
    };
}
function fingerForFret(fret, anchorFret) {
    if (fret <= 0)
        return undefined;
    const offset = Math.max(0, Math.min(3, fret - anchorFret));
    return (offset + 1);
}
function generateDynamicExercise(req) {
    const { label: keyLabel, semitone } = normalizeKey(req.key);
    const tempoBpm = Math.max(50, Math.min(140, Math.round(req.tempoBpm)));
    const intervals = MODE_INTERVALS[req.mode];
    const intervalSet = new Set(intervals);
    // Low E open = E (semitone 4 -> MIDI 40). Pick comfortable anchor fret on strings 6..1
    const rawEAnchor = ((semitone - 4) % 12 + 12) % 12;
    const anchorFret = rawEAnchor === 0 ? 0 : rawEAnchor <= 2 ? rawEAnchor + 12 : rawEAnchor;
    const windowMin = Math.max(0, anchorFret);
    const windowMax = Math.min(15, windowMin + 4);
    // Root MIDI in guitar bass register (40..51)
    const rootMidi = 40 + rawEAnchor;
    const { chordProgression, backing } = buildChordProgression(keyLabel, rootMidi, req.mode);
    // Build scaleContextDots inside the [windowMin..windowMax] box
    const scaleContextDots = [];
    const allowedStrings = req.style === 'bass_groove' ? [6, 5, 4, 3] : [6, 5, 4, 3, 2, 1];
    const candidates = [];
    for (const sNum of allowedStrings) {
        const baseMidi = music_1.STRINGS[(0, music_1.stringIdx)(sNum)].baseMidi;
        for (let f = windowMin; f <= windowMax; f++) {
            const midi = baseMidi + f;
            const pc = ((midi - rootMidi) % 12 + 12) % 12;
            if (intervalSet.has(pc)) {
                const isRoot = pc === 0;
                scaleContextDots.push({ string: sNum, fret: f, isRoot });
                candidates.push({ string: sNum, fret: f, midi, isRoot });
            }
        }
    }
    // Order candidates from lowest pitch to highest pitch for smooth voice-leading
    candidates.sort((a, b) => a.midi - b.midi);
    const pool = req.style === 'bass_groove'
        ? candidates.filter((c) => c.string >= 3)
        : candidates.filter((c) => c.string <= 4);
    const activePool = pool.length >= 4 ? pool : candidates;
    // 8-note rhythmic template across 4 bars (0..16 global beats)
    const phraseBeats = req.style === 'funk_pocket'
        ? [
            { gBeat: 0.25, dur: 1.0 },
            { gBeat: 1.5, dur: 1.25 },
            { gBeat: 4.0, dur: 1.0 },
            { gBeat: 5.5, dur: 1.5 },
            { gBeat: 8.25, dur: 1.0 },
            { gBeat: 9.75, dur: 1.25 },
            { gBeat: 12.25, dur: 1.25 },
            { gBeat: 14.0, dur: 1.75 },
        ]
        : req.style === 'ambient_drone'
            ? [
                { gBeat: 0.25, dur: 1.75 },
                { gBeat: 2.25, dur: 1.5 },
                { gBeat: 4.0, dur: 1.75 },
                { gBeat: 6.0, dur: 1.75 },
                { gBeat: 8.25, dur: 1.5 },
                { gBeat: 10.0, dur: 1.75 },
                { gBeat: 12.25, dur: 1.5 },
                { gBeat: 14.0, dur: 1.8 },
            ]
            : [
                { gBeat: 0.25, dur: 1.35 },
                { gBeat: 2.0, dur: 1.5 },
                { gBeat: 4.0, dur: 1.25 },
                { gBeat: 5.75, dur: 1.75 },
                { gBeat: 8.25, dur: 1.35 },
                { gBeat: 10.0, dur: 1.5 },
                { gBeat: 12.25, dur: 1.4 },
                { gBeat: 14.0, dur: 1.8 },
            ];
    // Deterministic melodic contour indices
    const rootIdx = Math.max(0, activePool.findIndex((c) => c.isRoot));
    const contourOffsets = [0, 2, 3, 4, 3, 1, 2, 0];
    const notes = phraseBeats.map((slot, idx) => {
        const picked = activePool[(rootIdx + contourOffsets[idx]) % activePool.length];
        const bar = Math.floor(slot.gBeat / 4) + 1;
        const beat = (slot.gBeat % 4) + 1;
        let articulation = picked.fret === 0 ? 'open' : 'strum';
        let slideToFret;
        let bendSemitones;
        if (picked.fret > 0) {
            if ((req.preferSlides || req.style === 'rock_drive' || req.style === 'bass_groove') && idx === 2 && picked.fret + 2 <= 15) {
                articulation = 'slide';
                slideToFret = picked.fret + 2;
            }
            else if ((req.preferBends || req.style === 'blues_shuffle') && idx === 3 && picked.string <= 3) {
                articulation = 'bend';
                bendSemitones = 1;
            }
            else if ((req.preferHopo || req.style === 'funk_pocket') && idx === 5) {
                articulation = 'hopo';
            }
        }
        const vibratoExpected = req.preferVibrato !== undefined
            ? req.preferVibrato && idx % 2 === 1
            : (req.style === 'ambient_drone' || idx === 1 || idx === 3 || idx === 7) && articulation !== 'open';
        return {
            id: `dyn-${keyLabel}-${req.mode}-${idx + 1}`,
            bar,
            beat,
            durationBeats: slot.dur,
            string: picked.string,
            fret: picked.fret,
            finger: fingerForFret(picked.fret, windowMin),
            midi: picked.midi,
            noteName: (0, music_1.midiToName)(picked.midi),
            intervalRole: (0, music_1.intervalRoleFromMidi)(picked.midi, rootMidi),
            articulation,
            slideToFret,
            bendSemitones,
            vibratoExpected,
            isStarPower: idx === 2 || idx === 3 || idx === 6 || idx === 7,
        };
    });
    const groove = {
        key: keyLabel,
        mode: req.mode,
        style: req.style,
        tempoBpm,
        chordProgression,
    };
    const modeLabel = MODE_LABELS[req.mode];
    const styleLabel = STYLE_LABELS[req.style];
    const title = req.title ?? `${keyLabel} ${modeLabel} · ${styleLabel}`;
    const subtitle = req.subtitle ??
        `Ghost Live ${keyLabel} ${modeLabel} · 4 bars · ${tempoBpm} BPM · Frets ${windowMin}–${windowMax}`;
    const exercise = {
        id: `ghost-${keyLabel.toLowerCase()}-${req.mode}-${tempoBpm}`,
        title,
        subtitle,
        totalBars: 4,
        groove,
        scaleContextDots,
        notes,
    };
    return { exercise, backing };
}
