"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MISSION_001_STRINGS = exports.CONTEXTUAL_HINTS = exports.TOUR_STEPS = exports.DEFAULT_ONBOARDING_STATE = exports.ONBOARDING_STORAGE_KEY = void 0;
exports.createMission001Session = createMission001Session;
exports.loadOnboardingState = loadOnboardingState;
exports.saveOnboardingState = saveOnboardingState;
exports.dismissContextualHint = dismissContextualHint;
const music_1 = require("../types/music");
exports.ONBOARDING_STORAGE_KEY = 'wicked_ai_band_onboarding_v1';
exports.DEFAULT_ONBOARDING_STATE = {
    completed: false,
    phase: 'welcome',
    tourStep: 0,
    mission001Completed: false,
    dismissedHints: [],
};
exports.TOUR_STEPS = [
    {
        id: 'playing-arena',
        targetId: 'playing-arena',
        title: 'STEP 1 — THE PLAYING ARENA',
        headline: 'Your 3D Guitar Highway',
        body: 'This is your playing environment. Watch the strings, understand where notes happen, and interact with the fretboard to develop your musical awareness.',
        detail: 'Full-width OPEN bars mark open strings; chrome-ringed gems show exact fret numbers and articulations (vibrato ribbons, slides, and bends).',
        actionLabel: 'Preview Open-String View',
    },
    {
        id: 'musical-radar',
        targetId: 'neck-radar',
        title: 'STEP 2 — YOUR MUSICAL RADAR',
        headline: '2D Neck & Fretboard Radar',
        body: 'This is your map of the guitar. It helps you understand where notes live across the fretboard instead of memorizing isolated shapes.',
        detail: 'Every gem falling down the 3D neck maps directly onto this 2D E–A–D–G–B–e grid and the full 0–15 Fretboard Radar below.',
    },
    {
        id: 'previz-map',
        targetId: 'previz-map',
        title: 'STEP 3 — UNDERSTAND WHAT YOU ARE PLAYING',
        headline: 'Phrase Pre-Visualization Map',
        body: 'Before playing, you can see how a musical phrase develops, which bars contain different notes and how the progression unfolds.',
        detail: 'Click any bar pill above the map (or click directly on the timeline) to isolate a bar and preview its phrase.',
        actionLabel: 'Preview Bar 2',
    },
    {
        id: 'learning-path',
        targetId: 'academy-index',
        title: 'STEP 4 — YOUR LEARNING PATH',
        headline: 'Academy Index',
        body: 'The Academy organizes your development into progressive learning tracks. Start with fundamentals and gradually unlock more advanced musical abilities.',
        detail: 'Tracks group related skills (Open Strings → Pentatonics → Triads → CAGED → Modes). Each lesson carries a Beginner, Intermediate, or Pro level.',
    },
    {
        id: 'band-director',
        targetId: 'ghost-console',
        title: 'STEP 5 — YOUR PERSONAL BAND DIRECTOR',
        headline: 'Ghost & Casper',
        body: "You're not limited to predefined lessons. Ask your band director to create exercises, explain musical concepts, suggest progressions or challenge your improvisation.",
        detail: 'Try the example command below to watch Ghost generate a new blues groove live.',
        actionLabel: 'Try: “Ghost, give me a simple blues rhythm in A at 75 BPM”',
    },
    {
        id: 'sound-input',
        targetId: 'audio-tuner',
        title: 'STEP 6 — YOUR SOUND, YOUR INPUT',
        headline: 'Audio Input & Chromatic Tuner',
        body: 'Connect your guitar, calibrate your input and make sure your instrument is being recognized correctly.',
        detail: 'Choose your USB amp or microphone, adjust Gain/Gate, and run Calibrate Silence with muted strings so idle noise never triggers false notes.',
    },
    {
        id: 'personal-mixer',
        targetId: 'stem-isolator',
        title: 'STEP 7 — YOUR PERSONAL MIXER',
        headline: 'Casper Real-Time Stem Isolator',
        body: 'Control the musical environment around you. Adjust drums, bass, harmony and vocals independently to focus on the elements you want to practice.',
        detail: 'Mute or Solo any stem—whether jamming with the built-in synth or a song you drop in.',
    },
    {
        id: 'performance-controls',
        targetId: 'performance-controls',
        title: 'STEP 8 — YOUR PERFORMANCE CONTROLS',
        headline: 'Tempo, Wait Mode & Star Power',
        body: 'Control the pace, experiment with your performance and track your progress as you develop consistency.',
        detail: 'Tempo, Pause Groove, Star Power, and scoring are practice and performance tools—never requirements for completing a lesson.',
    },
];
exports.CONTEXTUAL_HINTS = {
    neck_radar: {
        title: '2D Neck Radar Tip',
        body: 'This 2D view mirrors the 3D highway in real time—showing which fret, finger, and articulation (vibrato, bend, slide) comes next.',
    },
    tuner: {
        title: 'Chromatic Tuner & Calibration',
        body: 'The tuner tracks 70–950 Hz and auto-resets to IDLE after 250 ms of silence. Run Calibrate Silence if room noise triggers stray notes.',
    },
    star_power: {
        title: 'Star Power Overdrive',
        body: 'Hit blue Star Power notes to fill this meter to 50%+, then press Space to double your score multiplier up to 8x.',
    },
    academy_lesson: {
        title: 'Academy Practice Tip',
        body: 'Lessons save your best score and accuracy locally. Toggle Wait Mode anytime if you want the highway to pause on each note until you play it.',
    },
};
exports.MISSION_001_STRINGS = [
    { index: 0, string: 6, label: 'E — 6th String (Low E)', short: 'E (6th)', midi: 40, noteName: 'E2', hz: 82.4, fretLabel: 'Open 6' },
    { index: 1, string: 5, label: 'A — 5th String', short: 'A (5th)', midi: 45, noteName: 'A2', hz: 110.0, fretLabel: 'Open 5' },
    { index: 2, string: 4, label: 'D — 4th String', short: 'D (4th)', midi: 50, noteName: 'D3', hz: 146.8, fretLabel: 'Open 4' },
    { index: 3, string: 3, label: 'G — 3rd String', short: 'G (3rd)', midi: 55, noteName: 'G3', hz: 196.0, fretLabel: 'Open 3' },
    { index: 4, string: 2, label: 'B — 2nd String', short: 'B (2nd)', midi: 59, noteName: 'B3', hz: 246.9, fretLabel: 'Open 2' },
    { index: 5, string: 1, label: 'E — 1st String (High e)', short: 'e (1st)', midi: 64, noteName: 'E4', hz: 329.6, fretLabel: 'Open 1' },
];
function createMission001Session() {
    const notes = exports.MISSION_001_STRINGS.map((m, idx) => {
        const baseMidi = music_1.STRINGS[(0, music_1.stringIdx)(m.string)].baseMidi;
        return {
            id: `m001-${m.string}`,
            bar: Math.floor(idx / 2) + 1,
            beat: (idx % 2) * 2 + 1,
            durationBeats: 1.5,
            string: m.string,
            fret: 0,
            midi: baseMidi,
            noteName: (0, music_1.midiToName)(baseMidi),
            articulation: 'open',
            vibratoExpected: false,
            isStarPower: idx === 5,
        };
    });
    const exercise = {
        id: 'mission-001-meet-your-guitar',
        title: 'MISSION 001 — Meet Your Guitar',
        subtitle: 'Identify and play all six open strings: E · A · D · G · B · e',
        totalBars: 3,
        groove: {
            key: 'E',
            mode: 'minor_pentatonic',
            style: 'ambient_drone',
            tempoBpm: 72,
            chordProgression: ['E – A', 'D – G', 'B – e'],
        },
        scaleContextDots: exports.MISSION_001_STRINGS.map((m) => ({
            string: m.string,
            fret: 0,
            isRoot: m.string === 6 || m.string === 1,
        })),
        notes,
    };
    const backing = {
        chords: [
            [40, 47, 52, 55],
            [50, 55, 59, 62],
            [40, 47, 52, 64],
        ],
        bassRoots: [40, 50, 40],
    };
    return { exercise, backing };
}
function loadOnboardingState() {
    try {
        if (typeof window === 'undefined' || !window.localStorage) {
            return { ...exports.DEFAULT_ONBOARDING_STATE, phase: 'idle', completed: true };
        }
        const raw = window.localStorage.getItem(exports.ONBOARDING_STORAGE_KEY);
        if (!raw)
            return { ...exports.DEFAULT_ONBOARDING_STATE };
        const parsed = JSON.parse(raw);
        const completed = Boolean(parsed.completed);
        const phase = completed
            ? 'idle'
            : parsed.phase === 'tour' || parsed.phase === 'mission001' || parsed.phase === 'welcome'
                ? parsed.phase
                : 'welcome';
        return {
            completed,
            phase,
            tourStep: typeof parsed.tourStep === 'number'
                ? Math.max(0, Math.min(exports.TOUR_STEPS.length - 1, parsed.tourStep))
                : 0,
            mission001Completed: Boolean(parsed.mission001Completed),
            dismissedHints: Array.isArray(parsed.dismissedHints)
                ? parsed.dismissedHints.filter((h) => typeof h === 'string')
                : [],
        };
    }
    catch {
        return { ...exports.DEFAULT_ONBOARDING_STATE };
    }
}
function saveOnboardingState(state) {
    try {
        if (typeof window !== 'undefined' && window.localStorage) {
            window.localStorage.setItem(exports.ONBOARDING_STORAGE_KEY, JSON.stringify(state));
        }
    }
    catch {
        // ignore storage errors
    }
    return state;
}
function dismissContextualHint(state, hintId) {
    if (state.dismissedHints.includes(hintId))
        return state;
    return saveOnboardingState({
        ...state,
        dismissedHints: [...state.dismissedHints, hintId],
    });
}
