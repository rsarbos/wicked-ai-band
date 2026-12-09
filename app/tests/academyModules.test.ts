import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ACADEMY_PILLARS,
  EXTENDED_ACADEMY_MODULES,
  buildExtendedModuleLesson,
  getExtendedModulesByPillar,
} from '../src/academy/extendedModules'
import { STRINGS, stringIdx } from '../src/types/music'

test('Academy Extended Modules: 6 pillars and 24 researched modules cover core guitar topics', () => {
  assert.equal(ACADEMY_PILLARS.length, 6)
  assert.equal(EXTENDED_ACADEMY_MODULES.length, 24)

  const expectedPillars = ['pentatonics', 'triads', 'scales', 'caged', 'modes', 'technique'] as const
  assert.deepEqual(
    ACADEMY_PILLARS.map((p) => p.id),
    expectedPillars,
  )

  for (const pillar of expectedPillars) {
    const mods = getExtendedModulesByPillar(pillar)
    assert.equal(mods.length, 4, `Expected 4 modules under ${pillar}`)
  }
})

test('Academy Extended Modules: every module compiles into a spec-compliant playable lesson', () => {
  for (const mod of EXTENDED_ACADEMY_MODULES) {
    const lesson = buildExtendedModuleLesson(mod)
    assert.equal(lesson.id, mod.id)
    assert.equal(lesson.exercise.totalBars, 4)
    assert.equal(lesson.backing.chords.length, 4)
    assert.equal(lesson.backing.bassRoots.length, 4)
    assert.ok(lesson.exercise.notes.length >= 6, `${mod.id} should contain playable notes`)

    for (const note of lesson.exercise.notes) {
      assert.ok(note.string >= 1 && note.string <= 6)
      assert.equal(note.midi, STRINGS[stringIdx(note.string)].baseMidi + note.fret)
    }
  }
})
