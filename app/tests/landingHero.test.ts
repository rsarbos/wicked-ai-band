import assert from 'node:assert/strict'
import test from 'node:test'
import {
  HERO_HEADLINE_WORDS,
  HERO_SOCIAL_PROOF_COUNT,
  computeCursorTilt,
  formatSocialProof,
  interpolateHeroStats,
} from '../src/components/landing/heroLogic'

test('Hero: headline tokens spell exact copy with ember gradient on AI band director', () => {
  const sentence = HERO_HEADLINE_WORDS.map((t) => `${t.word}${t.trailing ?? ''}`).join(' ')
  assert.equal(sentence, 'Stop practicing to a click. Play with an AI band director.')
  const highlighted = HERO_HEADLINE_WORDS.filter((t) => t.emberGradient).map((t) => t.word)
  assert.deepEqual(highlighted, ['AI', 'band', 'director'])
})

test('Hero: stats interpolation eases cleanly from 0 to target mono labels', () => {
  const start = interpolateHeroStats(0)
  assert.equal(start.freqRangeLabel, '0–0 Hz')
  assert.equal(start.latencyLabel, '0–0 ms')
  assert.equal(start.installLabel, '$0 install')

  const mid = interpolateHeroStats(0.5)
  assert.notEqual(mid.freqRangeLabel, '70–950 Hz')
  assert.notEqual(mid.latencyLabel, '0–80 ms')

  const end = interpolateHeroStats(1.5)
  assert.equal(end.freqRangeLabel, '70–950 Hz')
  assert.equal(end.latencyLabel, '0–80 ms')
  assert.equal(end.installLabel, '$0 install')
})

test('Hero: social proof line is gated cleanly by positive numeric count', () => {
  assert.equal(HERO_SOCIAL_PROOF_COUNT, null)
  assert.equal(formatSocialProof(HERO_SOCIAL_PROOF_COUNT), null)
  assert.equal(formatSocialProof(0), null)
  assert.equal(formatSocialProof(-5), null)
  assert.equal(formatSocialProof(1240), '1,240 guitarists jamming right now')
})

test('Hero: cursor tilt clamps strictly within +/- 2 degrees', () => {
  assert.deepEqual(computeCursorTilt(0, 0), { rotateX: 0, rotateY: 0 })
  assert.deepEqual(computeCursorTilt(5, -5), { rotateX: 2, rotateY: 2 })
  assert.deepEqual(computeCursorTilt(-3, 4), { rotateX: -2, rotateY: -2 })
})
