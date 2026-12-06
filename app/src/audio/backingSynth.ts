// Procedural Web Audio backing track: drums, bass, chord stabs, and guide lead.
import type { BackingData, GrooveStyle, StemMixer } from '../types/music'
import { midiToFreq } from '../types/music'

export function triggerSynthStep(
  ctx: AudioContext,
  stepEighth: number,
  backing: BackingData,
  stems: StemMixer,
  style: GrooveStyle = 'rock_drive',
): void {
  const now = ctx.currentTime
  const totalBars = Math.max(1, backing.chords.length)
  const barIdx = Math.floor(stepEighth / 8) % totalBars
  const sub = stepEighth % 8

  // Drums
  if (!stems.drums.muted && stems.drums.vol > 0) {
    const vol = stems.drums.vol * 0.28
    const kickSubs =
      style === 'funk_pocket'
        ? sub === 0 || sub === 3 || sub === 5
        : style === 'ambient_drone'
          ? sub === 0
          : sub === 0 || sub === 4 || sub === 5

    if (kickSubs) {
      const osc = ctx.createOscillator()
      const g = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(115, now)
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.12)
      g.gain.setValueAtTime(vol, now)
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14)
      osc.connect(g)
      g.connect(ctx.destination)
      osc.start(now)
      osc.stop(now + 0.15)
    }

    const snareSubs = style === 'ambient_drone' ? sub === 4 : sub === 2 || sub === 6
    if (snareSubs) {
      const bufferSize = Math.floor(ctx.sampleRate * 0.09)
      const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
      const data = noiseBuf.getChannelData(0)
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1
      const noise = ctx.createBufferSource()
      noise.buffer = noiseBuf
      const g = ctx.createGain()
      g.gain.setValueAtTime(vol * (style === 'ambient_drone' ? 0.35 : 0.65), now)
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09)
      noise.connect(g)
      g.connect(ctx.destination)
      noise.start(now)
    }

    // Subtle hi-hat tick for pocket styles
    if ((style === 'funk_pocket' || style === 'blues_shuffle' || style === 'bass_groove') && sub % 2 === 1) {
      const bufferSize = Math.floor(ctx.sampleRate * 0.03)
      const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
      const data = noiseBuf.getChannelData(0)
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1
      const noise = ctx.createBufferSource()
      noise.buffer = noiseBuf
      const hp = ctx.createBiquadFilter()
      hp.type = 'highpass'
      hp.frequency.value = 6000
      const g = ctx.createGain()
      g.gain.setValueAtTime(vol * 0.22, now)
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.03)
      noise.connect(hp)
      hp.connect(g)
      g.connect(ctx.destination)
      noise.start(now)
    }
  }

  // Bass
  const bassTrigger =
    style === 'bass_groove' || style === 'funk_pocket'
      ? sub === 0 || sub === 2 || sub === 3 || sub === 5 || sub === 6
      : sub === 0 || sub === 3 || sub === 4 || sub === 6

  if (!stems.bass.muted && stems.bass.vol > 0 && bassTrigger) {
    const root = backing.bassRoots[barIdx] ?? 45
    const midi = sub === 6 ? root + 7 : sub === 5 ? root + 12 : root
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(midiToFreq(midi - 12), now)
    g.gain.setValueAtTime(stems.bass.vol * 0.24, now)
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26)
    osc.connect(g)
    g.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.28)
  }

  // Chords
  const chordTrigger = style === 'ambient_drone' ? sub === 0 : sub === 0 || sub === 4
  if (!stems.chords.muted && stems.chords.vol > 0 && chordTrigger) {
    const chord = backing.chords[barIdx] ?? [45, 52, 57, 60]
    const dur = style === 'ambient_drone' ? 1.2 : 0.45
    for (const m of chord) {
      const osc = ctx.createOscillator()
      const g = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(midiToFreq(m), now)
      g.gain.setValueAtTime(stems.chords.vol * 0.045, now)
      g.gain.exponentialRampToValueAtTime(0.0008, now + dur)
      osc.connect(g)
      g.connect(ctx.destination)
      osc.start(now)
      osc.stop(now + dur + 0.03)
    }
  }
}

export function playGuideNote(
  ctx: AudioContext,
  midi: number,
  durSec: number,
  leadVol: number,
  leadMuted: boolean,
): void {
  if (leadMuted || leadVol <= 0) return
  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = 'sawtooth'
  osc.frequency.setValueAtTime(midiToFreq(midi), now)

  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(1400, now)

  g.gain.setValueAtTime(leadVol * 0.14, now)
  g.gain.exponentialRampToValueAtTime(0.001, now + durSec)

  osc.connect(filter)
  filter.connect(g)
  g.connect(ctx.destination)
  osc.start(now)
  osc.stop(now + durSec + 0.02)
}
