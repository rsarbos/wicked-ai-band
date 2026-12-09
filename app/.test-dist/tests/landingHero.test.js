"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = __importDefault(require("node:test"));
const heroLogic_1 = require("../src/components/landing/heroLogic");
(0, node_test_1.default)('Hero: headline tokens spell exact copy with ember gradient on AI band director', () => {
    const sentence = heroLogic_1.HERO_HEADLINE_WORDS.map((t) => `${t.word}${t.trailing ?? ''}`).join(' ');
    strict_1.default.equal(sentence, 'Stop practicing to a click. Play with an AI band director.');
    const highlighted = heroLogic_1.HERO_HEADLINE_WORDS.filter((t) => t.emberGradient).map((t) => t.word);
    strict_1.default.deepEqual(highlighted, ['AI', 'band', 'director']);
});
(0, node_test_1.default)('Hero: stats interpolation eases cleanly from 0 to target mono labels', () => {
    const start = (0, heroLogic_1.interpolateHeroStats)(0);
    strict_1.default.equal(start.freqRangeLabel, '0–0 Hz');
    strict_1.default.equal(start.latencyLabel, '0–0 ms');
    strict_1.default.equal(start.installLabel, '$0 install');
    const mid = (0, heroLogic_1.interpolateHeroStats)(0.5);
    strict_1.default.notEqual(mid.freqRangeLabel, '70–950 Hz');
    strict_1.default.notEqual(mid.latencyLabel, '0–80 ms');
    const end = (0, heroLogic_1.interpolateHeroStats)(1.5);
    strict_1.default.equal(end.freqRangeLabel, '70–950 Hz');
    strict_1.default.equal(end.latencyLabel, '0–80 ms');
    strict_1.default.equal(end.installLabel, '$0 install');
});
(0, node_test_1.default)('Hero: social proof line is gated cleanly by positive numeric count', () => {
    strict_1.default.equal(heroLogic_1.HERO_SOCIAL_PROOF_COUNT, null);
    strict_1.default.equal((0, heroLogic_1.formatSocialProof)(heroLogic_1.HERO_SOCIAL_PROOF_COUNT), null);
    strict_1.default.equal((0, heroLogic_1.formatSocialProof)(0), null);
    strict_1.default.equal((0, heroLogic_1.formatSocialProof)(-5), null);
    strict_1.default.equal((0, heroLogic_1.formatSocialProof)(1240), '1,240 guitarists jamming right now');
});
(0, node_test_1.default)('Hero: cursor tilt clamps strictly within +/- 2 degrees', () => {
    strict_1.default.deepEqual((0, heroLogic_1.computeCursorTilt)(0, 0), { rotateX: 0, rotateY: 0 });
    strict_1.default.deepEqual((0, heroLogic_1.computeCursorTilt)(5, -5), { rotateX: 2, rotateY: 2 });
    strict_1.default.deepEqual((0, heroLogic_1.computeCursorTilt)(-3, 4), { rotateX: -2, rotateY: -2 });
});
