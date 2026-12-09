"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = __importDefault(require("node:test"));
const bandPatterns_1 = require("../src/audio/bandPatterns");
const physicalModels_1 = require("../src/audio/physicalModels");
const pitchDetector_1 = require("../src/audio/pitchDetector");
const SAMPLE_BACKING = {
    chords: [
        [45, 52, 57, 60], // Am7
        [50, 57, 62, 66], // D9
        [45, 52, 57, 60], // Am7
        [47, 53, 57, 62], // Bm7/E7 turnaround
    ],
    bassRoots: [45, 50, 45, 47],
};
(0, node_test_1.default)('BandEngine: normalizeBassMidi keeps bass notes within 4-string electric bass range (28..55)', () => {
    strict_1.default.equal((0, bandPatterns_1.normalizeBassMidi)(16), 28);
    strict_1.default.equal((0, bandPatterns_1.normalizeBassMidi)(33), 33);
    strict_1.default.equal((0, bandPatterns_1.normalizeBassMidi)(45), 45);
    strict_1.default.equal((0, bandPatterns_1.normalizeBassMidi)(64), 52);
});
(0, node_test_1.default)('BandEngine: computeSwingOffsetSec applies authentic triplet swing on blues_shuffle and pocket on funk_pocket', () => {
    const downbeat = (0, bandPatterns_1.computeSwingOffsetSec)(0, 'blues_shuffle', 80);
    const shuffleUpbeat = (0, bandPatterns_1.computeSwingOffsetSec)(2, 'blues_shuffle', 80);
    strict_1.default.equal(downbeat, 0);
    strict_1.default.ok(shuffleUpbeat > 0.1, `Expected strong triplet shuffle offset at 80 BPM, got ${shuffleUpbeat}`);
    const funkDown = (0, bandPatterns_1.computeSwingOffsetSec)(0, 'funk_pocket', 100);
    const funkOdd16 = (0, bandPatterns_1.computeSwingOffsetSec)(1, 'funk_pocket', 100);
    strict_1.default.equal(funkDown, 0);
    strict_1.default.ok(funkOdd16 > 0.015 && funkOdd16 < 0.04, `Expected subtle 16th funk swing, got ${funkOdd16}`);
    strict_1.default.equal((0, bandPatterns_1.computeSwingOffsetSec)(4, 'rock_drive', 120), 0);
});
(0, node_test_1.default)('BandEngine: buildBandStepEvents produces distinct, style-accurate drums, bass, and strummed chords', () => {
    const styles = ['funk_pocket', 'blues_shuffle', 'rock_drive', 'bass_groove', 'ambient_drone'];
    for (const style of styles) {
        const bar0 = Array.from({ length: bandPatterns_1.BAND_STEPS_PER_BAR }, (_, step) => (0, bandPatterns_1.buildBandStepEvents)(step, SAMPLE_BACKING, style, 96));
        strict_1.default.ok(bar0.some((e) => e.drums.kick !== undefined), `${style} should schedule kicks`);
        strict_1.default.ok(bar0.some((e) => e.drums.snare !== undefined), `${style} should schedule snares`);
        strict_1.default.ok(bar0.some((e) => e.bass !== undefined), `${style} should schedule bass notes`);
        strict_1.default.ok(bar0.some((e) => e.chords !== undefined), `${style} should schedule chord comping`);
        for (const ev of bar0) {
            if (ev.bass) {
                strict_1.default.ok(ev.bass.midi >= 28 && ev.bass.midi <= 55, `${style} bass MIDI out of range: ${ev.bass.midi}`);
                strict_1.default.ok(ev.bass.durationSec > 0);
            }
            if (ev.chords) {
                strict_1.default.equal(ev.chords.midis.length, 4);
                strict_1.default.ok(ev.chords.strumStepSec > 0);
            }
        }
    }
    const funkBar = Array.from({ length: bandPatterns_1.BAND_STEPS_PER_BAR }, (_, step) => (0, bandPatterns_1.buildBandStepEvents)(step, SAMPLE_BACKING, 'funk_pocket', 100));
    strict_1.default.ok(funkBar.some((e) => e.drums.snare?.isGhost), 'funk_pocket should have ghost snares');
    strict_1.default.ok(funkBar.some((e) => e.bass?.articulation === 'pop'), 'funk_pocket should have bass pops');
    strict_1.default.ok(funkBar.some((e) => e.chords?.voicingMode === 'guitar_clean'), 'funk_pocket should use clean guitar');
    const bluesBar = Array.from({ length: bandPatterns_1.BAND_STEPS_PER_BAR }, (_, step) => (0, bandPatterns_1.buildBandStepEvents)(step, SAMPLE_BACKING, 'blues_shuffle', 80));
    const bluesBassMidis = new Set(bluesBar.map((e) => e.bass?.midi).filter((m) => m !== undefined));
    strict_1.default.ok(bluesBassMidis.size >= 4, 'blues_shuffle should play a multi-note walking bassline');
    strict_1.default.ok(bluesBar.some((e) => e.drums.ride !== undefined), 'blues_shuffle should include ride cymbal');
    strict_1.default.ok(bluesBar.some((e) => e.chords?.voicingMode === 'rhodes'), 'blues_shuffle should use rhodes comping');
    const rockStart = (0, bandPatterns_1.buildBandStepEvents)(0, SAMPLE_BACKING, 'rock_drive', 115);
    strict_1.default.ok(rockStart.drums.crash, 'rock_drive should hit a crash on bar 0 step 0');
    strict_1.default.equal(rockStart.chords?.voicingMode, 'guitar_crunch');
    // Bar 4 turnaround fill schedules toms in rock_drive
    const rockTurnaround = Array.from({ length: bandPatterns_1.BAND_STEPS_PER_BAR }, (_, step) => (0, bandPatterns_1.buildBandStepEvents)(3 * bandPatterns_1.BAND_STEPS_PER_BAR + step, SAMPLE_BACKING, 'rock_drive', 115));
    strict_1.default.ok(rockTurnaround.some((e) => e.drums.tom?.pitch === 'hi'));
    strict_1.default.ok(rockTurnaround.some((e) => e.drums.tom?.pitch === 'lo'));
    const ambientStart = (0, bandPatterns_1.buildBandStepEvents)(0, SAMPLE_BACKING, 'ambient_drone', 72);
    strict_1.default.equal(ambientStart.bass?.articulation, 'sub');
    strict_1.default.equal(ambientStart.chords?.voicingMode, 'pad');
});
(0, node_test_1.default)('BandEngine: bar index wraps cleanly across chord progression and stepHumanize stays in [0, 1)', () => {
    const bar4Step0 = (0, bandPatterns_1.buildBandStepEvents)(4 * bandPatterns_1.BAND_STEPS_PER_BAR, SAMPLE_BACKING, 'rock_drive', 100);
    strict_1.default.equal(bar4Step0.barIndex, 0);
    strict_1.default.equal(bar4Step0.stepInBar, 0);
    for (let i = 0; i < 64; i++) {
        const h = (0, bandPatterns_1.stepHumanize)(i, 7);
        strict_1.default.ok(h >= 0 && h < 1);
    }
});
(0, node_test_1.default)('PhysicalModels: Karplus-Strong strings stay bounded, decay naturally, and tune accurately', () => {
    const sr = 48000;
    const bassVoices = ['bass_finger', 'bass_pick', 'bass_pop', 'bass_sub'];
    for (const kind of bassVoices) {
        const buf = (0, physicalModels_1.renderKarplusStrongString)(110, 0.8, sr, kind, 0);
        strict_1.default.equal(buf.length, Math.floor(sr * 0.8));
        for (let i = 0; i < buf.length; i++) {
            strict_1.default.ok(Number.isFinite(buf[i]) && Math.abs(buf[i]) <= 1.0, `${kind} sample out of bounds`);
        }
        const frame = buf.subarray(4096, 4096 + 2048);
        const detected = (0, pitchDetector_1.analyzePitchFrame)(frame, sr, { noiseGatePct: 2, clarityThreshold: 0.72 });
        strict_1.default.equal(detected.valid, true, `Expected valid YIN pitch for ${kind} A2`);
        strict_1.default.equal(detected.midi, 45, `Expected A2 (MIDI 45) for ${kind}, got ${detected.midi}`);
        strict_1.default.ok(Math.abs(detected.cents) <= 5, `Expected |cents| <= 5 for ${kind}, got ${detected.cents}`);
    }
    const guitarVoices = ['guitar_clean', 'guitar_crunch', 'guitar_lead'];
    for (const kind of guitarVoices) {
        const buf220 = (0, physicalModels_1.renderKarplusStrongString)(220, 0.8, sr, kind, 0);
        for (let i = 0; i < buf220.length; i++) {
            strict_1.default.ok(Number.isFinite(buf220[i]) && Math.abs(buf220[i]) <= 1.0, `${kind} sample out of bounds`);
        }
        const detected220 = (0, pitchDetector_1.analyzePitchFrame)(buf220.subarray(4096, 4096 + 2048), sr, {
            noiseGatePct: 2,
            clarityThreshold: 0.72,
        });
        strict_1.default.equal(detected220.valid, true, `Expected valid YIN pitch for ${kind} A3`);
        strict_1.default.equal(detected220.midi, 57, `Expected A3 (MIDI 57) for ${kind}, got ${detected220.midi}`);
        strict_1.default.ok(Math.abs(detected220.cents) <= 5, `Expected |cents| <= 5 for ${kind}, got ${detected220.cents}`);
        const buf110 = (0, physicalModels_1.renderKarplusStrongString)(110, 0.8, sr, kind, 0);
        const detected110 = (0, pitchDetector_1.analyzePitchFrame)(buf110.subarray(4096, 4096 + 2048), sr, {
            noiseGatePct: 2,
            clarityThreshold: 0.85,
        });
        strict_1.default.equal(detected110.valid, true, `Expected valid YIN pitch for ${kind} A2`);
        strict_1.default.equal(detected110.midi, 45, `Expected A2 (MIDI 45) for ${kind}, got ${detected110.midi}`);
    }
    // Also test Rhodes electric piano voice
    const rhodes = (0, physicalModels_1.renderRhodesVoice)(261.63, 0.75, sr, 0.8);
    const rhodesFrame = rhodes.subarray(2048, 4096);
    const rhodesPitch = (0, pitchDetector_1.analyzePitchFrame)(rhodesFrame, sr, { noiseGatePct: 2, clarityThreshold: 0.72 });
    strict_1.default.equal(rhodesPitch.valid, true);
    strict_1.default.equal(rhodesPitch.midi, 60);
});
(0, node_test_1.default)('PhysicalModels: acoustic drum variants render bounded studio transients and natural decay', () => {
    const sr = 48000;
    const kinds = [
        'kick',
        'kick_sub',
        'snare',
        'snare_ghost',
        'rim',
        'hat_closed',
        'hat_open',
        'ride',
        'ride_bell',
        'crash',
        'tom_hi',
        'tom_lo',
    ];
    for (const kind of kinds) {
        const v0 = (0, physicalModels_1.renderAcousticDrum)(kind, sr, 0);
        const v1 = (0, physicalModels_1.renderAcousticDrum)(kind, sr, 1);
        strict_1.default.ok(v0.length > 1000);
        let peak = 0;
        for (let i = 0; i < v0.length; i++) {
            strict_1.default.ok(Number.isFinite(v0[i]) && Math.abs(v0[i]) <= 1.0);
            if (Math.abs(v0[i]) > peak)
                peak = Math.abs(v0[i]);
        }
        strict_1.default.ok(peak > 0.2, `${kind} should produce strong audible transient`);
        strict_1.default.notDeepEqual(v0.subarray(0, 64), v1.subarray(0, 64), `${kind} variants should differ`);
    }
});
