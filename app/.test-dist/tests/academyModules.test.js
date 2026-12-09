"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = __importDefault(require("node:test"));
const extendedModules_1 = require("../src/academy/extendedModules");
const music_1 = require("../src/types/music");
(0, node_test_1.default)('Academy Extended Modules: 6 pillars and 24 researched modules cover core guitar topics', () => {
    strict_1.default.equal(extendedModules_1.ACADEMY_PILLARS.length, 6);
    strict_1.default.equal(extendedModules_1.EXTENDED_ACADEMY_MODULES.length, 24);
    const expectedPillars = ['pentatonics', 'triads', 'scales', 'caged', 'modes', 'technique'];
    strict_1.default.deepEqual(extendedModules_1.ACADEMY_PILLARS.map((p) => p.id), expectedPillars);
    for (const pillar of expectedPillars) {
        const mods = (0, extendedModules_1.getExtendedModulesByPillar)(pillar);
        strict_1.default.equal(mods.length, 4, `Expected 4 modules under ${pillar}`);
    }
});
(0, node_test_1.default)('Academy Extended Modules: every module compiles into a spec-compliant playable lesson', () => {
    for (const mod of extendedModules_1.EXTENDED_ACADEMY_MODULES) {
        const lesson = (0, extendedModules_1.buildExtendedModuleLesson)(mod);
        strict_1.default.equal(lesson.id, mod.id);
        strict_1.default.equal(lesson.exercise.totalBars, 4);
        strict_1.default.equal(lesson.backing.chords.length, 4);
        strict_1.default.equal(lesson.backing.bassRoots.length, 4);
        strict_1.default.ok(lesson.exercise.notes.length >= 6, `${mod.id} should contain playable notes`);
        for (const note of lesson.exercise.notes) {
            strict_1.default.ok(note.string >= 1 && note.string <= 6);
            strict_1.default.equal(note.midi, music_1.STRINGS[(0, music_1.stringIdx)(note.string)].baseMidi + note.fret);
        }
    }
});
