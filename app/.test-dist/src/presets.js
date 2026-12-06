"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_PRESET = exports.PRESET_BACKING = exports.PRESETS = void 0;
const music_1 = require("./types/music");
function makeNote(o) {
    const bar = Math.floor(o.gBeat / 4) + 1;
    const beat = (o.gBeat % 4) + 1;
    const midi = music_1.STRINGS[(0, music_1.stringIdx)(o.string)].baseMidi + o.fret;
    return {
        id: o.id,
        bar,
        beat,
        durationBeats: o.duration,
        string: o.string,
        fret: o.fret,
        finger: o.finger,
        midi,
        noteName: (0, music_1.midiToName)(midi),
        articulation: o.articulation ?? (o.fret === 0 ? 'open' : 'strum'),
        slideToFret: o.slideToFret,
        bendSemitones: o.bendSemitones,
        vibratoExpected: o.vibrato ?? false,
        isStarPower: o.isStarPower ?? false,
    };
}
function withIntervalRoles(notes, rootMidi) {
    return notes.map((n) => ({ ...n, intervalRole: (0, music_1.intervalRoleFromMidi)(n.midi, rootMidi) }));
}
exports.PRESETS = {
    adorian: {
        id: 'adorian',
        title: 'A Dorian Melodic Groove',
        subtitle: 'Santana-inspired Dorian lead · 4 bars · Vibrato sustains & whole-step bends',
        totalBars: 4,
        groove: {
            key: 'A',
            mode: 'dorian',
            style: 'rock_drive',
            tempoBpm: 78,
            chordProgression: ['Am7', 'D9', 'Am7', 'Bm7-E7'],
        },
        scaleContextDots: [
            { string: 4, fret: 7 },
            { string: 3, fret: 5 },
            { string: 3, fret: 7 },
            { string: 2, fret: 5 },
            { string: 2, fret: 7 },
            { string: 1, fret: 5 },
            { string: 1, fret: 8 },
        ],
        notes: withIntervalRoles([
            makeNote({ id: 'n1', gBeat: 0.25, duration: 1.5, string: 3, fret: 7, finger: 3, vibrato: true }),
            makeNote({ id: 'n2', gBeat: 2.0, duration: 1.5, string: 2, fret: 5, slideToFret: 7, finger: 1, articulation: 'slide', vibrato: true }),
            makeNote({ id: 'n3', gBeat: 4.0, duration: 1.2, string: 2, fret: 7, finger: 3, isStarPower: true }),
            makeNote({ id: 'n4', gBeat: 5.5, duration: 2.2, string: 1, fret: 8, finger: 4, vibrato: true, isStarPower: true }),
            makeNote({ id: 'n5', gBeat: 8.25, duration: 1.5, string: 2, fret: 7, finger: 3, vibrato: true }),
            makeNote({ id: 'n6', gBeat: 10.0, duration: 1.75, string: 2, fret: 5, finger: 1, vibrato: true }),
            makeNote({ id: 'n7', gBeat: 12.25, duration: 1.5, string: 3, fret: 7, finger: 3 }),
            makeNote({ id: 'n8', gBeat: 14.0, duration: 1.8, string: 1, fret: 5, finger: 1, vibrato: true, isStarPower: true }),
        ], 57),
    },
    gbass: {
        id: 'gbass',
        title: 'G Mixolydian Pocket & Bass Groove',
        subtitle: 'Ghost Live Bass Rhythm in G · 4 bars · Syncopated root-fifth-octave lock',
        totalBars: 4,
        groove: {
            key: 'G',
            mode: 'mixolydian',
            style: 'funk_pocket',
            tempoBpm: 88,
            chordProgression: ['G7', 'C9', 'G7', 'D7-C7'],
        },
        scaleContextDots: [
            { string: 6, fret: 3 },
            { string: 6, fret: 5 },
            { string: 5, fret: 3 },
            { string: 5, fret: 5 },
            { string: 4, fret: 3 },
            { string: 4, fret: 5 },
            { string: 3, fret: 4 },
            { string: 3, fret: 5 },
        ],
        notes: withIntervalRoles([
            makeNote({ id: 'g1', gBeat: 0.25, duration: 1.2, string: 6, fret: 3, finger: 1 }),
            makeNote({ id: 'g2', gBeat: 1.75, duration: 1.5, string: 4, fret: 5, finger: 3, vibrato: true }),
            makeNote({ id: 'g3', gBeat: 4.0, duration: 1.5, string: 5, fret: 3, slideToFret: 5, finger: 1, articulation: 'slide', isStarPower: true }),
            makeNote({ id: 'g4', gBeat: 6.0, duration: 1.75, string: 3, fret: 5, finger: 3, vibrato: true, isStarPower: true }),
            makeNote({ id: 'g5', gBeat: 8.25, duration: 1.5, string: 4, fret: 5, finger: 3 }),
            makeNote({ id: 'g6', gBeat: 10.0, duration: 1.5, string: 3, fret: 4, finger: 2, vibrato: true }),
            makeNote({ id: 'g7', gBeat: 12.25, duration: 1.5, string: 5, fret: 5, finger: 3, isStarPower: true }),
            makeNote({ id: 'g8', gBeat: 14.0, duration: 1.8, string: 6, fret: 3, finger: 1, vibrato: true, isStarPower: true }),
        ], 55),
    },
    banchor: {
        id: 'banchor',
        title: 'B Single-Anchor Major ↔ Minor Switch',
        subtitle: 'Lesson ML121 Concept · Index-to-Ring finger swap off B anchor',
        totalBars: 4,
        groove: {
            key: 'B',
            mode: 'major_pentatonic',
            style: 'blues_shuffle',
            tempoBpm: 74,
            chordProgression: ['B Maj Pent', 'B Maj Slide', 'B Min Switch', 'B Blues Turn'],
        },
        scaleContextDots: [
            { string: 6, fret: 7 },
            { string: 6, fret: 9 },
            { string: 5, fret: 7 },
            { string: 5, fret: 9 },
            { string: 4, fret: 7 },
            { string: 4, fret: 9 },
            { string: 3, fret: 7 },
            { string: 3, fret: 9 },
        ],
        notes: withIntervalRoles([
            makeNote({ id: 'b1', gBeat: 0.25, duration: 1.2, string: 6, fret: 7, finger: 1 }),
            makeNote({ id: 'b2', gBeat: 1.75, duration: 1.75, string: 6, fret: 9, slideToFret: 11, finger: 3, articulation: 'slide', vibrato: true }),
            makeNote({ id: 'b3', gBeat: 4.0, duration: 1.5, string: 4, fret: 9, finger: 1, vibrato: true, isStarPower: true }),
            makeNote({ id: 'b4', gBeat: 6.0, duration: 1.75, string: 3, fret: 11, finger: 3, vibrato: true, isStarPower: true }),
            makeNote({ id: 'b5', gBeat: 8.25, duration: 1.2, string: 4, fret: 9, finger: 3 }),
            makeNote({ id: 'b6', gBeat: 9.75, duration: 1.75, string: 3, fret: 7, slideToFret: 9, finger: 1, articulation: 'slide', vibrato: true }),
            makeNote({ id: 'b7', gBeat: 12.25, duration: 1.5, string: 2, fret: 10, finger: 3, vibrato: true, isStarPower: true }),
            makeNote({ id: 'b8', gBeat: 14.0, duration: 1.8, string: 4, fret: 9, finger: 3, vibrato: true, isStarPower: true }),
        ], 59),
    },
    elydian: {
        id: 'elydian',
        title: 'E Lydian Bright Melodic Lead',
        subtitle: 'Raised #4 (A#) shimmer over E major pedal · 4 bars · Singing sustain',
        totalBars: 4,
        groove: {
            key: 'E',
            mode: 'lydian',
            style: 'ambient_drone',
            tempoBpm: 76,
            chordProgression: ['Emaj7', 'F#/E', 'Emaj7#11', 'D#m7-B'],
        },
        scaleContextDots: [
            { string: 3, fret: 8 },
            { string: 3, fret: 9 },
            { string: 3, fret: 11 },
            { string: 2, fret: 9 },
            { string: 2, fret: 11 },
            { string: 2, fret: 12 },
            { string: 1, fret: 9 },
            { string: 1, fret: 11 },
            { string: 1, fret: 12 },
        ],
        notes: withIntervalRoles([
            makeNote({ id: 'e1', gBeat: 0.25, duration: 1.75, string: 3, fret: 9, finger: 1, vibrato: true }),
            makeNote({ id: 'e2', gBeat: 2.25, duration: 1.5, string: 3, fret: 11, finger: 3, vibrato: true }),
            makeNote({ id: 'e3', gBeat: 4.0, duration: 1.75, string: 2, fret: 11, finger: 3, vibrato: true, isStarPower: true }),
            makeNote({ id: 'e4', gBeat: 6.0, duration: 1.75, string: 2, fret: 12, finger: 4, vibrato: true, isStarPower: true }),
            makeNote({ id: 'e5', gBeat: 8.25, duration: 1.5, string: 1, fret: 11, finger: 3, vibrato: true }),
            makeNote({ id: 'e6', gBeat: 10.0, duration: 1.75, string: 1, fret: 12, finger: 4, vibrato: true }),
            makeNote({ id: 'e7', gBeat: 12.25, duration: 1.5, string: 2, fret: 11, slideToFret: 9, finger: 3, articulation: 'slide', isStarPower: true }),
            makeNote({ id: 'e8', gBeat: 14.0, duration: 1.8, string: 3, fret: 9, finger: 1, vibrato: true, isStarPower: true }),
        ], 52),
    },
};
exports.PRESET_BACKING = {
    adorian: {
        chords: [
            [45, 52, 57, 60],
            [50, 54, 60, 64],
            [45, 52, 57, 60],
            [47, 54, 59, 64],
        ],
        bassRoots: [45, 50, 45, 47],
    },
    gbass: {
        chords: [
            [43, 50, 55, 59],
            [48, 52, 58, 62],
            [43, 50, 55, 59],
            [50, 54, 60, 62],
        ],
        bassRoots: [43, 48, 43, 50],
    },
    banchor: {
        chords: [
            [47, 54, 59, 63],
            [47, 54, 59, 63],
            [47, 54, 59, 62],
            [52, 56, 59, 62],
        ],
        bassRoots: [47, 47, 47, 52],
    },
    elydian: {
        chords: [
            [40, 47, 52, 56],
            [40, 49, 54, 58],
            [40, 47, 52, 58],
            [47, 54, 59, 63],
        ],
        bassRoots: [40, 40, 40, 47],
    },
};
exports.DEFAULT_PRESET = 'adorian';
