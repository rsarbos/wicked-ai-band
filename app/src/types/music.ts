// Music domain types (spec §5), runtime string metadata, and pure helpers.
// This is the single source of truth for note/scale/groove shapes.

export type NoteArticulation = 'strum' | 'hopo' | 'slide' | 'bend' | 'open'
export type IntervalRole = 'R' | 'b3' | '3' | '4' | '#4' | '5' | '6' | 'b7' | '7'
export type StringNumber = 1 | 2 | 3 | 4 | 5 | 6 // 1 = high e, 6 = low E (spec)
export type FretFinger = 1 | 2 | 3 | 4
export type GrooveMode =
  | 'major_pentatonic'
  | 'minor_pentatonic'
  | 'dorian'
  | 'mixolydian'
  | 'lydian'
  | 'blues'
export type GrooveStyle =
  | 'bass_groove'
  | 'blues_shuffle'
  | 'funk_pocket'
  | 'rock_drive'
  | 'ambient_drone'
export type StemName = 'drums' | 'bass' | 'chords' | 'lead'

export interface NoteEvent {
  id: string
  bar: number // 1-indexed measure
  beat: number // 1.0-indexed beat within measure
  durationBeats: number
  string: StringNumber
  fret: number // 0 = open string
  finger?: FretFinger
  midi: number
  noteName: string
  intervalRole?: IntervalRole
  articulation: NoteArticulation
  slideToFret?: number
  bendSemitones?: 0.5 | 1 | 2
  vibratoExpected?: boolean
  isStarPower?: boolean
}

export type HighwayNoteEvent = NoteEvent

export interface ScaleContextDot {
  string: StringNumber
  fret: number
  isRoot?: boolean
}

export interface BackingGrooveConfig {
  key: string
  mode: GrooveMode
  style: GrooveStyle
  tempoBpm: number
  chordProgression: string[]
}

export interface Exercise {
  id: string
  title: string
  subtitle: string
  totalBars: number
  groove: BackingGrooveConfig
  scaleContextDots: ScaleContextDot[]
  notes: NoteEvent[]
}

export type WickedExerciseSession = Exercise

export interface StemChannel {
  vol: number // 0..1
  muted: boolean
}

export type StemMixer = Record<StemName, StemChannel>

// Per-bar MIDI voicings + bass roots used by the procedural Web Audio synth.
// This is runtime synth data and intentionally lives OUTSIDE the spec schema.
export interface BackingData {
  chords: number[][]
  bassRoots: number[]
}

// ---------------------------------------------------------------------------
// Runtime string metadata. Array index 0 = string 6 (low E), index 5 = string 1 (high e).
// ---------------------------------------------------------------------------
export interface StringMeta {
  num: StringNumber
  label: string
  short: string
  baseMidi: number
  color: string
}

export const STRINGS: StringMeta[] = [
  { num: 6, label: 'E (6)', short: 'E', baseMidi: 40, color: '#22c55e' },
  { num: 5, label: 'A (5)', short: 'A', baseMidi: 45, color: '#ef4444' },
  { num: 4, label: 'D (4)', short: 'D', baseMidi: 50, color: '#eab308' },
  { num: 3, label: 'G (3)', short: 'G', baseMidi: 55, color: '#3b82f6' },
  { num: 2, label: 'B (2)', short: 'B', baseMidi: 59, color: '#f97316' },
  { num: 1, label: 'e (1)', short: 'e', baseMidi: 64, color: '#06b6d4' },
]

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

export const BEATS_PER_BAR = 4

/** Map spec string number (1 = high e) to STRINGS array index (0 = low E). */
export function stringIdx(s: StringNumber): number {
  return 6 - s
}

export function stringNumber(idx: number): StringNumber {
  return (6 - idx) as StringNumber
}

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12)
}

export function midiToName(midi: number): string {
  return NOTE_NAMES[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1)
}

export function freqToMidiData(freq: number): { midi: number; cents: number; name: string } {
  const midiFloat = 69 + 12 * Math.log2(freq / 440)
  const midi = Math.round(midiFloat)
  const cents = Math.round((midiFloat - midi) * 100)
  const name = midiToName(midi)
  return { midi, cents, name }
}

const GUITAR_TUNING_BADGES: Array<{ badge: 'E2' | 'A2' | 'D3' | 'G3' | 'B3' | 'e4'; midi: number }> = [
  { badge: 'E2', midi: 40 },
  { badge: 'A2', midi: 45 },
  { badge: 'D3', midi: 50 },
  { badge: 'G3', midi: 55 },
  { badge: 'B3', midi: 59 },
  { badge: 'e4', midi: 64 },
]

/** Return the closest standard guitar tuning string badge (E2..e4) for a frequency in Hz. */
export function nearestStringBadge(freq: number): 'E2' | 'A2' | 'D3' | 'G3' | 'B3' | 'e4' {
  const midiFloat = 69 + 12 * Math.log2(freq / 440)
  let best = GUITAR_TUNING_BADGES[0]
  let bestDist = Infinity
  for (const s of GUITAR_TUNING_BADGES) {
    const dist = Math.abs(midiFloat - s.midi)
    if (dist < bestDist) {
      bestDist = dist
      best = s
    }
  }
  return best.badge
}

export function noteMidi(n: NoteEvent): number {
  return STRINGS[stringIdx(n.string)].baseMidi + n.fret
}

/** Global beat position (0-based across the whole exercise) of a note start. */
export function globalBeat(n: NoteEvent): number {
  return (n.bar - 1) * BEATS_PER_BAR + (n.beat - 1)
}

export function totalBeats(exercise: Exercise): number {
  return exercise.totalBars * BEATS_PER_BAR
}

const INTERVAL_MAP: Record<number, IntervalRole> = {
  0: 'R',
  3: 'b3',
  4: '3',
  5: '4',
  6: '#4',
  7: '5',
  9: '6',
  10: 'b7',
  11: '7',
}

export function intervalRoleFromMidi(midi: number, rootMidi: number): IntervalRole | undefined {
  const st = ((midi - rootMidi) % 12 + 12) % 12
  return INTERVAL_MAP[st]
}

/** Next unhit note closest to the current beat (null when all hit). */
export function activeNote(exercise: Exercise, currentBeat: number, hitIds: Set<string>): NoteEvent | null {
  let best: NoteEvent | null = null
  let bestDist = Infinity
  for (const n of exercise.notes) {
    if (hitIds.has(n.id)) continue
    const dist = Math.abs(globalBeat(n) - currentBeat)
    if (dist < bestDist) {
      bestDist = dist
      best = n
    }
  }
  return best
}

// ---------------------------------------------------------------------------
// Runtime engine state (consumed by the render loop + canvas draw functions).
// ---------------------------------------------------------------------------
export interface GameState {
  exercise: Exercise
  backing: BackingData
  isPlaying: boolean
  waitMode: boolean
  starPowerPct: number
  starPowerActive: boolean
  score: number
  streak: number
  multiplier: number
  currentBeat: number
  selectedBarFilter: number // 0 = all bars, 1..totalBars = isolate a single bar
  loopRange: [number, number] | null // optional 1-indexed [startBar, endBar] loop
  hitIds: Set<string>
  vibratoBonusIds: Set<string>
  detectedMidi: number | null
  detectedHz: number
  detectedCents: number
  detectedDb: number
  nearestString: string | null
  lastValidPitchTime: number
  recentCentsHistory: number[]
  liveVibratoCents: number
  lastSynthStep: number
  lastFrameTime: number
}
