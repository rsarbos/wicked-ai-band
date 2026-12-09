"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = __importDefault(require("node:test"));
const curriculum_1 = require("../src/academy/curriculum");
const pitchDetector_1 = require("../src/audio/pitchDetector");
const songAnalyzer_1 = require("../src/audio/songAnalyzer");
const exerciseGenerator_1 = require("../src/ghost/exerciseGenerator");
const intentEngine_1 = require("../src/ghost/intentEngine");
const onboardingStore_1 = require("../src/onboarding/onboardingStore");
const presets_1 = require("../src/presets");
const music_1 = require("../src/types/music");
function makeSineFrame(freq, amp, sampleRate = 48000, size = 2048) {
    const buf = new Float32Array(size);
    for (let i = 0; i < size; i++) {
        buf[i] = amp * Math.sin((2 * Math.PI * freq * i) / sampleRate);
    }
    return buf;
}
(0, node_test_1.default)('DSP: silence below noise gate stays idle/invalid', () => {
    const silent = new Float32Array(2048);
    const res = (0, pitchDetector_1.analyzePitchFrame)(silent, 48000, { noiseGatePct: 12, clarityThreshold: 0.72 });
    strict_1.default.equal(res.valid, false);
    strict_1.default.equal(res.nearestString, null);
    strict_1.default.equal(res.db, -96);
});
(0, node_test_1.default)('DSP: aperiodic noise above gate fails clarity threshold', () => {
    const noise = new Float32Array(2048);
    // Deterministic pseudo-random signal
    let seed = 1337;
    for (let i = 0; i < noise.length; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        noise[i] = ((seed / 0xffffffff) * 2 - 1) * 0.4;
    }
    const res = (0, pitchDetector_1.analyzePitchFrame)(noise, 48000, { noiseGatePct: 10, clarityThreshold: 0.72 });
    strict_1.default.equal(res.valid, false);
    strict_1.default.ok(res.clarity < 0.72);
});
(0, node_test_1.default)('DSP: rejects out-of-band 40 Hz hum and 1116 Hz C#6 idle noise', () => {
    const hum = makeSineFrame(40, 0.5);
    const highLock = makeSineFrame(1116, 0.5);
    strict_1.default.equal((0, pitchDetector_1.analyzePitchFrame)(hum, 48000, { noiseGatePct: 10, clarityThreshold: 0.72 }).valid, false);
    strict_1.default.equal((0, pitchDetector_1.analyzePitchFrame)(highLock, 48000, { noiseGatePct: 10, clarityThreshold: 0.72 }).valid, false);
});
(0, node_test_1.default)('DSP: YIN accurately detects standard guitar strings and nearest string badge', () => {
    const cases = [
        { freq: 82.41, expectedName: 'E2', expectedMidi: 40, badge: 'E2' },
        { freq: 110.0, expectedName: 'A2', expectedMidi: 45, badge: 'A2' },
        { freq: 146.83, expectedName: 'D3', expectedMidi: 50, badge: 'D3' },
        { freq: 196.0, expectedName: 'G3', expectedMidi: 55, badge: 'G3' },
        { freq: 246.94, expectedName: 'B3', expectedMidi: 59, badge: 'B3' },
        { freq: 329.63, expectedName: 'E4', expectedMidi: 64, badge: 'e4' },
        { freq: 440.0, expectedName: 'A4', expectedMidi: 69, badge: 'e4' },
    ];
    for (const c of cases) {
        const buf = makeSineFrame(c.freq, 0.35);
        const res = (0, pitchDetector_1.analyzePitchFrame)(buf, 48000, { noiseGatePct: 10, clarityThreshold: 0.72 });
        strict_1.default.equal(res.valid, true, `Expected ${c.expectedName} to be valid`);
        strict_1.default.equal(res.midi, c.expectedMidi);
        strict_1.default.equal(res.noteName, c.expectedName);
        strict_1.default.equal(res.nearestString, c.badge);
        strict_1.default.ok(Math.abs(res.cents) <= 5, `Expected |cents| <= 5 for ${c.expectedName}, got ${res.cents}`);
        strict_1.default.ok(res.clarity >= 0.95, `Expected high clarity for pure ${c.expectedName}`);
    }
});
(0, node_test_1.default)('Schema: all presets conform to spec §5 string/midi invariants', () => {
    for (const [id, ex] of Object.entries(presets_1.PRESETS)) {
        strict_1.default.equal(ex.totalBars, 4, `${id} should have 4 bars`);
        for (const n of ex.notes) {
            strict_1.default.ok(n.string >= 1 && n.string <= 6);
            const expectedMidi = music_1.STRINGS[(0, music_1.stringIdx)(n.string)].baseMidi + n.fret;
            strict_1.default.equal(n.midi, expectedMidi, `${id}:${n.id} midi mismatch`);
        }
    }
});
(0, node_test_1.default)('Ghost: parses "Ghost, play a bass rhythm in G at 85 BPM" and generates full dynamic session', () => {
    const actions = (0, intentEngine_1.parseGhostIntent)('Ghost, play a bass rhythm in G at 85 BPM', 78);
    strict_1.default.equal(actions.length, 1);
    strict_1.default.equal(actions[0].type, 'generate_exercise');
    if (actions[0].type !== 'generate_exercise')
        return;
    strict_1.default.equal(actions[0].request.key, 'G');
    strict_1.default.equal(actions[0].request.style, 'bass_groove');
    strict_1.default.equal(actions[0].request.tempoBpm, 85);
    const { exercise, backing } = (0, exerciseGenerator_1.generateDynamicExercise)(actions[0].request);
    strict_1.default.equal(exercise.groove.key, 'G');
    strict_1.default.equal(exercise.groove.tempoBpm, 85);
    strict_1.default.equal(exercise.groove.chordProgression.length, 4);
    strict_1.default.equal(backing.chords.length, 4);
    strict_1.default.equal(backing.bassRoots.length, 4);
    strict_1.default.ok(exercise.notes.length >= 8);
    strict_1.default.ok(exercise.scaleContextDots.some((d) => d.isRoot));
    for (const n of exercise.notes) {
        strict_1.default.equal(n.midi, music_1.STRINGS[(0, music_1.stringIdx)(n.string)].baseMidi + n.fret);
        strict_1.default.ok(n.bar >= 1 && n.bar <= 4);
        strict_1.default.ok(n.beat >= 1 && n.beat < 5);
    }
});
(0, node_test_1.default)('Ghost: parses stem solo/mute, bar loops, tempo, wait mode, and calibration commands', () => {
    const solo = (0, intentEngine_1.parseGhostIntent)('solo drums and bass', 78);
    strict_1.default.equal(solo[0].type, 'stem_control');
    if (solo[0].type === 'stem_control') {
        const byStem = Object.fromEntries(solo[0].updates.map((u) => [u.stem, u.muted]));
        strict_1.default.deepEqual(byStem, { drums: false, bass: false, chords: true, lead: true });
    }
    const mute = (0, intentEngine_1.parseGhostIntent)('mute lead guitar', 78);
    strict_1.default.equal(mute[0].type, 'stem_control');
    if (mute[0].type === 'stem_control') {
        strict_1.default.deepEqual(mute[0].updates, [{ stem: 'lead', muted: true }]);
    }
    const loop = (0, intentEngine_1.parseGhostIntent)('loop bars 1 to 2', 78);
    strict_1.default.equal(loop[0].type, 'transport_control');
    if (loop[0].type === 'transport_control') {
        strict_1.default.deepEqual(loop[0].loopRange, [1, 2]);
    }
    const slow = (0, intentEngine_1.parseGhostIntent)('slow down to 65 bpm', 78);
    strict_1.default.equal(slow[0].type, 'transport_control');
    if (slow[0].type === 'transport_control') {
        strict_1.default.equal(slow[0].tempoBpm, 65);
    }
    const wait = (0, intentEngine_1.parseGhostIntent)('turn on wait mode', 78);
    strict_1.default.equal(wait[0].type, 'transport_control');
    if (wait[0].type === 'transport_control') {
        strict_1.default.equal(wait[0].waitMode, true);
    }
    const cal = (0, intentEngine_1.parseGhostIntent)('calibrate noise floor', 78);
    strict_1.default.equal(cal[0].type, 'calibrate_silence');
});
(0, node_test_1.default)('Phase 4: estimateTempoFromSamples detects 100 BPM pulse grid', () => {
    const sampleRate = 44100;
    const durationSec = 8;
    const buf = new Float32Array(sampleRate * durationSec);
    const beatIntervalSamples = Math.round((60 / 100) * sampleRate);
    for (let start = 0; start < buf.length - 4000; start += beatIntervalSamples) {
        for (let i = 0; i < 3500; i++) {
            const env = Math.exp(-i / 700);
            buf[start + i] = env * 0.7 * Math.sin((2 * Math.PI * 110 * i) / sampleRate);
        }
    }
    const est = (0, songAnalyzer_1.estimateTempoFromSamples)(buf, sampleRate);
    strict_1.default.ok(Math.abs(est.bpm - 100) <= 3, `Expected ~100 BPM, got ${est.bpm}`);
});
(0, node_test_1.default)('Phase 4: transcribeAudioToExercise converts melody buffer into playable fretboard chart', () => {
    const sampleRate = 48000;
    const bpm = 120; // 0.5 sec per beat
    const secPerBeat = 60 / bpm;
    const totalSec = 8; // 4 bars @ 120 BPM
    const buf = new Float32Array(sampleRate * totalSec);
    // 4-bar melody: A3 (220Hz), C4 (261.63Hz), D4 (293.66Hz), E4 (329.63Hz)
    const melody = [
        { beat: 0, freq: 220.0 },
        { beat: 4, freq: 261.63 },
        { beat: 8, freq: 293.66 },
        { beat: 12, freq: 329.63 },
    ];
    for (const note of melody) {
        const start = Math.floor(note.beat * secPerBeat * sampleRate);
        const len = Math.floor(1.5 * secPerBeat * sampleRate);
        for (let i = 0; i < len && start + i < buf.length; i++) {
            buf[start + i] = 0.4 * Math.sin((2 * Math.PI * note.freq * i) / sampleRate);
        }
    }
    const result = (0, songAnalyzer_1.transcribeAudioToExercise)(buf, sampleRate, {
        title: 'Test Song',
        maxBars: 4,
        forcedBpm: 120,
    });
    strict_1.default.equal(result.exercise.title, 'Test Song');
    strict_1.default.equal(result.detectedBpm, 120);
    strict_1.default.equal(result.exercise.totalBars, 4);
    strict_1.default.ok(result.exercise.notes.length >= 4);
    strict_1.default.ok(result.exercise.scaleContextDots.length > 0);
    for (const n of result.exercise.notes) {
        strict_1.default.ok(n.string >= 1 && n.string <= 6);
        strict_1.default.ok(n.fret >= 0 && n.fret <= 15);
        strict_1.default.equal(n.midi, music_1.STRINGS[(0, music_1.stringIdx)(n.string)].baseMidi + n.fret);
    }
});
(0, node_test_1.default)('Phase 4: transcribeAudioToExercise spans the full song duration (>4 bars) when maxBars is omitted', () => {
    const sampleRate = 48000;
    const bpm = 120; // 2 sec per bar
    const secPerBeat = 60 / bpm;
    const totalBarsExpected = 12;
    const totalSec = totalBarsExpected * 4 * secPerBeat; // 24 seconds
    const buf = new Float32Array(sampleRate * totalSec);
    // Place alternating notes in every bar across all 12 bars
    for (let bar = 0; bar < totalBarsExpected; bar++) {
        const freq = bar % 2 === 0 ? 220.0 : 293.66;
        const start = Math.floor(bar * 4 * secPerBeat * sampleRate);
        const len = Math.floor(1.5 * secPerBeat * sampleRate);
        for (let i = 0; i < len && start + i < buf.length; i++) {
            buf[start + i] = 0.4 * Math.sin((2 * Math.PI * freq * i) / sampleRate);
        }
    }
    const fullResult = (0, songAnalyzer_1.transcribeAudioToExercise)(buf, sampleRate, {
        title: 'Full Track',
        forcedBpm: 120,
    });
    strict_1.default.ok(fullResult.exercise.totalBars >= 11 && fullResult.exercise.totalBars <= 13, `Expected ~12 bars, got ${fullResult.exercise.totalBars}`);
    strict_1.default.equal(fullResult.backing.chords.length, fullResult.exercise.totalBars);
    strict_1.default.equal(fullResult.backing.bassRoots.length, fullResult.exercise.totalBars);
    const maxChartedBar = Math.max(...fullResult.exercise.notes.map((n) => n.bar));
    strict_1.default.ok(maxChartedBar >= 10, `Expected charted notes past bar 10 across full song, got max bar ${maxChartedBar}`);
});
(0, node_test_1.default)('Phase 5 Academy: all 5 tracks and 10 lessons conform to spec §5 and track mastery', () => {
    strict_1.default.equal(curriculum_1.ACADEMY_TRACKS.length, 5);
    strict_1.default.equal(curriculum_1.ACADEMY_LESSONS.length, 10);
    const trackIds = new Set(curriculum_1.ACADEMY_TRACKS.map((t) => t.id));
    for (const lesson of curriculum_1.ACADEMY_LESSONS) {
        strict_1.default.ok(trackIds.has(lesson.trackId), `Unknown track ${lesson.trackId}`);
        strict_1.default.equal(lesson.backing.chords.length, lesson.exercise.totalBars);
        strict_1.default.equal(lesson.backing.bassRoots.length, lesson.exercise.totalBars);
        strict_1.default.ok(lesson.exercise.notes.length >= 6);
        for (const n of lesson.exercise.notes) {
            strict_1.default.equal(n.midi, music_1.STRINGS[(0, music_1.stringIdx)(n.string)].baseMidi + n.fret);
        }
    }
    let progress = (0, curriculum_1.saveLessonResult)({}, 'acad-1-1', 600, 60);
    strict_1.default.equal(progress['acad-1-1'].completed, false);
    strict_1.default.equal(progress['acad-1-1'].bestScore, 600);
    progress = (0, curriculum_1.saveLessonResult)(progress, 'acad-1-1', 1200, 88);
    strict_1.default.equal(progress['acad-1-1'].completed, true);
    strict_1.default.equal(progress['acad-1-1'].bestScore, 1200);
    strict_1.default.equal(progress['acad-1-1'].bestAccuracy, 88);
    strict_1.default.equal(progress['acad-1-1'].attempts, 2);
});
(0, node_test_1.default)('Onboarding: 8-step tour, Mission 001 open strings, and contextual hint dismissal', () => {
    strict_1.default.equal(onboardingStore_1.TOUR_STEPS.length, 8);
    strict_1.default.deepEqual(onboardingStore_1.TOUR_STEPS.map((s) => s.targetId), [
        'playing-arena',
        'neck-radar',
        'previz-map',
        'academy-index',
        'ghost-console',
        'audio-tuner',
        'stem-isolator',
        'performance-controls',
    ]);
    strict_1.default.equal(onboardingStore_1.MISSION_001_STRINGS.length, 6);
    strict_1.default.deepEqual(onboardingStore_1.MISSION_001_STRINGS.map((s) => s.midi), [40, 45, 50, 55, 59, 64]);
    const mission = (0, onboardingStore_1.createMission001Session)();
    strict_1.default.equal(mission.exercise.notes.length, 6);
    for (const n of mission.exercise.notes) {
        strict_1.default.equal(n.fret, 0);
        strict_1.default.equal(n.articulation, 'open');
        strict_1.default.equal(n.midi, music_1.STRINGS[(0, music_1.stringIdx)(n.string)].baseMidi);
    }
    strict_1.default.ok(onboardingStore_1.CONTEXTUAL_HINTS.neck_radar);
    strict_1.default.ok(onboardingStore_1.CONTEXTUAL_HINTS.tuner);
    strict_1.default.ok(onboardingStore_1.CONTEXTUAL_HINTS.star_power);
    strict_1.default.ok(onboardingStore_1.CONTEXTUAL_HINTS.academy_lesson);
    const after1 = (0, onboardingStore_1.dismissContextualHint)(onboardingStore_1.DEFAULT_ONBOARDING_STATE, 'neck_radar');
    strict_1.default.deepEqual(after1.dismissedHints, ['neck_radar']);
    const after2 = (0, onboardingStore_1.dismissContextualHint)(after1, 'neck_radar');
    strict_1.default.deepEqual(after2.dismissedHints, ['neck_radar']);
});
