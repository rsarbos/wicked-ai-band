import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BAND_STEPS_PER_BAR,
  buildBandStepEvents,
  computeSwingOffsetSec,
  normalizeBassMidi,
  stepHumanize,
} from '../src/audio/bandPatterns'
import type { AcousticDrumKind, StringVoiceKind } from '../src/audio/physicalModels'
import {
  renderAcousticDrum,
  renderKarplusStrongString,
  renderRhodesVoice,
} from '../src/audio/physicalModels'
import { analyzePitchFrame } from '../src/audio/pitchDetector'
import type { BackingData, GrooveStyle } from '../src/types/music'

const SAMPLE_BACKING: BackingData = {
  chords: [
    [45, 52, 57, 60], // Am7
    [50, 57, 62, 66], // D9
    [45, 52, 57, 60], // Am7
    [47, 53, 57, 62], // Bm7/E7 turnaround
  ],
  bassRoots: [45, 50, 45, 47],
}

test('BandEngine: normalizeBassMidi keeps bass notes within 4-string electric bass range (28..55)', () => {
  assert.equal(normalizeBassMidi(16), 28)
  assert.equal(normalizeBassMidi(33), 33)
  assert.equal(normalizeBassMidi(45), 45)
  assert.equal(normalizeBassMidi(64), 52)
})

test('BandEngine: computeSwingOffsetSec applies authentic triplet swing on blues_shuffle and pocket on funk_pocket', () => {
  const downbeat = computeSwingOffsetSec(0, 'blues_shuffle', 80)
  const shuffleUpbeat = computeSwingOffsetSec(2, 'blues_shuffle', 80)
  assert.equal(downbeat, 0)
  assert.ok(shuffleUpbeat > 0.1, `Expected strong triplet shuffle offset at 80 BPM, got ${shuffleUpbeat}`)

  const funkDown = computeSwingOffsetSec(0, 'funk_pocket', 100)
  const funkOdd16 = computeSwingOffsetSec(1, 'funk_pocket', 100)
  assert.equal(funkDown, 0)
  assert.ok(funkOdd16 > 0.015 && funkOdd16 < 0.04, `Expected subtle 16th funk swing, got ${funkOdd16}`)

  assert.equal(computeSwingOffsetSec(4, 'rock_drive', 120), 0)
})

test('BandEngine: buildBandStepEvents produces distinct, style-accurate drums, bass, and strummed chords', () => {
  const styles: GrooveStyle[] = ['funk_pocket', 'blues_shuffle', 'rock_drive', 'bass_groove', 'ambient_drone']

  for (const style of styles) {
    const bar0 = Array.from({ length: BAND_STEPS_PER_BAR }, (_, step) =>
      buildBandStepEvents(step, SAMPLE_BACKING, style, 96),
    )

    assert.ok(bar0.some((e) => e.drums.kick !== undefined), `${style} should schedule kicks`)
    assert.ok(bar0.some((e) => e.drums.snare !== undefined), `${style} should schedule snares`)
    assert.ok(bar0.some((e) => e.bass !== undefined), `${style} should schedule bass notes`)
    assert.ok(bar0.some((e) => e.chords !== undefined), `${style} should schedule chord comping`)

    for (const ev of bar0) {
      if (ev.bass) {
        assert.ok(ev.bass.midi >= 28 && ev.bass.midi <= 55, `${style} bass MIDI out of range: ${ev.bass.midi}`)
        assert.ok(ev.bass.durationSec > 0)
      }
      if (ev.chords) {
        assert.equal(ev.chords.midis.length, 4)
        assert.ok(ev.chords.strumStepSec > 0)
      }
    }
  }

  const funkBar = Array.from({ length: BAND_STEPS_PER_BAR }, (_, step) =>
    buildBandStepEvents(step, SAMPLE_BACKING, 'funk_pocket', 100),
  )
  assert.ok(funkBar.some((e) => e.drums.snare?.isGhost), 'funk_pocket should have ghost snares')
  assert.ok(funkBar.some((e) => e.bass?.articulation === 'pop'), 'funk_pocket should have bass pops')
  assert.ok(funkBar.some((e) => e.chords?.voicingMode === 'guitar_clean'), 'funk_pocket should use clean guitar')

  const bluesBar = Array.from({ length: BAND_STEPS_PER_BAR }, (_, step) =>
    buildBandStepEvents(step, SAMPLE_BACKING, 'blues_shuffle', 80),
  )
  const bluesBassMidis = new Set(bluesBar.map((e) => e.bass?.midi).filter((m): m is number => m !== undefined))
  assert.ok(bluesBassMidis.size >= 4, 'blues_shuffle should play a multi-note walking bassline')
  assert.ok(bluesBar.some((e) => e.drums.ride !== undefined), 'blues_shuffle should include ride cymbal')
  assert.ok(bluesBar.some((e) => e.chords?.voicingMode === 'rhodes'), 'blues_shuffle should use rhodes comping')

  const rockStart = buildBandStepEvents(0, SAMPLE_BACKING, 'rock_drive', 115)
  assert.ok(rockStart.drums.crash, 'rock_drive should hit a crash on bar 0 step 0')
  assert.equal(rockStart.chords?.voicingMode, 'guitar_crunch')

  // Bar 4 turnaround fill schedules toms in rock_drive
  const rockTurnaround = Array.from({ length: BAND_STEPS_PER_BAR }, (_, step) =>
    buildBandStepEvents(3 * BAND_STEPS_PER_BAR + step, SAMPLE_BACKING, 'rock_drive', 115),
  )
  assert.ok(rockTurnaround.some((e) => e.drums.tom?.pitch === 'hi'))
  assert.ok(rockTurnaround.some((e) => e.drums.tom?.pitch === 'lo'))

  const ambientStart = buildBandStepEvents(0, SAMPLE_BACKING, 'ambient_drone', 72)
  assert.equal(ambientStart.bass?.articulation, 'sub')
  assert.equal(ambientStart.chords?.voicingMode, 'pad')
})

test('BandEngine: bar index wraps cleanly across chord progression and stepHumanize stays in [0, 1)', () => {
  const bar4Step0 = buildBandStepEvents(4 * BAND_STEPS_PER_BAR, SAMPLE_BACKING, 'rock_drive', 100)
  assert.equal(bar4Step0.barIndex, 0)
  assert.equal(bar4Step0.stepInBar, 0)

  for (let i = 0; i < 64; i++) {
    const h = stepHumanize(i, 7)
    assert.ok(h >= 0 && h < 1)
  }
})

test('Rock strums leave room for the turnaround and damp the upstroke', () => {
  const at = (step: number) => buildBandStepEvents(step, SAMPLE_BACKING, 'rock_drive', 100)
  assert.equal(at(6).chords?.palmMuted, true)
  assert.ok(at(6).chords!.durationSec < at(0).chords!.durationSec)
  assert.ok(at(60).chords!.durationSec < .15)
  assert.equal(at(31).drums.snare?.isGhost, true)
})

test('PhysicalModels: Karplus-Strong strings stay bounded, decay naturally, and tune accurately', () => {
  const sr = 48000
  const bassVoices: StringVoiceKind[] = ['bass_finger', 'bass_pick', 'bass_pop', 'bass_sub']
  for (const kind of bassVoices) {
    const buf = renderKarplusStrongString(110, 0.8, sr, kind, 0)
    assert.equal(buf.length, Math.floor(sr * 0.8))
    for (let i = 0; i < buf.length; i++) {
      assert.ok(Number.isFinite(buf[i]) && Math.abs(buf[i]) <= 1.0, `${kind} sample out of bounds`)
    }
    const frame = buf.subarray(4096, 4096 + 2048)
    const detected = analyzePitchFrame(frame, sr, { noiseGatePct: 2, clarityThreshold: 0.72 })
    assert.equal(detected.valid, true, `Expected valid YIN pitch for ${kind} A2`)
    assert.equal(detected.midi, 45, `Expected A2 (MIDI 45) for ${kind}, got ${detected.midi}`)
    assert.ok(Math.abs(detected.cents) <= 5, `Expected |cents| <= 5 for ${kind}, got ${detected.cents}`)
  }

  const guitarVoices: StringVoiceKind[] = ['guitar_clean', 'guitar_crunch', 'guitar_lead']
  for (const kind of guitarVoices) {
    const buf220 = renderKarplusStrongString(220, 0.8, sr, kind, 0)
    for (let i = 0; i < buf220.length; i++) {
      assert.ok(Number.isFinite(buf220[i]) && Math.abs(buf220[i]) <= 1.0, `${kind} sample out of bounds`)
    }
    const detected220 = analyzePitchFrame(buf220.subarray(4096, 4096 + 2048), sr, {
      noiseGatePct: 2,
      clarityThreshold: 0.72,
    })
    assert.equal(detected220.valid, true, `Expected valid YIN pitch for ${kind} A3`)
    assert.equal(detected220.midi, 57, `Expected A3 (MIDI 57) for ${kind}, got ${detected220.midi}`)
    assert.ok(Math.abs(detected220.cents) <= 5, `Expected |cents| <= 5 for ${kind}, got ${detected220.cents}`)

    const buf110 = renderKarplusStrongString(110, 0.8, sr, kind, 0)
    const detected110 = analyzePitchFrame(buf110.subarray(4096, 4096 + 2048), sr, {
      noiseGatePct: 2,
      clarityThreshold: 0.85,
    })
    assert.equal(detected110.valid, true, `Expected valid YIN pitch for ${kind} A2`)
    assert.equal(detected110.midi, 45, `Expected A2 (MIDI 45) for ${kind}, got ${detected110.midi}`)
  }

  // Also test Rhodes electric piano voice
  const rhodes = renderRhodesVoice(261.63, 0.75, sr, 0.8)
  const rhodesFrame = rhodes.subarray(2048, 4096)
  const rhodesPitch = analyzePitchFrame(rhodesFrame, sr, { noiseGatePct: 2, clarityThreshold: 0.72 })
  assert.equal(rhodesPitch.valid, true)
  assert.equal(rhodesPitch.midi, 60)
})

test('PhysicalModels: acoustic drum variants render bounded studio transients and natural decay', () => {
  const sr = 48000
  const kinds: AcousticDrumKind[] = [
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
  ]
  for (const kind of kinds) {
    const v0 = renderAcousticDrum(kind, sr, 0)
    const v1 = renderAcousticDrum(kind, sr, 1)
    assert.ok(v0.length > 1000)
    let peak = 0
    for (let i = 0; i < v0.length; i++) {
      assert.ok(Number.isFinite(v0[i]) && Math.abs(v0[i]) <= 1.0)
      if (Math.abs(v0[i]) > peak) peak = Math.abs(v0[i])
    }
    assert.ok(peak > 0.2, `${kind} should produce strong audible transient`)
    assert.notDeepEqual(v0.subarray(0, 64), v1.subarray(0, 64), `${kind} variants should differ`)
  }
})
