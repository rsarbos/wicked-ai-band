"use strict";
// Pure DSP physical modeling synthesizers (no Web Audio / DOM dependencies):
// - Karplus-Strong plucked string waveguide with pick-position comb, pitch sag, body resonance, and damping
// - Electro-mechanical Rhodes tine + tonebar model
// - Multi-mode acoustic drum membrane, snare strainer, and bronze cymbal modal synthesis
Object.defineProperty(exports, "__esModule", { value: true });
exports.renderKarplusStrongString = renderKarplusStrongString;
exports.renderRhodesVoice = renderRhodesVoice;
exports.renderAcousticDrum = renderAcousticDrum;
function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
/**
 * Physical Karplus-Strong plucked/picked string model rendered at exact pitch.
 * Simulates plectrum/finger transient, pick-position comb notch, frequency-dependent string damping,
 * slight initial pluck tension pitch sag, and wooden body / 12" cab EQ resonance.
 */
function renderKarplusStrongString(freqHz, durationSec, sampleRate, kind, variant = 0) {
    const safeFreq = Math.max(32, Math.min(2000, freqHz));
    const len = Math.max(256, Math.floor(sampleRate * durationSec));
    const out = new Float32Array(len);
    const rand = mulberry32(Math.round(safeFreq * 100) + variant * 7919);
    // Acoustic phase-delay compensation for the 1-zero damping filter (lpWeight samples)
    const lpWeight = kind === 'bass_sub'
        ? 0.44
        : kind === 'bass_finger'
            ? 0.34
            : kind === 'bass_pick'
                ? 0.2
                : kind === 'bass_pop'
                    ? 0.12
                    : kind === 'guitar_clean'
                        ? 0.08
                        : kind === 'guitar_crunch'
                            ? 0.14
                            : 0.09;
    const periodSamples = Math.max(4, sampleRate / safeFreq - lpWeight);
    const bufSize = Math.ceil(periodSamples) + 4;
    const delayLine = new Float32Array(bufSize);
    const isBass = kind.startsWith('bass_');
    const pickPos = kind === 'bass_finger' || kind === 'bass_sub'
        ? 0.28
        : kind === 'bass_pop' || kind === 'guitar_crunch'
            ? 0.14
            : kind === 'guitar_clean'
                ? 0.16
                : 0.2;
    // 1. Exciter burst (noise filtered by finger warmth vs plectrum brightness + pick-position comb)
    const initialSamples = Math.ceil(periodSamples);
    const exciteLen = initialSamples;
    const noiseExcite = new Float32Array(exciteLen);
    let lpExcite = 0;
    const exciteBright = kind === 'bass_sub'
        ? 0.22
        : kind === 'bass_finger'
            ? 0.38
            : kind === 'bass_pick'
                ? 0.62
                : kind === 'bass_pop'
                    ? 0.72
                    : kind === 'guitar_clean'
                        ? 0.66
                        : kind === 'guitar_lead'
                            ? 0.68
                            : 0.62;
    for (let i = 0; i < exciteLen; i++) {
        const white = rand() * 2 - 1;
        lpExcite = lpExcite * (1 - exciteBright) + white * exciteBright;
        noiseExcite[i] = lpExcite;
    }
    const combExcite = new Float32Array(exciteLen);
    const combDelay = Math.max(1, Math.round(exciteLen * pickPos));
    for (let i = 0; i < exciteLen; i++) {
        const prev = i >= combDelay ? noiseExcite[i - combDelay] : 0;
        const combed = noiseExcite[i] - prev * (isBass ? 0.45 : 0.58);
        const fundSeed = Math.sin((2 * Math.PI * i) / periodSamples) * (isBass ? 0.48 : 0.38);
        combExcite[i] = combed * 0.76 + fundSeed;
    }
    const targetDecayCoeff = isBass ? 0.9968 : 0.9964;
    const pitchComp = Math.pow(targetDecayCoeff, Math.max(0.4, Math.min(2.2, 180 / safeFreq)));
    const feedback = Math.min(0.9988, Math.max(0.986, pitchComp));
    // Simple body resonator state (wood body / guitar cab EQ resonance)
    const bodyFreq = isBass ? 115 : 195;
    const cabFreq = kind === 'bass_sub'
        ? 520
        : kind === 'bass_finger'
            ? 920
            : kind === 'bass_pick'
                ? 1500
                : kind === 'bass_pop'
                    ? 2200
                    : kind === 'guitar_crunch'
                        ? 2400
                        : kind === 'guitar_lead'
                            ? 3100
                            : 3400;
    const wBody = (2 * Math.PI * bodyFreq) / sampleRate;
    const wCab = (2 * Math.PI * cabFreq) / sampleRate;
    let bodyY1 = 0;
    let bodyY2 = 0;
    let cabLp = 0;
    let dcX1 = 0;
    let dcY1 = 0;
    let writeIdx = 0;
    let prevSample = 0;
    const fadeOutStart = Math.floor(len * 0.86);
    for (let n = 0; n < len; n++) {
        let sample;
        if (n < initialSamples) {
            sample = combExcite[n] ?? 0;
        }
        else {
            let readPos = writeIdx - periodSamples;
            while (readPos < 0)
                readPos += bufSize;
            const r0 = Math.floor(readPos) % bufSize;
            const r1 = (r0 + 1) % bufSize;
            const frac = readPos - Math.floor(readPos);
            sample = delayLine[r0] * (1 - frac) + delayLine[r1] * frac;
        }
        // Exact 1-zero frequency-dependent damping loop
        const filtered = sample * (1 - lpWeight) + prevSample * lpWeight;
        prevSample = sample;
        delayLine[writeIdx] = (n < initialSamples ? sample : filtered) * feedback;
        writeIdx = (writeIdx + 1) % bufSize;
        // Subtle body resonance & DC blocker
        const dcFree = sample - dcX1 + 0.995 * dcY1;
        dcX1 = sample;
        dcY1 = dcFree;
        bodyY1 += wBody * (dcFree - bodyY1);
        bodyY2 += wBody * 1.4 * (bodyY1 - bodyY2);
        const bodyBump = (bodyY1 - bodyY2) * (isBass ? 0.55 : 0.25);
        // Smooth speaker/amp coloring
        const cabAlpha = Math.min(0.85, wCab / (1 + wCab));
        cabLp += cabAlpha * (dcFree + bodyBump - cabLp);
        let tone = cabLp;
        if (kind === 'guitar_crunch') {
            tone = Math.tanh(tone * 2.5) * 0.72;
        }
        else if (kind === 'guitar_lead') {
            tone = Math.tanh(tone * 1.85) * 0.78;
        }
        else if (kind === 'bass_pick' || kind === 'bass_pop') {
            tone = Math.tanh(tone * 1.45) * 0.88;
        }
        // Gentle attack de-click + tail fade
        const envIn = n < 48 ? n / 48 : 1;
        const envOut = n > fadeOutStart ? 1 - (n - fadeOutStart) / Math.max(1, len - fadeOutStart) : 1;
        out[n] = tone * envIn * envOut;
    }
    // Normalize peak cleanly so all notes have consistent studio headroom
    let peak = 0;
    for (let i = 0; i < len; i++) {
        const a = Math.abs(out[i]);
        if (a > peak)
            peak = a;
    }
    const scale = peak > 0.001 ? 0.85 / peak : 1;
    for (let i = 0; i < len; i++) {
        out[i] *= scale;
    }
    return out;
}
/**
 * Electro-mechanical Fender Rhodes model:
 * Warm asymmetrical tonebar fundamental + fast decaying inharmonic steel tine partials + bell bark.
 */
function renderRhodesVoice(freqHz, durationSec, sampleRate, velocity = 0.78) {
    const len = Math.max(256, Math.floor(sampleRate * durationSec));
    const out = new Float32Array(len);
    const attackSamples = Math.max(1, Math.floor(sampleRate * 0.006));
    const fadeStart = Math.floor(len * 0.82);
    for (let i = 0; i < len; i++) {
        const t = i / sampleRate;
        const fund = Math.sin(2 * Math.PI * freqHz * t) * Math.exp(-t * 2.1);
        const second = Math.sin(2 * Math.PI * freqHz * 2 * t) * 0.28 * Math.exp(-t * 3.8);
        // Characteristic Rhodes steel tine strike partials (~6.97x and ~3.01x)
        const tine = (Math.sin(2 * Math.PI * freqHz * 6.97 * t) * 0.24 +
            Math.sin(2 * Math.PI * freqHz * 3.01 * t) * 0.16) *
            Math.exp(-t * 24);
        // Subtle bark on harder hits
        const raw = fund + second * (0.7 + velocity * 0.5) + tine * (0.6 + velocity * 0.6);
        const driven = Math.tanh(raw * (1.1 + velocity * 0.9)) * 0.78;
        const envIn = i < attackSamples ? i / attackSamples : 1;
        const envOut = i > fadeStart ? 1 - (i - fadeStart) / Math.max(1, len - fadeStart) : 1;
        out[i] = driven * envIn * envOut;
    }
    return out;
}
/**
 * Sample-accurate acoustic drum kit synthesis cached once per AudioContext.
 * Generates multi-mode drum membranes, snare wire strainer rattle, wooden stick attacks,
 * and 12-partial inharmonic bronze cymbal resonance.
 */
function renderAcousticDrum(kind, sampleRate, variant = 0) {
    const rand = mulberry32(kind.length * 1009 + variant * 6997);
    const durMap = {
        kick: 0.34,
        kick_sub: 0.4,
        snare: 0.28,
        snare_ghost: 0.14,
        rim: 0.11,
        hat_closed: 0.085,
        hat_open: 0.42,
        ride: 0.68,
        ride_bell: 0.72,
        crash: 1.55,
        tom_hi: 0.38,
        tom_lo: 0.48,
    };
    const len = Math.max(256, Math.floor(sampleRate * durMap[kind]));
    const out = new Float32Array(len);
    const pitchVar = 1 + ((variant % 3) - 1) * 0.018;
    if (kind === 'kick' || kind === 'kick_sub') {
        const isSub = kind === 'kick_sub';
        let phase = 0;
        let clickLp = 0;
        for (let i = 0; i < len; i++) {
            const t = i / sampleRate;
            const f = (isSub ? 43 : 47) +
                (isSub ? 88 : 118) * Math.exp(-t / (isSub ? 0.028 : 0.022)) * pitchVar;
            phase += (2 * Math.PI * f) / sampleRate;
            const body = Math.sin(phase) * Math.exp(-t / (isSub ? 0.13 : 0.095));
            // Warm chest punch around 82Hz
            const chest = Math.sin(2 * Math.PI * 82 * t) * 0.22 * Math.exp(-t / 0.055);
            // Felt beater thump
            const noise = rand() * 2 - 1;
            clickLp = clickLp * 0.65 + noise * 0.35;
            const beater = clickLp * (isSub ? 0.24 : 0.42) * Math.exp(-t / 0.008);
            const envIn = i < 48 ? i / 48 : 1;
            out[i] = Math.tanh((body + chest + beater) * 1.45) * 0.88 * envIn;
        }
        return out;
    }
    if (kind === 'tom_hi' || kind === 'tom_lo') {
        const base = kind === 'tom_hi' ? 112 * pitchVar : 74 * pitchVar;
        const top = kind === 'tom_hi' ? 68 : 48;
        let phase = 0;
        for (let i = 0; i < len; i++) {
            const t = i / sampleRate;
            const f = base + top * Math.exp(-t / 0.032);
            phase += (2 * Math.PI * f) / sampleRate;
            const shell = Math.sin(phase) * 0.8 + Math.sin(phase * 1.52) * 0.18;
            const stick = (rand() * 2 - 1) * 0.28 * Math.exp(-t / 0.007);
            const env = Math.exp(-t / (kind === 'tom_hi' ? 0.12 : 0.16));
            out[i] = Math.tanh((shell * env + stick) * 1.25) * 0.82;
        }
        return out;
    }
    if (kind === 'rim') {
        for (let i = 0; i < len; i++) {
            const t = i / sampleRate;
            const wood = (Math.sin(2 * Math.PI * 465 * pitchVar * t) * 0.55 +
                Math.sin(2 * Math.PI * 830 * pitchVar * t) * 0.32 +
                Math.sin(2 * Math.PI * 1580 * pitchVar * t) * 0.22) *
                Math.exp(-t / 0.018);
            const snap = (rand() * 2 - 1) * 0.3 * Math.exp(-t / 0.006);
            out[i] = Math.tanh((wood + snap) * 1.3) * 0.78;
        }
        return out;
    }
    if (kind === 'snare' || kind === 'snare_ghost') {
        const isGhost = kind === 'snare_ghost';
        let wireHpPrev = 0;
        let wireXPrev = 0;
        let wireLp = 0;
        for (let i = 0; i < len; i++) {
            const t = i / sampleRate;
            // Multi-mode drum batter head membrane (inharmonic ratios 1.0, 1.59, 2.14)
            const f0 = 186 * pitchVar;
            const membrane = (Math.sin(2 * Math.PI * f0 * t) * 0.58 +
                Math.sin(2 * Math.PI * f0 * 1.59 * t) * 0.28 +
                Math.sin(2 * Math.PI * f0 * 2.14 * t) * 0.14) *
                Math.exp(-t / (isGhost ? 0.032 : 0.055));
            // Snare wire strainer sizzle
            const n = rand() * 2 - 1;
            const hp = 0.82 * (wireHpPrev + n - wireXPrev);
            wireHpPrev = hp;
            wireXPrev = n;
            wireLp = wireLp * (isGhost ? 0.62 : 0.32) + hp * (isGhost ? 0.38 : 0.68);
            const strainer = wireLp * Math.exp(-t / (isGhost ? 0.042 : 0.088)) * (isGhost ? 0.45 : 0.82);
            // Stick attack crack
            const crack = n * (isGhost ? 0.14 : 0.36) * Math.exp(-t / 0.004);
            out[i] = Math.tanh((membrane * (isGhost ? 0.52 : 0.78) + strainer + crack) * 1.35) * 0.85;
        }
        return out;
    }
    // Bronze cymbals (hat_closed, hat_open, ride, ride_bell, crash)
    const bronzePartials = [
        1.0, 1.482, 1.934, 2.548, 3.127, 3.842, 4.618, 5.493, 6.412, 7.51, 8.83, 10.24,
    ];
    const baseHz = kind === 'crash'
        ? 295 * pitchVar
        : kind === 'ride' || kind === 'ride_bell'
            ? 385 * pitchVar
            : 515 * pitchVar;
    const decaySec = kind === 'crash'
        ? 0.48
        : kind === 'ride'
            ? 0.24
            : kind === 'ride_bell'
                ? 0.27
                : kind === 'hat_open'
                    ? 0.14
                    : 0.024;
    let hpPrev = 0;
    let xPrev = 0;
    for (let i = 0; i < len; i++) {
        const t = i / sampleRate;
        let metal = 0;
        for (let p = 0; p < bronzePartials.length; p++) {
            const f = baseHz * bronzePartials[p];
            if (f > sampleRate * 0.44)
                continue;
            const pDecay = Math.exp(-t / (decaySec * (1 - p * 0.045)));
            const bellWeight = kind === 'ride_bell' && (p === 2 || p === 4) ? 1.8 : 1.0;
            metal += Math.sin(2 * Math.PI * f * t + p * 0.7) * (0.14 * bellWeight) * pDecay;
        }
        // Bronze shimmer noise + wooden stick tip transient
        const n = rand() * 2 - 1;
        const airHp = 0.86 * (hpPrev + n - xPrev);
        hpPrev = airHp;
        xPrev = n;
        const airEnv = Math.exp(-t / (decaySec * 0.92));
        const stickTip = Math.sin(2 * Math.PI * (kind === 'ride_bell' ? 2850 : 4100) * t) *
            Math.exp(-t / 0.0025) *
            (kind === 'ride' || kind === 'ride_bell' ? 0.34 : 0.18);
        const shimmer = airHp * airEnv * (kind === 'hat_closed' ? 0.56 : 0.44);
        const envIn = i < 20 ? i / 20 : 1;
        out[i] = Math.tanh((metal + shimmer + stickTip) * 1.15) * 0.76 * envIn;
    }
    return out;
}
