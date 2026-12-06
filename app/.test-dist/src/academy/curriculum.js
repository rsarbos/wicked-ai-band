"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ACADEMY_LESSONS = exports.ACADEMY_TRACKS = void 0;
exports.loadAcademyProgress = loadAcademyProgress;
exports.saveLessonResult = saveLessonResult;
// Structured Academy Curriculum (Phase 5 starter): 5 progressive tracks, 10 playable lessons.
// Every lesson conforms to spec §5 Exercise + BackingData and supports LocalStorage mastery tracking.
const presets_1 = require("../presets");
const music_1 = require("../types/music");
const STORAGE_KEY = 'wicked_ai_band_academy_v1';
function buildNotes(raw, rootMidi) {
    return raw.map((o) => {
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
            intervalRole: (0, music_1.intervalRoleFromMidi)(midi, rootMidi),
            articulation: o.articulation ?? (o.fret === 0 ? 'open' : 'strum'),
            slideToFret: o.slideToFret,
            bendSemitones: o.bendSemitones,
            vibratoExpected: o.vibrato ?? false,
            isStarPower: o.isStarPower ?? false,
        };
    });
}
exports.ACADEMY_TRACKS = [
    {
        id: 'fundamentals',
        title: 'Track 1 · First 60 Seconds',
        subtitle: 'Open strings, steady pocket timing, and your first legato hammer-ons & slides',
        level: 'Beginner',
        accentColor: '#059669',
    },
    {
        id: 'pentatonics',
        title: 'Track 2 · Single-Anchor Pentatonics',
        subtitle: 'Lock down Box 1 shapes and switch seamlessly between Major & Minor pentatonics',
        level: 'Beginner',
        accentColor: '#2563eb',
    },
    {
        id: 'triads',
        title: 'Track 3 · Triad Voice Leading',
        subtitle: 'Outline chord changes across middle strings and lock into Mixolydian bass pockets',
        level: 'Intermediate',
        accentColor: '#d97706',
    },
    {
        id: 'caged',
        title: 'Track 4 · CAGED Chord-Tone Soloing',
        subtitle: 'Target chord tones with expressive bends across E-shape and D-shape neck zones',
        level: 'Intermediate',
        accentColor: '#7c3aed',
    },
    {
        id: 'modal',
        title: 'Track 5 · Modal Colors & Vibrato',
        subtitle: 'Singing Dorian sustains, raised #4 Lydian shimmer, and expressive finger vibrato',
        level: 'Pro',
        accentColor: '#0891b2',
    },
];
exports.ACADEMY_LESSONS = [
    {
        id: 'acad-1-1',
        trackId: 'fundamentals',
        number: '1.1',
        title: 'Open-String Pocket Warmup',
        level: 'Beginner',
        focusTags: ['Open Strings', 'Timing'],
        coachingTip: 'Start by letting each open string ring cleanly (E, A, D, G). Watch the full-width OPEN bars hit the strikeline!',
        recommendedWaitMode: false,
        exercise: {
            id: 'acad-1-1',
            title: 'Open-String Pocket Warmup',
            subtitle: 'Academy 1.1 · Open E–A–D–G strings · 4 bars · Clean downstroke timing',
            totalBars: 4,
            groove: {
                key: 'E',
                mode: 'minor_pentatonic',
                style: 'rock_drive',
                tempoBpm: 72,
                chordProgression: ['Em', 'Am7', 'D7sus4', 'G6'],
            },
            scaleContextDots: [
                { string: 6, fret: 0, isRoot: true },
                { string: 5, fret: 0 },
                { string: 4, fret: 0 },
                { string: 3, fret: 0 },
                { string: 2, fret: 0 },
                { string: 1, fret: 0, isRoot: true },
            ],
            notes: buildNotes([
                { id: 'a11-1', gBeat: 0, duration: 1.5, string: 6, fret: 0, articulation: 'open' },
                { id: 'a11-2', gBeat: 2, duration: 1.5, string: 6, fret: 0, articulation: 'open' },
                { id: 'a11-3', gBeat: 4, duration: 1.5, string: 5, fret: 0, articulation: 'open', isStarPower: true },
                { id: 'a11-4', gBeat: 6, duration: 1.5, string: 5, fret: 0, articulation: 'open' },
                { id: 'a11-5', gBeat: 8, duration: 1.5, string: 4, fret: 0, articulation: 'open' },
                { id: 'a11-6', gBeat: 10, duration: 1.5, string: 3, fret: 0, articulation: 'open', isStarPower: true },
                { id: 'a11-7', gBeat: 12, duration: 1.5, string: 2, fret: 0, articulation: 'open' },
                { id: 'a11-8', gBeat: 14, duration: 1.8, string: 1, fret: 0, articulation: 'open', isStarPower: true },
            ], 40),
        },
        backing: {
            chords: [
                [40, 47, 52, 55],
                [45, 52, 57, 60],
                [50, 55, 57, 60],
                [43, 50, 55, 59],
            ],
            bassRoots: [40, 45, 50, 43],
        },
    },
    {
        id: 'acad-1-2',
        trackId: 'fundamentals',
        number: '1.2',
        title: 'First Hammer-Ons & Slides',
        level: 'Beginner',
        focusTags: ['HOPO', 'Slide', 'Frets 5–7'],
        coachingTip: 'Anchor your index finger on Fret 5! White-capped gems are Hammer-Ons (press firmly without re-picking).',
        recommendedWaitMode: true,
        exercise: {
            id: 'acad-1-2',
            title: 'First Hammer-Ons & Slides',
            subtitle: 'Academy 1.2 · A Minor · Index-Ring legato & 5→7 slides',
            totalBars: 4,
            groove: {
                key: 'A',
                mode: 'minor_pentatonic',
                style: 'rock_drive',
                tempoBpm: 76,
                chordProgression: ['Am7', 'Am7', 'Dm7', 'E7'],
            },
            scaleContextDots: [
                { string: 4, fret: 5 },
                { string: 4, fret: 7, isRoot: true },
                { string: 3, fret: 5 },
                { string: 3, fret: 7 },
                { string: 2, fret: 5 },
                { string: 2, fret: 8 },
            ],
            notes: buildNotes([
                { id: 'a12-1', gBeat: 0.25, duration: 1.0, string: 4, fret: 5, finger: 1 },
                { id: 'a12-2', gBeat: 1.5, duration: 1.5, string: 4, fret: 7, finger: 3, articulation: 'hopo', vibrato: true },
                { id: 'a12-3', gBeat: 4.0, duration: 1.25, string: 3, fret: 5, finger: 1 },
                { id: 'a12-4', gBeat: 5.5, duration: 1.75, string: 3, fret: 7, finger: 3, articulation: 'hopo', isStarPower: true },
                { id: 'a12-5', gBeat: 8.25, duration: 1.5, string: 3, fret: 5, slideToFret: 7, finger: 1, articulation: 'slide' },
                { id: 'a12-6', gBeat: 10.0, duration: 1.5, string: 2, fret: 5, finger: 1, vibrato: true },
                { id: 'a12-7', gBeat: 12.25, duration: 1.25, string: 3, fret: 7, finger: 3 },
                { id: 'a12-8', gBeat: 14.0, duration: 1.8, string: 4, fret: 7, finger: 3, vibrato: true, isStarPower: true },
            ], 57),
        },
        backing: presets_1.PRESET_BACKING.adorian,
    },
    {
        id: 'acad-2-1',
        trackId: 'pentatonics',
        number: '2.1',
        title: 'A Minor Pentatonic Box 1 Lock',
        level: 'Beginner',
        focusTags: ['Box 1', '1/2 & Full Bend', 'Vibrato'],
        coachingTip: 'Classic 5th-fret anchor! Use finger 3 on Fret 7 of the G string for the full-step bend and add gentle vibrato on Fret 5.',
        recommendedWaitMode: true,
        exercise: {
            id: 'acad-2-1',
            title: 'A Minor Pentatonic Box 1 Lock',
            subtitle: 'Academy 2.1 · Frets 5–8 · Box 1 phrasing with bends & vibrato',
            totalBars: 4,
            groove: {
                key: 'A',
                mode: 'minor_pentatonic',
                style: 'blues_shuffle',
                tempoBpm: 80,
                chordProgression: ['Am7', 'Dm7', 'Am7', 'E7'],
            },
            scaleContextDots: [
                { string: 6, fret: 5, isRoot: true },
                { string: 6, fret: 8 },
                { string: 5, fret: 5 },
                { string: 5, fret: 7 },
                { string: 4, fret: 5 },
                { string: 4, fret: 7, isRoot: true },
                { string: 3, fret: 5 },
                { string: 3, fret: 7 },
                { string: 2, fret: 5 },
                { string: 2, fret: 8 },
                { string: 1, fret: 5, isRoot: true },
                { string: 1, fret: 8 },
            ],
            notes: buildNotes([
                { id: 'a21-1', gBeat: 0.25, duration: 1.25, string: 6, fret: 5, finger: 1 },
                { id: 'a21-2', gBeat: 1.75, duration: 1.5, string: 4, fret: 7, finger: 3, vibrato: true },
                { id: 'a21-3', gBeat: 4.0, duration: 1.5, string: 3, fret: 7, finger: 3, articulation: 'bend', bendSemitones: 1, isStarPower: true },
                { id: 'a21-4', gBeat: 6.0, duration: 1.5, string: 2, fret: 5, finger: 1, vibrato: true },
                { id: 'a21-5', gBeat: 8.25, duration: 1.25, string: 1, fret: 8, finger: 4, articulation: 'bend', bendSemitones: 1 },
                { id: 'a21-6', gBeat: 10.0, duration: 1.5, string: 1, fret: 5, finger: 1, vibrato: true },
                { id: 'a21-7', gBeat: 12.25, duration: 1.25, string: 2, fret: 8, finger: 4, articulation: 'hopo' },
                { id: 'a21-8', gBeat: 14.0, duration: 1.8, string: 4, fret: 7, finger: 3, vibrato: true, isStarPower: true },
            ], 57),
        },
        backing: {
            chords: [
                [45, 52, 57, 60],
                [50, 57, 60, 65],
                [45, 52, 57, 60],
                [52, 56, 59, 62],
            ],
            bassRoots: [45, 50, 45, 52],
        },
    },
    {
        id: 'acad-2-2',
        trackId: 'pentatonics',
        number: '2.2',
        title: presets_1.PRESETS.banchor.title,
        level: 'Beginner',
        focusTags: ['Single Anchor', 'Major↔Minor', 'Slide'],
        coachingTip: 'Keep your hand anchored at Fret 7 in B: swap from index-led Major Pentatonic in bars 1–2 to ring-led Minor in bar 3.',
        recommendedWaitMode: true,
        exercise: presets_1.PRESETS.banchor,
        backing: presets_1.PRESET_BACKING.banchor,
    },
    {
        id: 'acad-3-1',
        trackId: 'triads',
        number: '3.1',
        title: 'C Major Triad Voice Leading',
        level: 'Intermediate',
        focusTags: ['Triads', 'Strings 2-3-4', 'Voice Leading'],
        coachingTip: 'Outline C → F → G → C using only frets 5–8 on strings 4, 3, and 2—minimal finger motion across the chord changes!',
        recommendedWaitMode: true,
        exercise: {
            id: 'acad-3-1',
            title: 'C Major Triad Voice Leading',
            subtitle: 'Academy 3.1 · C–F–G–C chord tones across strings 2, 3, and 4',
            totalBars: 4,
            groove: {
                key: 'C',
                mode: 'major_pentatonic',
                style: 'funk_pocket',
                tempoBpm: 82,
                chordProgression: ['C', 'F', 'G', 'C'],
            },
            scaleContextDots: [
                { string: 4, fret: 5 },
                { string: 4, fret: 7 },
                { string: 3, fret: 5, isRoot: true },
                { string: 3, fret: 7 },
                { string: 2, fret: 5 },
                { string: 2, fret: 6 },
                { string: 2, fret: 8 },
            ],
            notes: buildNotes([
                { id: 'a31-1', gBeat: 0.25, duration: 1.25, string: 4, fret: 5, finger: 1 },
                { id: 'a31-2', gBeat: 1.75, duration: 1.5, string: 3, fret: 5, finger: 1, vibrato: true },
                { id: 'a31-3', gBeat: 4.0, duration: 1.25, string: 2, fret: 6, finger: 2, isStarPower: true },
                { id: 'a31-4', gBeat: 5.75, duration: 1.5, string: 3, fret: 5, finger: 1 },
                { id: 'a31-5', gBeat: 8.25, duration: 1.25, string: 4, fret: 5, finger: 1 },
                { id: 'a31-6', gBeat: 10.0, duration: 1.5, string: 2, fret: 8, finger: 4, vibrato: true },
                { id: 'a31-7', gBeat: 12.25, duration: 1.25, string: 3, fret: 5, slideToFret: 7, finger: 1, articulation: 'slide' },
                { id: 'a31-8', gBeat: 14.0, duration: 1.8, string: 2, fret: 5, finger: 1, vibrato: true, isStarPower: true },
            ], 48),
        },
        backing: {
            chords: [
                [48, 55, 60, 64],
                [53, 57, 60, 65],
                [55, 59, 62, 67],
                [48, 55, 60, 64],
            ],
            bassRoots: [48, 53, 55, 48],
        },
    },
    {
        id: 'acad-3-2',
        trackId: 'triads',
        number: '3.2',
        title: presets_1.PRESETS.gbass.title,
        level: 'Intermediate',
        focusTags: ['Mixolydian', 'Bass Pocket', 'Syncopation'],
        coachingTip: 'Lock tight to the kick drum on Beat 1 and syncopated Beat 2.5 around the 3rd-fret G anchor.',
        recommendedWaitMode: false,
        exercise: presets_1.PRESETS.gbass,
        backing: presets_1.PRESET_BACKING.gbass,
    },
    {
        id: 'acad-4-1',
        trackId: 'caged',
        number: '4.1',
        title: 'E-Shape CAGED Chord-Tone Soloing',
        level: 'Intermediate',
        focusTags: ['CAGED E-Shape', 'Arpeggio', 'Bends'],
        coachingTip: 'Visualize the E-shape G barre chord at Fret 3 while targeting the 3rd (Fret 4 on G) and bending up to the 5th!',
        recommendedWaitMode: true,
        exercise: {
            id: 'acad-4-1',
            title: 'E-Shape CAGED Chord-Tone Soloing',
            subtitle: 'Academy 4.1 · G Major E-shape zone (frets 3–6) · Arpeggios & bends',
            totalBars: 4,
            groove: {
                key: 'G',
                mode: 'major_pentatonic',
                style: 'rock_drive',
                tempoBpm: 84,
                chordProgression: ['Gmaj7', 'Em7', 'Cmaj7', 'D7'],
            },
            scaleContextDots: [
                { string: 6, fret: 3, isRoot: true },
                { string: 5, fret: 5 },
                { string: 4, fret: 5, isRoot: true },
                { string: 3, fret: 4 },
                { string: 3, fret: 5 },
                { string: 2, fret: 3 },
                { string: 2, fret: 5 },
                { string: 1, fret: 3, isRoot: true },
                { string: 1, fret: 5 },
            ],
            notes: buildNotes([
                { id: 'a41-1', gBeat: 0.25, duration: 1.2, string: 6, fret: 3, finger: 1 },
                { id: 'a41-2', gBeat: 1.75, duration: 1.5, string: 3, fret: 4, finger: 2, vibrato: true },
                { id: 'a41-3', gBeat: 4.0, duration: 1.25, string: 2, fret: 5, finger: 3, isStarPower: true },
                { id: 'a41-4', gBeat: 5.75, duration: 1.75, string: 1, fret: 3, finger: 1, vibrato: true },
                { id: 'a41-5', gBeat: 8.25, duration: 1.5, string: 2, fret: 5, finger: 3, articulation: 'bend', bendSemitones: 1 },
                { id: 'a41-6', gBeat: 10.0, duration: 1.5, string: 3, fret: 4, finger: 2, vibrato: true },
                { id: 'a41-7', gBeat: 12.25, duration: 1.25, string: 4, fret: 5, finger: 3 },
                { id: 'a41-8', gBeat: 14.0, duration: 1.8, string: 1, fret: 3, finger: 1, vibrato: true, isStarPower: true },
            ], 43),
        },
        backing: {
            chords: [
                [43, 50, 55, 59],
                [40, 47, 52, 55],
                [48, 55, 60, 64],
                [50, 54, 57, 60],
            ],
            bassRoots: [43, 40, 48, 50],
        },
    },
    {
        id: 'acad-4-2',
        trackId: 'caged',
        number: '4.2',
        title: 'D-Shape Dominant 7th Turnaround',
        level: 'Intermediate',
        focusTags: ['CAGED D-Shape', 'b7 Guide Tones', 'Half Bend'],
        coachingTip: 'Use the CAGED D-shape around Frets 7–10 to land cleanly on the flat-7th and major-3rd guide tones of A7 → D7 → E7.',
        recommendedWaitMode: true,
        exercise: {
            id: 'acad-4-2',
            title: 'D-Shape Dominant 7th Turnaround',
            subtitle: 'Academy 4.2 · A7–D7–E7 · D-shape guide tones (frets 7–10)',
            totalBars: 4,
            groove: {
                key: 'A',
                mode: 'blues',
                style: 'blues_shuffle',
                tempoBpm: 86,
                chordProgression: ['A7', 'D7', 'A7', 'E7'],
            },
            scaleContextDots: [
                { string: 4, fret: 7, isRoot: true },
                { string: 3, fret: 7 },
                { string: 3, fret: 9 },
                { string: 2, fret: 8 },
                { string: 2, fret: 10, isRoot: true },
                { string: 1, fret: 8 },
                { string: 1, fret: 9 },
            ],
            notes: buildNotes([
                { id: 'a42-1', gBeat: 0.25, duration: 1.2, string: 4, fret: 7, finger: 1 },
                { id: 'a42-2', gBeat: 1.75, duration: 1.5, string: 2, fret: 8, finger: 2, articulation: 'bend', bendSemitones: 0.5 },
                { id: 'a42-3', gBeat: 4.0, duration: 1.5, string: 3, fret: 7, finger: 1, vibrato: true, isStarPower: true },
                { id: 'a42-4', gBeat: 6.0, duration: 1.5, string: 1, fret: 8, finger: 2 },
                { id: 'a42-5', gBeat: 8.25, duration: 1.5, string: 2, fret: 10, finger: 4, vibrato: true },
                { id: 'a42-6', gBeat: 10.0, duration: 1.5, string: 3, fret: 9, finger: 3, articulation: 'hopo' },
                { id: 'a42-7', gBeat: 12.25, duration: 1.25, string: 1, fret: 9, finger: 3 },
                { id: 'a42-8', gBeat: 14.0, duration: 1.8, string: 4, fret: 7, finger: 1, vibrato: true, isStarPower: true },
            ], 57),
        },
        backing: {
            chords: [
                [45, 49, 52, 55],
                [50, 54, 57, 60],
                [45, 49, 52, 55],
                [52, 56, 59, 62],
            ],
            bassRoots: [45, 50, 45, 52],
        },
    },
    {
        id: 'acad-5-1',
        trackId: 'modal',
        number: '5.1',
        title: presets_1.PRESETS.adorian.title,
        level: 'Pro',
        focusTags: ['Dorian', 'Vibrato Sustain', '5→7 Slide'],
        coachingTip: 'Lean into the natural 6th (F# on Fret 7 of B string) over D9 and let your vibrato bloom on every long sustain.',
        recommendedWaitMode: false,
        exercise: presets_1.PRESETS.adorian,
        backing: presets_1.PRESET_BACKING.adorian,
    },
    {
        id: 'acad-5-2',
        trackId: 'modal',
        number: '5.2',
        title: presets_1.PRESETS.elydian.title,
        level: 'Pro',
        focusTags: ['Lydian #4', 'Expressive Vibrato', 'High Register'],
        coachingTip: 'Highlight the signature raised #4 (A# on Fret 11 of G string) over the dreamy E pedal chord.',
        recommendedWaitMode: false,
        exercise: presets_1.PRESETS.elydian,
        backing: presets_1.PRESET_BACKING.elydian,
    },
];
function loadAcademyProgress() {
    try {
        if (typeof window === 'undefined' || !window.localStorage)
            return {};
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw)
            return {};
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : {};
    }
    catch {
        return {};
    }
}
function saveLessonResult(current, lessonId, score, accuracy) {
    const prev = current[lessonId];
    const next = {
        ...current,
        [lessonId]: {
            completed: (prev?.completed ?? false) || accuracy >= 75,
            bestScore: Math.max(prev?.bestScore ?? 0, score),
            bestAccuracy: Math.max(prev?.bestAccuracy ?? 0, accuracy),
            attempts: (prev?.attempts ?? 0) + 1,
            lastPlayedAt: new Date().toISOString(),
        },
    };
    try {
        if (typeof window !== 'undefined' && window.localStorage) {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        }
    }
    catch {
        // ignore storage quota errors
    }
    return next;
}
