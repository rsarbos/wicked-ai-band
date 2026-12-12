// Pure 16th-note band arrangement, bassline generator, swing calculator, and chord comping engine.
// Zero Web Audio / DOM dependencies so all groove logic is deterministically testable in Node.
import type { BackingData, GrooveStyle } from '../types/music'

export const BAND_STEPS_PER_BEAT = 4
export const BAND_STEPS_PER_BAR = 16

export type BassArticulation = 'finger' | 'pick' | 'pop' | 'ghost' | 'sub'
export type ChordVoicingMode = 'rhodes' | 'guitar_clean' | 'guitar_crunch' | 'pad'

export interface KickEvent {
  velocity: number
  tone: 'punch' | 'sub' | 'ghost'
}

export interface SnareEvent {
  velocity: number
  isGhost: boolean
  isRim?: boolean
}

export interface HatEvent {
  velocity: number
  open: boolean
}

export interface RideEvent {
  velocity: number
  bell: boolean
}

export interface CrashEvent {
  velocity: number
}

export interface TomEvent {
  velocity: number
  pitch: 'hi' | 'lo'
}

export interface BassEvent {
  midi: number
  durationSec: number
  velocity: number
  articulation: BassArticulation
}

export interface ChordCompEvent {
  midis: number[]
  durationSec: number
  velocity: number
  strumStepSec: number
  strumDir: 'down' | 'up'
  voicingMode: ChordVoicingMode
  palmMuted?: boolean
}

export interface BandStepEvents {
  barIndex: number
  stepInBar: number
  swingOffsetSec: number
  drums: {
    kick?: KickEvent
    snare?: SnareEvent
    hat?: HatEvent
    ride?: RideEvent
    crash?: CrashEvent
    tom?: TomEvent
  }
  bass?: BassEvent
  chords?: ChordCompEvent
}

/** Deterministic pseudo-random float in [0, 1) for subtle humanization without Math.random(). */
export function stepHumanize(stepIndex: number, salt = 0): number {
  let x = (stepIndex * 374761393 + salt * 668265263) >>> 0
  x = ((x ^ (x >> 13)) * 1274126177) >>> 0
  return ((x ^ (x >> 16)) >>> 0) / 4294967296
}

/** Clamp a bass MIDI note into a realistic 4-string electric bass range (E1=28 .. G3=55). */
export function normalizeBassMidi(midi: number): number {
  let m = midi
  while (m < 28) m += 12
  while (m > 55) m -= 12
  return m
}

/** Compute tempo-aware micro-timing offset (swing / pocket) for a 16th-note step. */
export function computeSwingOffsetSec(
  step16: number,
  style: GrooveStyle,
  tempoBpm: number,
): number {
  const safeBpm = Math.max(40, Math.min(240, tempoBpm || 100))
  const beatSec = 60 / safeBpm
  const sixteenthSec = beatSec / 4
  const stepInBar = ((step16 % BAND_STEPS_PER_BAR) + BAND_STEPS_PER_BAR) % BAND_STEPS_PER_BAR

  if (style === 'blues_shuffle') {
    // Classic triplet shuffle pushes the upbeat 8th (step % 4 === 2) from 0.50 to ~0.667 of a beat.
    if (stepInBar % 4 === 2) {
      return beatSec * 0.165
    }
    if (stepInBar % 4 === 3) {
      return beatSec * 0.08
    }
    return 0
  }

  if (style === 'funk_pocket') {
    // Tight MPC 16th-note pocket swing on odd 16ths
    if (stepInBar % 2 === 1) {
      return sixteenthSec * 0.16
    }
    return 0
  }

  if (style === 'bass_groove') {
    // Subtle laid-back neo-soul pocket on odd 16ths + tiny backbeat layback
    if (stepInBar % 2 === 1) {
      return sixteenthSec * 0.11
    }
    if (stepInBar === 4 || stepInBar === 12) {
      return 0.004
    }
    return 0
  }

  if (style === 'ambient_drone') {
    return stepInBar === 0 ? 0 : 0.006
  }

  // rock_drive: locked straight grid with tiny organic drift on secondary offbeats
  if (stepInBar % 4 === 0) return 0
  return (stepHumanize(step16, 11) - 0.5) * 0.004
}

function inferThirdOffset(chord: number[], rootBassMidi: number): number {
  if (!chord || chord.length === 0) return 3
  const rootPc = ((rootBassMidi % 12) + 12) % 12
  for (const m of chord) {
    const interval = ((m % 12) - rootPc + 12) % 12
    if (interval === 4) return 4
    if (interval === 3) return 3
  }
  return 3
}

function approachBassMidi(currentRoot: number, nextRoot: number): number {
  const diff = nextRoot - currentRoot
  if (diff === 0) return normalizeBassMidi(currentRoot + 7)
  // Stepwise half-step or whole-step approach into the next bar's root
  const approach = diff > 0 ? nextRoot - 1 : nextRoot + 1
  return normalizeBassMidi(approach)
}

function buildDrumEvents(
  stepInBar: number,
  barIndex: number,
  totalBars: number,
  style: GrooveStyle,
  human: number,
): BandStepEvents['drums'] {
  const drums: BandStepEvents['drums'] = {}
  const isTurnaroundBar = barIndex === totalBars - 1
  const velJitter = 0.94 + human * 0.12

  if (barIndex === 0 && stepInBar === 0 && style !== 'ambient_drone') {
    drums.crash = { velocity: style === 'rock_drive' ? 0.85 : 0.62 }
  } else if (style === 'rock_drive' && totalBars >= 4 && barIndex === 2 && stepInBar === 0) {
    drums.crash = { velocity: 0.58 }
  }

  if (style === 'funk_pocket') {
    if (stepInBar === 0 || stepInBar === 6 || stepInBar === 10) {
      drums.kick = { velocity: (stepInBar === 0 ? 0.95 : 0.82) * velJitter, tone: 'punch' }
    } else if (stepInBar === 3 || (isTurnaroundBar && stepInBar === 14)) {
      drums.kick = { velocity: 0.56 * velJitter, tone: 'ghost' }
    }

    if (stepInBar === 4 || stepInBar === 12) {
      drums.snare = { velocity: 0.92 * velJitter, isGhost: false }
    } else if (stepInBar === 7 || stepInBar === 9 || stepInBar === 15) {
      drums.snare = { velocity: (isTurnaroundBar && stepInBar === 15 ? 0.42 : 0.25) * velJitter, isGhost: true }
    }

    const openHat = stepInBar === 14 || (barIndex % 2 === 1 && stepInBar === 10)
    const accent = stepInBar % 4 === 0 ? 0.82 : stepInBar % 2 === 0 ? 0.58 : 0.36
    if (stepInBar !== 4 || !isTurnaroundBar) {
      drums.hat = { velocity: accent * velJitter, open: openHat }
    }
    if (isTurnaroundBar && stepInBar === 14) {
      drums.tom = { velocity: 0.56 * velJitter, pitch: 'hi' }
    }
    return drums
  }

  if (style === 'blues_shuffle') {
    if (stepInBar === 0 || stepInBar === 8) {
      drums.kick = { velocity: 0.88 * velJitter, tone: 'sub' }
    } else if (stepInBar === 6 || (isTurnaroundBar && stepInBar === 14)) {
      drums.kick = { velocity: 0.58 * velJitter, tone: 'ghost' }
    }

    if (stepInBar === 4 || stepInBar === 12) {
      drums.snare = { velocity: 0.82 * velJitter, isGhost: false }
    } else if (stepInBar === 15 || (isTurnaroundBar && stepInBar === 14)) {
      drums.snare = { velocity: 0.28 * velJitter, isGhost: true }
    }

    if (stepInBar % 2 === 0) {
      drums.ride = {
        velocity: (stepInBar % 4 === 0 ? 0.78 : 0.5) * velJitter,
        bell: stepInBar === 0 || stepInBar === 8,
      }
    }
    if (stepInBar === 4 || stepInBar === 12) {
      drums.hat = { velocity: 0.38, open: false }
    }
    if (isTurnaroundBar && stepInBar === 15) {
      drums.tom = { velocity: 0.52 * velJitter, pitch: 'lo' }
    }
    return drums
  }

  if (style === 'rock_drive') {
    if (stepInBar === 0 || stepInBar === 6 || stepInBar === 8 || stepInBar === 10) {
      drums.kick = { velocity: (stepInBar === 0 ? 0.98 : 0.86) * velJitter, tone: 'punch' }
    } else if (isTurnaroundBar && stepInBar === 14) {
      drums.kick = { velocity: 0.72 * velJitter, tone: 'punch' }
    }

    if (stepInBar === 4 || stepInBar === 12) {
      drums.snare = { velocity: 0.96 * velJitter, isGhost: false }
    } else if (isTurnaroundBar && stepInBar === 14) {
      drums.snare = { velocity: 0.72 * velJitter, isGhost: false }
    }

    if (isTurnaroundBar && (stepInBar === 13 || stepInBar === 15)) {
      drums.tom = {
        velocity: (stepInBar === 13 ? 0.74 : 0.86) * velJitter,
        pitch: stepInBar === 13 ? 'hi' : 'lo',
      }
    }

    if (stepInBar % 2 === 0 && !(isTurnaroundBar && stepInBar >= 14)) {
      drums.hat = {
        velocity: (stepInBar % 4 === 0 ? 0.82 : 0.56) * velJitter,
        open: stepInBar === 14 || (barIndex % 2 === 1 && stepInBar === 6),
      }
    }
    return drums
  }

  if (style === 'bass_groove') {
    if (stepInBar === 0 || stepInBar === 3 || stepInBar === 8 || stepInBar === 10) {
      drums.kick = { velocity: (stepInBar === 3 ? 0.64 : 0.9) * velJitter, tone: 'sub' }
    }

    if (stepInBar === 4 || stepInBar === 12) {
      drums.snare = { velocity: 0.85 * velJitter, isGhost: false }
    } else if (stepInBar === 7 || stepInBar === 15) {
      drums.snare = { velocity: 0.24 * velJitter, isGhost: true }
    }

    if (isTurnaroundBar && stepInBar === 14) {
      drums.tom = { velocity: 0.54 * velJitter, pitch: 'lo' }
    }

    drums.hat = {
      velocity: (stepInBar % 4 === 0 ? 0.74 : stepInBar % 2 === 0 ? 0.48 : 0.3) * velJitter,
      open: isTurnaroundBar && stepInBar === 14,
    }
    return drums
  }

  // ambient_drone
  if (stepInBar === 0 || stepInBar === 8) {
    drums.kick = { velocity: stepInBar === 0 ? 0.65 : 0.45, tone: 'sub' }
  }
  if (stepInBar === 4 || stepInBar === 12) {
    drums.snare = { velocity: 0.32, isGhost: true, isRim: true }
  }
  if (stepInBar % 4 === 0) {
    drums.ride = { velocity: stepInBar === 0 ? 0.42 : 0.28, bell: false }
  }
  return drums
}

function buildBassEvent(
  stepInBar: number,
  barIndex: number,
  totalBars: number,
  backing: BackingData,
  style: GrooveStyle,
  beatSec: number,
): BassEvent | undefined {
  const rawRoot = backing.bassRoots[barIndex] ?? 45
  const nextRawRoot = backing.bassRoots[(barIndex + 1) % totalBars] ?? rawRoot
  const root = normalizeBassMidi(rawRoot - 12)
  const nextRoot = normalizeBassMidi(nextRawRoot - 12)
  const chord = backing.chords[barIndex] ?? [rawRoot, rawRoot + 3, rawRoot + 7]
  const thirdOffset = inferThirdOffset(chord, rawRoot)
  const fifth = normalizeBassMidi(root + 7)
  const octave = normalizeBassMidi(root + 12)
  const sixth = normalizeBassMidi(root + 9)
  const flatSeven = normalizeBassMidi(root + 10)
  const approach = approachBassMidi(root, nextRoot)

  if (style === 'funk_pocket') {
    const map: Record<number, BassEvent> = {
      0: { midi: root, durationSec: beatSec * 0.42, velocity: 0.92, articulation: 'finger' },
      2: { midi: root, durationSec: beatSec * 0.14, velocity: 0.34, articulation: 'ghost' },
      3: { midi: octave, durationSec: beatSec * 0.22, velocity: 0.84, articulation: 'pop' },
      6: { midi: fifth, durationSec: beatSec * 0.32, velocity: 0.78, articulation: 'finger' },
      8: { midi: root, durationSec: beatSec * 0.38, velocity: 0.86, articulation: 'finger' },
      10: { midi: flatSeven, durationSec: beatSec * 0.28, velocity: 0.76, articulation: 'pop' },
      11: { midi: root, durationSec: beatSec * 0.14, velocity: 0.3, articulation: 'ghost' },
      14: { midi: approach, durationSec: beatSec * 0.22, velocity: 0.74, articulation: 'finger' },
      15: { midi: octave, durationSec: beatSec * 0.18, velocity: 0.68, articulation: 'pop' },
    }
    return map[stepInBar]
  }

  if (style === 'blues_shuffle') {
    const third = normalizeBassMidi(root + thirdOffset)
    const map: Record<number, BassEvent> = {
      0: { midi: root, durationSec: beatSec * 0.55, velocity: 0.9, articulation: 'finger' },
      2: { midi: third, durationSec: beatSec * 0.34, velocity: 0.72, articulation: 'finger' },
      4: { midi: fifth, durationSec: beatSec * 0.52, velocity: 0.82, articulation: 'finger' },
      6: { midi: sixth, durationSec: beatSec * 0.34, velocity: 0.74, articulation: 'finger' },
      8: { midi: flatSeven, durationSec: beatSec * 0.52, velocity: 0.84, articulation: 'finger' },
      10: { midi: sixth, durationSec: beatSec * 0.34, velocity: 0.72, articulation: 'finger' },
      12: { midi: fifth, durationSec: beatSec * 0.48, velocity: 0.8, articulation: 'finger' },
      14: { midi: approach, durationSec: beatSec * 0.34, velocity: 0.76, articulation: 'finger' },
    }
    return map[stepInBar]
  }

  if (style === 'rock_drive') {
    if (stepInBar % 2 !== 0) return undefined
    let midi = root
    if (stepInBar === 10) midi = fifth
    else if (stepInBar === 12) midi = root
    else if (stepInBar === 14) midi = barIndex === totalBars - 1 ? approach : fifth
    return {
      midi,
      durationSec: beatSec * 0.42,
      velocity: stepInBar % 4 === 0 ? 0.9 : 0.72,
      articulation: 'pick',
    }
  }

  if (style === 'bass_groove') {
    const map: Record<number, BassEvent> = {
      0: { midi: root, durationSec: beatSec * 0.62, velocity: 0.94, articulation: 'finger' },
      3: { midi: octave, durationSec: beatSec * 0.25, velocity: 0.82, articulation: 'pop' },
      4: { midi: root, durationSec: beatSec * 0.14, velocity: 0.28, articulation: 'ghost' },
      6: { midi: fifth, durationSec: beatSec * 0.42, velocity: 0.8, articulation: 'finger' },
      8: { midi: root, durationSec: beatSec * 0.48, velocity: 0.88, articulation: 'finger' },
      10: { midi: flatSeven, durationSec: beatSec * 0.38, velocity: 0.78, articulation: 'finger' },
      12: { midi: fifth, durationSec: beatSec * 0.4, velocity: 0.76, articulation: 'finger' },
      14: { midi: approach, durationSec: beatSec * 0.26, velocity: 0.74, articulation: 'finger' },
    }
    return map[stepInBar]
  }

  // ambient_drone
  if (stepInBar === 0) {
    return { midi: root, durationSec: beatSec * 1.9, velocity: 0.76, articulation: 'sub' }
  }
  if (stepInBar === 8) {
    return { midi: fifth, durationSec: beatSec * 1.75, velocity: 0.58, articulation: 'sub' }
  }
  return undefined
}

function buildChordEvent(
  stepInBar: number,
  barIndex: number,
  backing: BackingData,
  style: GrooveStyle,
  beatSec: number,
): ChordCompEvent | undefined {
  const midis = backing.chords[barIndex] ?? [45, 52, 57, 60]

  if (style === 'funk_pocket') {
    if (stepInBar === 0) {
      return {
        midis,
        durationSec: beatSec * 0.24,
        velocity: 0.76,
        strumStepSec: 0.008,
        strumDir: 'down',
        voicingMode: 'guitar_clean',
      }
    }
    if (stepInBar === 3 || stepInBar === 6 || stepInBar === 11 || stepInBar === 14) {
      return {
        midis,
        durationSec: beatSec * 0.16,
        velocity: stepInBar === 6 ? 0.72 : 0.58,
        strumStepSec: 0.007,
        strumDir: stepInBar === 14 ? 'down' : 'up',
        voicingMode: 'guitar_clean',
      }
    }
    return undefined
  }

  if (style === 'blues_shuffle') {
    if (stepInBar === 0 || stepInBar === 6 || stepInBar === 10 || stepInBar === 14) {
      return {
        midis,
        durationSec: stepInBar === 0 ? beatSec * 0.75 : beatSec * 0.34,
        velocity: stepInBar === 0 ? 0.78 : 0.62,
        strumStepSec: 0.011,
        strumDir: stepInBar === 0 ? 'down' : 'up',
        voicingMode: 'rhodes',
      }
    }
    return undefined
  }

  if (style === 'rock_drive') {
    if (stepInBar === 0 || stepInBar === 6 || stepInBar === 8 || stepInBar === 12) {
      return {
        midis,
        durationSec: stepInBar === 0 ? beatSec * 0.95 : beatSec * 0.55,
        velocity: stepInBar === 0 || stepInBar === 8 ? 0.8 : 0.66,
        strumStepSec: 0.009,
        strumDir: stepInBar === 6 ? 'up' : 'down',
        voicingMode: 'guitar_crunch',
      }
    }
    return undefined
  }

  if (style === 'bass_groove') {
    if (stepInBar === 0 || stepInBar === 6 || stepInBar === 14) {
      return {
        midis,
        durationSec: stepInBar === 0 ? beatSec * 0.9 : beatSec * 0.45,
        velocity: stepInBar === 0 ? 0.74 : 0.56,
        strumStepSec: 0.013,
        strumDir: stepInBar === 6 ? 'up' : 'down',
        voicingMode: 'rhodes',
      }
    }
    return undefined
  }

  // ambient_drone
  if (stepInBar === 0 || stepInBar === 8) {
    return {
      midis,
      durationSec: beatSec * 2.1,
      velocity: stepInBar === 0 ? 0.72 : 0.54,
      strumStepSec: 0.024,
      strumDir: stepInBar === 0 ? 'down' : 'up',
      voicingMode: 'pad',
    }
  }
  return undefined
}

/** Build all band stem events for a 16th-note global step index. */
export function buildBandStepEvents(
  step16: number,
  backing: BackingData,
  style: GrooveStyle = 'rock_drive',
  tempoBpm = 100,
): BandStepEvents {
  const safeBpm = Math.max(40, Math.min(240, tempoBpm || 100))
  const beatSec = 60 / safeBpm
  const totalBars = Math.max(1, backing.chords.length)
  const barIndex = Math.floor(step16 / BAND_STEPS_PER_BAR) % totalBars
  const stepInBar = ((step16 % BAND_STEPS_PER_BAR) + BAND_STEPS_PER_BAR) % BAND_STEPS_PER_BAR
  const human = stepHumanize(step16, 3)
  const drums = buildDrumEvents(stepInBar, barIndex, totalBars, style, human)
  const bass = buildBassEvent(stepInBar, barIndex, totalBars, backing, style, beatSec)
  const chords = buildChordEvent(stepInBar, barIndex, backing, style, beatSec)
  // Rehearsable dynamics: lift the last two beats of the phrase, not the clock.
  const turnaround = totalBars > 1 && barIndex === totalBars - 1
  const intensity = turnaround && stepInBar >= 8 ? 1.06 : barIndex % 2 ? .95 : .89
  for (const hit of Object.values(drums)) {
    if (hit) hit.velocity = Math.min(1, hit.velocity * intensity)
  }
  if (bass) bass.velocity *= intensity
  if (style === 'rock_drive' && totalBars >= 4 && barIndex === 1 && stepInBar === 15) {
    drums.snare = { velocity: .37, isGhost: true }
  }
  if (chords && style !== 'ambient_drone') {
    chords.velocity *= intensity * (.95 + .08 * human)
    chords.strumStepSec *= (.82 + .36 * human) * (chords.strumDir === 'up' ? .8 : 1)
    if (style === 'rock_drive') {
      chords.palmMuted = stepInBar === 6 || (stepInBar === 12 && !turnaround)
      if (chords.palmMuted) chords.durationSec = Math.min(.16, beatSec * .29)
      // Release before a chord change and leave space for the closing tom fill.
      if (stepInBar === 12 && turnaround) chords.durationSec = beatSec * .22
      if (stepInBar === 0) chords.durationSec = beatSec * 1.28
    }
  }

  return {
    barIndex,
    stepInBar,
    swingOffsetSec: computeSwingOffsetSec(step16, style, safeBpm),
    drums, bass, chords,
  }
}
