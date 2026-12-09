"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HERO_HEADLINE_WORDS = exports.HERO_SOCIAL_PROOF_COUNT = void 0;
exports.interpolateHeroStats = interpolateHeroStats;
exports.formatSocialProof = formatSocialProof;
exports.computeCursorTilt = computeCursorTilt;
/**
 * Supply a real positive guitarist count when live telemetry/analytics are wired.
 * When null (or <= 0), the hero social proof line renders nothing.
 */
exports.HERO_SOCIAL_PROOF_COUNT = null;
exports.HERO_HEADLINE_WORDS = [
    { word: 'Stop', emberGradient: false },
    { word: 'practicing', emberGradient: false },
    { word: 'to', emberGradient: false },
    { word: 'a', emberGradient: false },
    { word: 'click.', emberGradient: false },
    { word: 'Play', emberGradient: false },
    { word: 'with', emberGradient: false },
    { word: 'an', emberGradient: false },
    { word: 'AI', emberGradient: true },
    { word: 'band', emberGradient: true },
    { word: 'director', trailing: '.', emberGradient: true },
];
function interpolateHeroStats(progress) {
    const clamped = Math.max(0, Math.min(1, progress));
    const eased = 1 - Math.pow(1 - clamped, 3);
    const lowHz = Math.round(70 * eased);
    const highHz = Math.round(950 * eased);
    const latencyMs = Math.round(80 * eased);
    return {
        freqRangeLabel: `${lowHz}–${highHz} Hz`,
        latencyLabel: `0–${latencyMs} ms`,
        installLabel: '$0 install',
    };
}
function formatSocialProof(count) {
    if (count === null || !Number.isFinite(count) || count <= 0) {
        return null;
    }
    return `${Math.floor(count).toLocaleString('en-US')} guitarists jamming right now`;
}
function computeCursorTilt(normX, normY, maxDeg = 2) {
    const cx = Math.max(-1, Math.min(1, Number.isFinite(normX) ? normX : 0));
    const cy = Math.max(-1, Math.min(1, Number.isFinite(normY) ? normY : 0));
    return {
        rotateX: Number((-cy * maxDeg).toFixed(3)),
        rotateY: Number((cx * maxDeg).toFixed(3)),
    };
}
