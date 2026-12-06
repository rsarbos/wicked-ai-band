"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.analyzePitchFrame = analyzePitchFrame;
// YIN pitch detector (70–950 Hz) with cumulative-mean normalization, parabolic interpolation,
// clarity gate, dB readout, and nearest standard guitar string detection (spec §4.3).
// Pure, framework-free: feed it a time-domain frame and get structured results.
const music_1 = require("../types/music");
function parabolicInterpolate(values, tau, maxTau) {
    if (tau <= 1 || tau >= maxTau)
        return tau;
    const s0 = values[tau - 1];
    const s1 = values[tau];
    const s2 = values[tau + 1];
    const denom = 2 * (2 * s1 - s2 - s0);
    if (Math.abs(denom) < 1e-9)
        return tau;
    const shift = (s2 - s0) / denom;
    if (Math.abs(shift) > 1)
        return tau;
    return tau + shift;
}
function analyzePitchFrame(timeDomainBuf, sampleRate, opts) {
    const minFreq = opts.minFreq ?? 70;
    const maxFreq = opts.maxFreq ?? 950;
    const n = timeDomainBuf.length;
    let sumSq = 0;
    for (let i = 0; i < n; i++) {
        sumSq += timeDomainBuf[i] * timeDomainBuf[i];
    }
    const rms = n > 0 ? Math.sqrt(sumSq / n) : 0;
    const rmsPct = Math.min(100, rms * 220);
    const db = rms > 1e-6 ? Math.max(-96, Math.round(20 * Math.log10(rms) * 10) / 10) : -96;
    let valid = false;
    let freq = 0;
    let midi = 0;
    let noteName = '';
    let cents = 0;
    let clarity = 0;
    let nearestString = null;
    if (rmsPct >= opts.noiseGatePct && n >= 64) {
        const halfN = Math.floor(n / 2);
        const minLag = Math.max(2, Math.floor(sampleRate / maxFreq));
        const maxLag = Math.min(halfN - 1, Math.floor(sampleRate / minFreq));
        if (maxLag > minLag) {
            const yinBuf = new Float32Array(maxLag + 1);
            yinBuf[0] = 1;
            let runningSum = 0;
            const yinThreshold = Math.max(0.02, 1 - opts.clarityThreshold);
            const highFreqMinTau = Math.max(2, Math.floor(sampleRate / 4000));
            let highFreqTroughTau = -1;
            let highFreqTroughVal = Infinity;
            let selectedTau = -1;
            let bestTau = -1;
            let bestCmndf = Infinity;
            // Compute difference function + CMNDF with early exit when a clear first trough is found
            for (let tau = 1; tau <= maxLag; tau++) {
                let diff = 0;
                for (let i = 0; i < halfN; i += 2) {
                    const delta = timeDomainBuf[i] - timeDomainBuf[i + tau];
                    diff += delta * delta;
                }
                runningSum += diff;
                const cmndf = runningSum > 1e-12 ? (diff * tau) / runningSum : 1;
                yinBuf[tau] = cmndf;
                if (tau >= highFreqMinTau && tau < minLag) {
                    if (cmndf < yinThreshold && cmndf < highFreqTroughVal) {
                        highFreqTroughVal = cmndf;
                        highFreqTroughTau = tau;
                    }
                }
                if (tau >= minLag) {
                    if (cmndf < bestCmndf) {
                        bestCmndf = cmndf;
                        bestTau = tau;
                    }
                    // Early-exit once we cross below yinThreshold and pass the local minimum
                    if (selectedTau === -1 && cmndf < yinThreshold) {
                        selectedTau = tau;
                    }
                    else if (selectedTau !== -1) {
                        if (cmndf < yinBuf[selectedTau]) {
                            selectedTau = tau;
                        }
                        else {
                            // Local minimum found at selectedTau; stop scanning further lags
                            break;
                        }
                    }
                }
            }
            const finalTau = selectedTau !== -1 ? selectedTau : bestTau;
            if (finalTau > 0) {
                const finalCmndf = yinBuf[finalTau];
                clarity = Math.max(0, Math.min(1, 1 - finalCmndf));
                // Reject sub-harmonic octave locks onto out-of-band (> maxFreq) noise (e.g. 1116 Hz C#6 whine)
                const isHighFreqAlias = highFreqTroughTau > 0 &&
                    highFreqTroughVal <= finalCmndf + 0.05 &&
                    Math.abs(finalTau / highFreqTroughTau - Math.round(finalTau / highFreqTroughTau)) < 0.08;
                if (clarity >= opts.clarityThreshold && !isHighFreqAlias) {
                    const betterTau = parabolicInterpolate(yinBuf, finalTau, maxLag);
                    freq = sampleRate / betterTau;
                    if (freq >= minFreq && freq <= maxFreq) {
                        const info = (0, music_1.freqToMidiData)(freq);
                        midi = info.midi;
                        noteName = info.name;
                        cents = info.cents;
                        nearestString = (0, music_1.nearestStringBadge)(freq);
                        valid = true;
                    }
                }
            }
        }
    }
    return { rms, rmsPct, db, clarity, valid, freq, midi, noteName, cents, nearestString };
}
