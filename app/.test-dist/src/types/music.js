"use strict";
// Music domain types (spec §5), runtime string metadata, and pure helpers.
// This is the single source of truth for note/scale/groove shapes.
Object.defineProperty(exports, "__esModule", { value: true });
exports.BEATS_PER_BAR = exports.NOTE_NAMES = exports.STRINGS = void 0;
exports.stringIdx = stringIdx;
exports.stringNumber = stringNumber;
exports.midiToFreq = midiToFreq;
exports.midiToName = midiToName;
exports.freqToMidiData = freqToMidiData;
exports.nearestStringBadge = nearestStringBadge;
exports.noteMidi = noteMidi;
exports.globalBeat = globalBeat;
exports.totalBeats = totalBeats;
exports.intervalRoleFromMidi = intervalRoleFromMidi;
exports.activeNote = activeNote;
exports.STRINGS = [
    { num: 6, label: 'E (6)', short: 'E', baseMidi: 40, color: '#22c55e' },
    { num: 5, label: 'A (5)', short: 'A', baseMidi: 45, color: '#ef4444' },
    { num: 4, label: 'D (4)', short: 'D', baseMidi: 50, color: '#eab308' },
    { num: 3, label: 'G (3)', short: 'G', baseMidi: 55, color: '#3b82f6' },
    { num: 2, label: 'B (2)', short: 'B', baseMidi: 59, color: '#f97316' },
    { num: 1, label: 'e (1)', short: 'e', baseMidi: 64, color: '#06b6d4' },
];
exports.NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
exports.BEATS_PER_BAR = 4;
/** Map spec string number (1 = high e) to STRINGS array index (0 = low E). */
function stringIdx(s) {
    return 6 - s;
}
function stringNumber(idx) {
    return (6 - idx);
}
function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
}
function midiToName(midi) {
    return exports.NOTE_NAMES[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1);
}
function freqToMidiData(freq) {
    const midiFloat = 69 + 12 * Math.log2(freq / 440);
    const midi = Math.round(midiFloat);
    const cents = Math.round((midiFloat - midi) * 100);
    const name = midiToName(midi);
    return { midi, cents, name };
}
const GUITAR_TUNING_BADGES = [
    { badge: 'E2', midi: 40 },
    { badge: 'A2', midi: 45 },
    { badge: 'D3', midi: 50 },
    { badge: 'G3', midi: 55 },
    { badge: 'B3', midi: 59 },
    { badge: 'e4', midi: 64 },
];
/** Return the closest standard guitar tuning string badge (E2..e4) for a frequency in Hz. */
function nearestStringBadge(freq) {
    const midiFloat = 69 + 12 * Math.log2(freq / 440);
    let best = GUITAR_TUNING_BADGES[0];
    let bestDist = Infinity;
    for (const s of GUITAR_TUNING_BADGES) {
        const dist = Math.abs(midiFloat - s.midi);
        if (dist < bestDist) {
            bestDist = dist;
            best = s;
        }
    }
    return best.badge;
}
function noteMidi(n) {
    return exports.STRINGS[stringIdx(n.string)].baseMidi + n.fret;
}
/** Global beat position (0-based across the whole exercise) of a note start. */
function globalBeat(n) {
    return (n.bar - 1) * exports.BEATS_PER_BAR + (n.beat - 1);
}
function totalBeats(exercise) {
    return exercise.totalBars * exports.BEATS_PER_BAR;
}
const INTERVAL_MAP = {
    0: 'R',
    3: 'b3',
    4: '3',
    5: '4',
    6: '#4',
    7: '5',
    9: '6',
    10: 'b7',
    11: '7',
};
function intervalRoleFromMidi(midi, rootMidi) {
    const st = ((midi - rootMidi) % 12 + 12) % 12;
    return INTERVAL_MAP[st];
}
/** Next unhit note closest to the current beat (null when all hit). */
function activeNote(exercise, currentBeat, hitIds) {
    let best = null;
    let bestDist = Infinity;
    for (const n of exercise.notes) {
        if (hitIds.has(n.id))
            continue;
        const dist = Math.abs(globalBeat(n) - currentBeat);
        if (dist < bestDist) {
            bestDist = dist;
            best = n;
        }
    }
    return best;
}
