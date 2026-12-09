import { PRESETS } from '../../presets'
import type { BackingData, Exercise, GameState, StemMixer } from '../../types/music'

export interface LaunchStudioPayload {
  startMode: 'free' | 'tour' | 'mission001' | 'academy'
  exercise?: Exercise
  backing?: BackingData
}

export const SLIDES = [
  { id: 'highway', num: '01', label: 'Highway', title: 'Live 3D Highway' },
  { id: 'rocksmith', num: '02', label: 'Why Wicked', title: 'No Cables, No Wait' },
  { id: 'ghost', num: '03', label: 'Ghost AI', title: 'Command Your Band' },
  { id: 'academy', num: '04', label: 'Academy', title: 'Zero-to-Modal Path' },
  { id: 'roadmap', num: '05', label: 'Founders', title: 'Founders & Cloud Stems' },
] as const

export const PREVIEW_PRESETS: Array<{ id: keyof typeof PRESETS; label: string }> = [
  { id: 'adorian', label: 'A Dorian Groove' },
  { id: 'banchor', label: 'Blues Shuffle' },
  { id: 'gbass', label: 'G Bass Pocket' },
  { id: 'elydian', label: 'E Lydian Shimmer' },
]

export const GHOST_DEMO_PROMPTS = [
  'Ghost, give me a blues shuffle in A at 75 BPM',
  'Play a bass rhythm in G at 85 BPM',
  'Create a Dorian lead with bends in D at 82 BPM',
  'Funk pocket in E minor at 96 BPM',
]

export const COMPARISON_ROWS: Array<{
  dimension: string
  wicked: string
  rocksmith: string
  wickedPct: number
  rocksmithPct: number
}> = [
  {
    dimension: 'Setup Speed',
    wicked: '10 sec · One tab',
    rocksmith: '45 min · 20 GB download',
    wickedPct: 96,
    rocksmithPct: 24,
  },
  {
    dimension: 'Required Hardware',
    wicked: 'Any USB amp or mic ($0)',
    rocksmith: 'Proprietary cable ($30+)',
    wickedPct: 94,
    rocksmithPct: 35,
  },
  {
    dimension: 'Neck & Chord View',
    wicked: 'Pre-Viz + 3D + Radar',
    rocksmith: 'Scrolling tabs only',
    wickedPct: 92,
    rocksmithPct: 40,
  },
  {
    dimension: 'AI Band Director',
    wicked: 'Custom grooves on voice',
    rocksmith: 'Fixed song catalog',
    wickedPct: 95,
    rocksmithPct: 20,
  },
  {
    dimension: 'First Session',
    wicked: 'Free Mission 001 + Academy',
    rocksmith: 'Monthly paywall first',
    wickedPct: 98,
    rocksmithPct: 18,
  },
]

export const PREVIEW_STEMS: StemMixer = {
  drums: { vol: 0.7, muted: false },
  bass: { vol: 0.75, muted: false },
  chords: { vol: 0.6, muted: false },
  lead: { vol: 0.5, muted: false },
}

export function createPreviewState(exercise: Exercise, backing: BackingData): GameState {
  return {
    exercise,
    backing,
    isPlaying: true,
    waitMode: false,
    starPowerPct: 65,
    starPowerActive: false,
    score: 0,
    streak: 0,
    multiplier: 1,
    currentBeat: 0,
    selectedBarFilter: 0,
    loopRange: null,
    hitIds: new Set<string>(),
    vibratoBonusIds: new Set<string>(),
    detectedMidi: null,
    detectedHz: 0,
    detectedCents: 0,
    detectedDb: -96,
    nearestString: null,
    lastValidPitchTime: 0,
    recentCentsHistory: [],
    liveVibratoCents: 0,
    lastSynthStep: -1,
    lastFrameTime: typeof performance !== 'undefined' ? performance.now() : 0,
  }
}
