import assert from 'node:assert/strict'
import test from 'node:test'
import { ACADEMY_LESSONS, ACADEMY_TRACKS, saveLessonResult } from '../src/academy/curriculum'
import { analyzePitchFrame } from '../src/audio/pitchDetector'
import { estimateTempoFromSamples, transcribeAudioToExercise } from '../src/audio/songAnalyzer'
import { generateDynamicExercise } from '../src/ghost/exerciseGenerator'
import { parseGhostIntent } from '../src/ghost/intentEngine'
import {
  CONTEXTUAL_HINTS,
  DEFAULT_ONBOARDING_STATE,
  MISSION_001_STRINGS,
  TOUR_STEPS,
  createMission001Session,
  dismissContextualHint,
} from '../src/onboarding/onboardingStore'
import { PRESETS } from '../src/presets'
import { STRINGS, stringIdx } from '../src/types/music'

function makeSineFrame(freq: number, amp: number, sampleRate = 48000, size = 2048): Float32Array {
  const buf = new Float32Array(size)
  for (let i = 0; i < size; i++) {
    buf[i] = amp * Math.sin((2 * Math.PI * freq * i) / sampleRate)
  }
  return buf
}

test('DSP: silence below noise gate stays idle/invalid', () => {
  const silent = new Float32Array(2048)
  const res = analyzePitchFrame(silent, 48000, { noiseGatePct: 12, clarityThreshold: 0.72 })
  assert.equal(res.valid, false)
  assert.equal(res.nearestString, null)
  assert.equal(res.db, -96)
})

test('DSP: aperiodic noise above gate fails clarity threshold', () => {
  const noise = new Float32Array(2048)
  // Deterministic pseudo-random signal
  let seed = 1337
  for (let i = 0; i < noise.length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0
    noise[i] = ((seed / 0xffffffff) * 2 - 1) * 0.4
  }
  const res = analyzePitchFrame(noise, 48000, { noiseGatePct: 10, clarityThreshold: 0.72 })
  assert.equal(res.valid, false)
  assert.ok(res.clarity < 0.72)
})

test('DSP: rejects out-of-band 40 Hz hum and 1116 Hz C#6 idle noise', () => {
  const hum = makeSineFrame(40, 0.5)
  const highLock = makeSineFrame(1116, 0.5)
  assert.equal(
    analyzePitchFrame(hum, 48000, { noiseGatePct: 10, clarityThreshold: 0.72 }).valid,
    false,
  )
  assert.equal(
    analyzePitchFrame(highLock, 48000, { noiseGatePct: 10, clarityThreshold: 0.72 }).valid,
    false,
  )
})

test('DSP: YIN accurately detects standard guitar strings and nearest string badge', () => {
  const cases = [
    { freq: 82.41, expectedName: 'E2', expectedMidi: 40, badge: 'E2' },
    { freq: 110.0, expectedName: 'A2', expectedMidi: 45, badge: 'A2' },
    { freq: 146.83, expectedName: 'D3', expectedMidi: 50, badge: 'D3' },
    { freq: 196.0, expectedName: 'G3', expectedMidi: 55, badge: 'G3' },
    { freq: 246.94, expectedName: 'B3', expectedMidi: 59, badge: 'B3' },
    { freq: 329.63, expectedName: 'E4', expectedMidi: 64, badge: 'e4' },
    { freq: 440.0, expectedName: 'A4', expectedMidi: 69, badge: 'e4' },
  ] as const

  for (const c of cases) {
    const buf = makeSineFrame(c.freq, 0.35)
    const res = analyzePitchFrame(buf, 48000, { noiseGatePct: 10, clarityThreshold: 0.72 })
    assert.equal(res.valid, true, `Expected ${c.expectedName} to be valid`)
    assert.equal(res.midi, c.expectedMidi)
    assert.equal(res.noteName, c.expectedName)
    assert.equal(res.nearestString, c.badge)
    assert.ok(Math.abs(res.cents) <= 5, `Expected |cents| <= 5 for ${c.expectedName}, got ${res.cents}`)
    assert.ok(res.clarity >= 0.95, `Expected high clarity for pure ${c.expectedName}`)
  }
})

test('Schema: all presets conform to spec §5 string/midi invariants', () => {
  for (const [id, ex] of Object.entries(PRESETS)) {
    assert.equal(ex.totalBars, 4, `${id} should have 4 bars`)
    for (const n of ex.notes) {
      assert.ok(n.string >= 1 && n.string <= 6)
      const expectedMidi = STRINGS[stringIdx(n.string)].baseMidi + n.fret
      assert.equal(n.midi, expectedMidi, `${id}:${n.id} midi mismatch`)
    }
  }
})

test('Ghost: parses "Ghost, play a bass rhythm in G at 85 BPM" and generates full dynamic session', () => {
  const actions = parseGhostIntent('Ghost, play a bass rhythm in G at 85 BPM', 78)
  assert.equal(actions.length, 1)
  assert.equal(actions[0].type, 'generate_exercise')
  if (actions[0].type !== 'generate_exercise') return

  assert.equal(actions[0].request.key, 'G')
  assert.equal(actions[0].request.style, 'bass_groove')
  assert.equal(actions[0].request.tempoBpm, 85)

  const { exercise, backing } = generateDynamicExercise(actions[0].request)
  assert.equal(exercise.groove.key, 'G')
  assert.equal(exercise.groove.tempoBpm, 85)
  assert.equal(exercise.groove.chordProgression.length, 4)
  assert.equal(backing.chords.length, 4)
  assert.equal(backing.bassRoots.length, 4)
  assert.ok(exercise.notes.length >= 8)
  assert.ok(exercise.scaleContextDots.some((d) => d.isRoot))

  for (const n of exercise.notes) {
    assert.equal(n.midi, STRINGS[stringIdx(n.string)].baseMidi + n.fret)
    assert.ok(n.bar >= 1 && n.bar <= 4)
    assert.ok(n.beat >= 1 && n.beat < 5)
  }
})

test('Ghost: parses stem solo/mute, bar loops, tempo, wait mode, and calibration commands', () => {
  const solo = parseGhostIntent('solo drums and bass', 78)
  assert.equal(solo[0].type, 'stem_control')
  if (solo[0].type === 'stem_control') {
    const byStem = Object.fromEntries(solo[0].updates.map((u) => [u.stem, u.muted]))
    assert.deepEqual(byStem, { drums: false, bass: false, chords: true, lead: true })
  }

  const mute = parseGhostIntent('mute lead guitar', 78)
  assert.equal(mute[0].type, 'stem_control')
  if (mute[0].type === 'stem_control') {
    assert.deepEqual(mute[0].updates, [{ stem: 'lead', muted: true }])
  }

  const loop = parseGhostIntent('loop bars 1 to 2', 78)
  assert.equal(loop[0].type, 'transport_control')
  if (loop[0].type === 'transport_control') {
    assert.deepEqual(loop[0].loopRange, [1, 2])
  }

  const slow = parseGhostIntent('slow down to 65 bpm', 78)
  assert.equal(slow[0].type, 'transport_control')
  if (slow[0].type === 'transport_control') {
    assert.equal(slow[0].tempoBpm, 65)
  }

  const wait = parseGhostIntent('turn on wait mode', 78)
  assert.equal(wait[0].type, 'transport_control')
  if (wait[0].type === 'transport_control') {
    assert.equal(wait[0].waitMode, true)
  }

  const cal = parseGhostIntent('calibrate noise floor', 78)
  assert.equal(cal[0].type, 'calibrate_silence')
})

test('Phase 4: estimateTempoFromSamples detects 100 BPM pulse grid', () => {
  const sampleRate = 44100
  const durationSec = 8
  const buf = new Float32Array(sampleRate * durationSec)
  const beatIntervalSamples = Math.round((60 / 100) * sampleRate)

  for (let start = 0; start < buf.length - 4000; start += beatIntervalSamples) {
    for (let i = 0; i < 3500; i++) {
      const env = Math.exp(-i / 700)
      buf[start + i] = env * 0.7 * Math.sin((2 * Math.PI * 110 * i) / sampleRate)
    }
  }

  const est = estimateTempoFromSamples(buf, sampleRate)
  assert.ok(Math.abs(est.bpm - 100) <= 3, `Expected ~100 BPM, got ${est.bpm}`)
})

test('Phase 4: transcribeAudioToExercise converts melody buffer into playable fretboard chart', () => {
  const sampleRate = 48000
  const bpm = 120 // 0.5 sec per beat
  const secPerBeat = 60 / bpm
  const totalSec = 8 // 4 bars @ 120 BPM
  const buf = new Float32Array(sampleRate * totalSec)

  // 4-bar melody: A3 (220Hz), C4 (261.63Hz), D4 (293.66Hz), E4 (329.63Hz)
  const melody = [
    { beat: 0, freq: 220.0 },
    { beat: 4, freq: 261.63 },
    { beat: 8, freq: 293.66 },
    { beat: 12, freq: 329.63 },
  ]
  for (const note of melody) {
    const start = Math.floor(note.beat * secPerBeat * sampleRate)
    const len = Math.floor(1.5 * secPerBeat * sampleRate)
    for (let i = 0; i < len && start + i < buf.length; i++) {
      buf[start + i] = 0.4 * Math.sin((2 * Math.PI * note.freq * i) / sampleRate)
    }
  }

  const result = transcribeAudioToExercise(buf, sampleRate, {
    title: 'Test Song',
    maxBars: 4,
    forcedBpm: 120,
  })
  assert.equal(result.exercise.title, 'Test Song')
  assert.equal(result.detectedBpm, 120)
  assert.equal(result.exercise.totalBars, 4)
  assert.ok(result.exercise.notes.length >= 4)
  assert.ok(result.exercise.scaleContextDots.length > 0)
  for (const n of result.exercise.notes) {
    assert.ok(n.string >= 1 && n.string <= 6)
    assert.ok(n.fret >= 0 && n.fret <= 15)
    assert.equal(n.midi, STRINGS[stringIdx(n.string)].baseMidi + n.fret)
  }
})

test('Phase 4: transcribeAudioToExercise spans the full song duration (>4 bars) when maxBars is omitted', () => {
  const sampleRate = 48000
  const bpm = 120 // 2 sec per bar
  const secPerBeat = 60 / bpm
  const totalBarsExpected = 12
  const totalSec = totalBarsExpected * 4 * secPerBeat // 24 seconds
  const buf = new Float32Array(sampleRate * totalSec)

  // Place alternating notes in every bar across all 12 bars
  for (let bar = 0; bar < totalBarsExpected; bar++) {
    const freq = bar % 2 === 0 ? 220.0 : 293.66
    const start = Math.floor(bar * 4 * secPerBeat * sampleRate)
    const len = Math.floor(1.5 * secPerBeat * sampleRate)
    for (let i = 0; i < len && start + i < buf.length; i++) {
      buf[start + i] = 0.4 * Math.sin((2 * Math.PI * freq * i) / sampleRate)
    }
  }

  const fullResult = transcribeAudioToExercise(buf, sampleRate, {
    title: 'Full Track',
    forcedBpm: 120,
  })
  assert.ok(
    fullResult.exercise.totalBars >= 11 && fullResult.exercise.totalBars <= 13,
    `Expected ~12 bars, got ${fullResult.exercise.totalBars}`,
  )
  assert.equal(fullResult.backing.chords.length, fullResult.exercise.totalBars)
  assert.equal(fullResult.backing.bassRoots.length, fullResult.exercise.totalBars)
  const maxChartedBar = Math.max(...fullResult.exercise.notes.map((n) => n.bar))
  assert.ok(
    maxChartedBar >= 10,
    `Expected charted notes past bar 10 across full song, got max bar ${maxChartedBar}`,
  )
})

test('Phase 5 Academy: all 5 tracks and 10 lessons conform to spec §5 and track mastery', () => {
  assert.equal(ACADEMY_TRACKS.length, 5)
  assert.equal(ACADEMY_LESSONS.length, 10)
  const trackIds = new Set(ACADEMY_TRACKS.map((t) => t.id))

  for (const lesson of ACADEMY_LESSONS) {
    assert.ok(trackIds.has(lesson.trackId), `Unknown track ${lesson.trackId}`)
    assert.equal(lesson.backing.chords.length, lesson.exercise.totalBars)
    assert.equal(lesson.backing.bassRoots.length, lesson.exercise.totalBars)
    assert.ok(lesson.exercise.notes.length >= 6)
    for (const n of lesson.exercise.notes) {
      assert.equal(n.midi, STRINGS[stringIdx(n.string)].baseMidi + n.fret)
    }
  }

  let progress = saveLessonResult({}, 'acad-1-1', 600, 60)
  assert.equal(progress['acad-1-1'].completed, false)
  assert.equal(progress['acad-1-1'].bestScore, 600)

  progress = saveLessonResult(progress, 'acad-1-1', 1200, 88)
  assert.equal(progress['acad-1-1'].completed, true)
  assert.equal(progress['acad-1-1'].bestScore, 1200)
  assert.equal(progress['acad-1-1'].bestAccuracy, 88)
  assert.equal(progress['acad-1-1'].attempts, 2)
})

test('Onboarding: 8-step tour, Mission 001 open strings, and contextual hint dismissal', () => {
  assert.equal(TOUR_STEPS.length, 8)
  assert.deepEqual(
    TOUR_STEPS.map((s) => s.targetId),
    [
      'playing-arena',
      'neck-radar',
      'previz-map',
      'academy-index',
      'ghost-console',
      'audio-tuner',
      'stem-isolator',
      'performance-controls',
    ],
  )

  assert.equal(MISSION_001_STRINGS.length, 6)
  assert.deepEqual(
    MISSION_001_STRINGS.map((s) => s.midi),
    [40, 45, 50, 55, 59, 64],
  )

  const mission = createMission001Session()
  assert.equal(mission.exercise.notes.length, 6)
  for (const n of mission.exercise.notes) {
    assert.equal(n.fret, 0)
    assert.equal(n.articulation, 'open')
    assert.equal(n.midi, STRINGS[stringIdx(n.string)].baseMidi)
  }

  assert.ok(CONTEXTUAL_HINTS.neck_radar)
  assert.ok(CONTEXTUAL_HINTS.tuner)
  assert.ok(CONTEXTUAL_HINTS.star_power)
  assert.ok(CONTEXTUAL_HINTS.academy_lesson)

  const after1 = dismissContextualHint(DEFAULT_ONBOARDING_STATE, 'neck_radar')
  assert.deepEqual(after1.dismissedHints, ['neck_radar'])
  const after2 = dismissContextualHint(after1, 'neck_radar')
  assert.deepEqual(after2.dismissedHints, ['neck_radar'])
})
