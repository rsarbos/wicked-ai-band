// Studio Physical-Modeling Web Audio Band Engine:
// Uses cached Karplus-Strong physical strings (bass + clean/crunch/lead guitars),
// electro-mechanical Rhodes tine+tonebar voices, multi-mode acoustic drums & bronze cymbals
// with round-robin variants, open-hat pedal choke, stereo room reverb, and bus compression.
import type { BackingData, GrooveStyle, StemMixer } from '../types/music'
import { recordedBass, recordedDrum, recordedGuitar, guitarTone } from './recordings'
import { midiToFreq } from '../types/music'
import type { BassEvent, ChordCompEvent } from './bandPatterns'
import { buildBandStepEvents } from './bandPatterns'
import type { AcousticDrumKind, StringVoiceKind } from './physicalModels'
import {
  renderAcousticDrum,
  renderKarplusStrongString,
  renderRhodesVoice,
} from './physicalModels'

interface ActiveOpenHat {
  source: AudioBufferSourceNode
  gain: GainNode
}

interface StudioBus {
  ctx: AudioContext
  dryBus: GainNode
  reverbSend: GainNode
  amp: GainNode
  drumCache: Map<string, AudioBuffer>
  voiceCache: Map<string, AudioBuffer>
  activeOpenHat: ActiveOpenHat | null
}

const STUDIO_BUSES = new WeakMap<AudioContext, StudioBus>()
const MAX_VOICE_CACHE_SIZE = 380

function float32ToAudioBuffer(ctx: AudioContext, samples: Float32Array): AudioBuffer {
  const buf = ctx.createBuffer(1, samples.length, ctx.sampleRate)
  buf.copyToChannel(new Float32Array(samples), 0)
  return buf
}

function createRoomImpulse(ctx: AudioContext, durationSec = 0.85): AudioBuffer {
  const rate = ctx.sampleRate
  const len = Math.max(1, Math.floor(rate * durationSec))
  const ir = ctx.createBuffer(2, len, rate)
  let seed = 0x517cc1b7
  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch)
    let lp = 0
    for (let i = 0; i < len; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0
      const white = (seed / 0xffffffff) * 2 - 1
      const t = i / len
      const env = Math.pow(1 - t, 2.7)
      lp = lp * 0.56 + white * 0.44
      const earlyTap = i < rate * 0.032 && i % 149 === 0 ? 1.55 : 1.0
      data[i] = lp * env * 0.42 * earlyTap
    }
  }
  return ir
}

function getStudioBus(ctx: AudioContext): StudioBus {
  const existing = STUDIO_BUSES.get(ctx)
  if (existing) return existing

  const dryBus = ctx.createGain()
  dryBus.gain.value = 0.94

  const reverbSend = ctx.createGain()
  reverbSend.gain.value = 1.0

  const masterGain = ctx.createGain()
  masterGain.gain.value = 0.77

  let busInputForRoom: AudioNode = dryBus
  if (typeof ctx.createDynamicsCompressor === 'function') {
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -14
    comp.knee.value = 10
    comp.ratio.value = 3.2
    comp.attack.value = 0.006
    comp.release.value = 0.14
    dryBus.connect(comp)
    comp.connect(masterGain)
    masterGain.connect(ctx.destination)
    busInputForRoom = comp
  } else {
    dryBus.connect(masterGain)
    masterGain.connect(ctx.destination)
  }

  if (typeof ctx.createConvolver === 'function') {
    const convolver = ctx.createConvolver()
    convolver.buffer = createRoomImpulse(ctx, 0.85)
    const roomDamp = ctx.createBiquadFilter()
    roomDamp.type = 'lowpass'
    roomDamp.frequency.value = 4600
    const roomReturn = ctx.createGain()
    roomReturn.gain.value = 0.25

    reverbSend.connect(convolver)
    convolver.connect(roomDamp)
    roomDamp.connect(roomReturn)
    roomReturn.connect(busInputForRoom)
  } else {
    const fallbackRoom = ctx.createGain()
    fallbackRoom.gain.value = 0.12
    reverbSend.connect(fallbackRoom)
    fallbackRoom.connect(dryBus)
  }

  // A parallel stereo guitar amp. Saturate the summed strings (not individual
  // oscillators), then roll off speaker fizz and keep the low end for bass.
  const amp = ctx.createGain()
  const cut = ctx.createBiquadFilter()
  cut.type = 'highpass'
  cut.frequency.value = 115
  const drive = ctx.createWaveShaper()
  drive.curve = Float32Array.from({length: 4097}, (_, i) => Math.tanh((i / 2048 - 1) * 9))
  drive.oversample = '2x'
  const speaker = ctx.createBiquadFilter()
  speaker.type = 'lowpass'
  speaker.frequency.value = 3450
  const cabinet = ctx.createGain()
  cabinet.gain.value = .19
  amp.connect(cut).connect(drive).connect(speaker).connect(cabinet)
  connectRouted({ctx, dryBus, reverbSend}, cabinet, 0, .18)

  const bus: StudioBus = {
    ctx,
    amp,
    dryBus,
    reverbSend,
    drumCache: new Map<string, AudioBuffer>(),
    voiceCache: new Map<string, AudioBuffer>(),
    activeOpenHat: null,
  }
  STUDIO_BUSES.set(ctx, bus)
  return bus
}

function getDrumBuffer(
  bus: StudioBus,
  kind: AcousticDrumKind,
  variant: number,
): AudioBuffer {
  const v = ((variant % 3) + 3) % 3
  const key = `${kind}:${v}`
  const hit = bus.drumCache.get(key)
  if (hit) return hit
  const samples = renderAcousticDrum(kind, bus.ctx.sampleRate, v)
  const buf = float32ToAudioBuffer(bus.ctx, samples)
  bus.drumCache.set(key, buf)
  return buf
}

function getStringBuffer(
  bus: StudioBus,
  kind: StringVoiceKind,
  midi: number,
  durationSec: number,
  variant: number,
): AudioBuffer {
  const v = kind === 'guitar_lead' ? variant % 2 : 0
  // Quantize cached duration buckets so repeated notes share buffers cleanly
  const durBucket = durationSec >= 1.2 ? 1.8 : durationSec >= 0.6 ? 0.95 : 0.52
  const key = `${kind}:${midi}:${durBucket}:${v}`
  const hit = bus.voiceCache.get(key)
  if (hit) return hit

  if (bus.voiceCache.size >= MAX_VOICE_CACHE_SIZE) {
    bus.voiceCache.clear()
  }
  const samples = renderKarplusStrongString(
    midiToFreq(midi),
    durBucket,
    bus.ctx.sampleRate,
    kind,
    v,
  )
  const buf = float32ToAudioBuffer(bus.ctx, samples)
  bus.voiceCache.set(key, buf)
  return buf
}

function getRhodesBuffer(
  bus: StudioBus,
  midi: number,
  durationSec: number,
  velocity: number,
): AudioBuffer {
  const durBucket = durationSec >= 1.0 ? 1.5 : 0.75
  const velBucket = velocity >= 0.72 ? 'hi' : 'lo'
  const key = `rhodes:${midi}:${durBucket}:${velBucket}`
  const hit = bus.voiceCache.get(key)
  if (hit) return hit

  if (bus.voiceCache.size >= MAX_VOICE_CACHE_SIZE) {
    bus.voiceCache.clear()
  }
  const samples = renderRhodesVoice(midiToFreq(midi), durBucket, bus.ctx.sampleRate, velocity)
  const buf = float32ToAudioBuffer(bus.ctx, samples)
  bus.voiceCache.set(key, buf)
  return buf
}

function connectRouted(
  bus: Pick<StudioBus, 'ctx' | 'dryBus' | 'reverbSend'>,
  node: AudioNode,
  pan: number,
  reverbAmount: number,
): void {
  const ctx = bus.ctx
  if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner()
    panner.pan.value = Math.max(-1, Math.min(1, pan))
    node.connect(panner)
    panner.connect(bus.dryBus)
    if (reverbAmount > 0) {
      const send = ctx.createGain()
      send.gain.value = reverbAmount
      panner.connect(send)
      send.connect(bus.reverbSend)
    }
    return
  }

  node.connect(bus.dryBus)
  if (reverbAmount > 0) {
    const send = ctx.createGain()
    send.gain.value = reverbAmount
    node.connect(send)
    send.connect(bus.reverbSend)
  }
}

function playDrumBuffer(
  bus: StudioBus,
  kind: AcousticDrumKind,
  when: number,
  gainLevel: number,
  pan: number,
  reverbAmt: number,
  variant: number,
  velocity = 1,
): void {
  if (gainLevel <= 0.0008) return
  const ctx = bus.ctx

  // Pedal choke: closed hat smoothly chokes any ringing open hat
  if (kind === 'hat_closed' && bus.activeOpenHat) {
    try {
      bus.activeOpenHat.gain.gain.cancelScheduledValues(when)
      bus.activeOpenHat.gain.gain.setValueAtTime(bus.activeOpenHat.gain.gain.value, when)
      bus.activeOpenHat.gain.gain.exponentialRampToValueAtTime(0.0005, when + 0.025)
      bus.activeOpenHat.source.stop(when + 0.03)
    } catch {
      // ignore already stopped open hat
    }
    bus.activeOpenHat = null
  }

  const src = ctx.createBufferSource()
  src.buffer = recordedDrum(kind, velocity) ?? getDrumBuffer(bus, kind, variant)
  const g = ctx.createGain()
  g.gain.setValueAtTime(gainLevel, when)
  src.connect(g)
  connectRouted(bus, g, pan, reverbAmt)
  src.start(when)

  if (kind === 'hat_open') {
    bus.activeOpenHat = { source: src, gain: g }
    src.onended = () => {
      if (bus.activeOpenHat?.source === src) {
        bus.activeOpenHat = null
      }
    }
  }
}

function triggerBassNote(
  bus: StudioBus,
  when: number,
  ev: BassEvent,
  stemVol: number,
): void {
  const ctx = bus.ctx
  const gainLevel = stemVol * ev.velocity * (ev.articulation === 'ghost' ? 0.22 : 0.42)
  if (gainLevel <= 0.001) return

  const recording = recordedBass(ev.midi, ev.articulation === 'pick' || ev.articulation === 'pop')
  if (recording) {
    const src = ctx.createBufferSource()
    src.buffer = recording.buffer
    src.playbackRate.value = recording.rate
    const ghost = ev.articulation === 'ghost'
    const end = when + (ghost ? .08 : ev.durationSec + .07)
    const amp = ctx.createGain()
    amp.gain.setValueAtTime(gainLevel, when)
    amp.gain.setValueAtTime(gainLevel, ghost ? when + .016 : when + ev.durationSec * .8)
    amp.gain.exponentialRampToValueAtTime(.0001, end)
    src.connect(amp).connect(bus.dryBus)
    src.start(when)
    src.stop(end + .005)
    return
  }
  if (ev.articulation === 'ghost') {
    const src = ctx.createBufferSource()
    src.buffer = getStringBuffer(bus, 'bass_finger', ev.midi, 0.14, 0)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 340
    const g = ctx.createGain()
    g.gain.setValueAtTime(gainLevel, when)
    g.gain.exponentialRampToValueAtTime(0.0008, when + 0.075)
    src.connect(lp)
    lp.connect(g)
    g.connect(bus.dryBus)
    src.start(when)
    src.stop(when + 0.085)
    return
  }

  const voiceKind: StringVoiceKind =
    ev.articulation === 'pick'
      ? 'bass_pick'
      : ev.articulation === 'pop'
        ? 'bass_pop'
        : ev.articulation === 'sub'
          ? 'bass_sub'
          : 'bass_finger'

  const src = ctx.createBufferSource()
  src.buffer = getStringBuffer(bus, voiceKind, ev.midi, ev.durationSec, 0)

  const g = ctx.createGain()
  const releaseTail = Math.min(0.16, ev.durationSec * 0.35)
  const stopAt = when + ev.durationSec + releaseTail
  g.gain.setValueAtTime(gainLevel, when)
  g.gain.setValueAtTime(gainLevel * 0.9, when + Math.max(0.02, ev.durationSec * 0.72))
  g.gain.exponentialRampToValueAtTime(0.0008, stopAt)

  src.connect(g)
  // Reinforce the pitched body independently of the pick transient.
  const body = ctx.createOscillator()
  body.type = 'triangle'
  body.frequency.value = midiToFreq(ev.midi)
  const level = ctx.createGain()
  level.gain.setValueAtTime(0, when)
  level.gain.linearRampToValueAtTime(gainLevel * .48, when + .018)
  level.gain.exponentialRampToValueAtTime(.0001, stopAt)
  body.connect(level).connect(bus.dryBus)
  body.start(when)
  body.stop(stopAt)
  // Keep bass tight and centered with a hint of room glue
  connectRouted(bus, g, 0, ev.articulation === 'sub' ? 0.08 : 0.04)
  src.start(when)
  src.stop(stopAt + 0.02)
}

function triggerChordStrum(
  bus: StudioBus,
  when: number,
  ev: ChordCompEvent,
  stemVol: number,
  stepIndex: number,
): void {
  const ctx = bus.ctx
  if (ev.midis.length === 0) return
  const preference = guitarTone()
  const tone = preference !== 'auto' ? preference : ev.voicingMode === 'guitar_crunch' ? 'drive'
    : ev.voicingMode === 'guitar_clean' ? 'clean' : 'auto'

  const ordered =
    ev.strumDir === 'up'
      ? [...ev.midis].sort((a, b) => b - a)
      : [...ev.midis].sort((a, b) => a - b)

  const perVoiceGain = (stemVol * ev.velocity * 0.16) / Math.max(1, Math.sqrt(ordered.length / 3))
  if (perVoiceGain <= 0.0008) return

  ordered.forEach((midi, idx) => {
    const startAt = when + idx * ev.strumStepSec
    const muted = ev.palmMuted && tone !== 'auto'
    const pickGain = perVoiceGain * (idx === 0 ? 1.08 : 1 - idx * .045)
    function routePick(source: AudioBufferSourceNode, output: GainNode) {
      if (!muted) { source.connect(output); return }
      const damp = ctx.createBiquadFilter()
      damp.type = 'lowpass'
      damp.frequency.setValueAtTime(3100, startAt)
      damp.frequency.exponentialRampToValueAtTime(580, startAt + .06)
      source.connect(damp).connect(output)
    }
    const panSpread = ordered.length > 1 ? -0.26 + (idx / (ordered.length - 1)) * 0.52 : 0

    if (tone === 'auto' && ev.voicingMode === 'pad') {
      const src = ctx.createBufferSource()
      src.buffer = getRhodesBuffer(bus, midi, ev.durationSec, 0.55)
      const g = ctx.createGain()
      const attack = Math.min(0.12, ev.durationSec * 0.25)
      g.gain.setValueAtTime(0.0001, startAt)
      g.gain.linearRampToValueAtTime(perVoiceGain * 0.9, startAt + attack)
      g.gain.exponentialRampToValueAtTime(0.0006, startAt + ev.durationSec)
      src.connect(g)
      connectRouted(bus, g, panSpread * 1.25, 0.42)
      src.start(startAt)
      src.stop(startAt + ev.durationSec + 0.03)
      return
    }

    const src = ctx.createBufferSource()
    const take = tone === 'auto' ? undefined : recordedGuitar(midi, tone === 'nylon')
    src.playbackRate.value = take?.rate ?? 1
    src.buffer = take?.buffer ?? (
      tone === 'auto' && ev.voicingMode === 'rhodes'
        ? getRhodesBuffer(bus, midi, ev.durationSec, ev.velocity)
        : getStringBuffer(
            bus,
            tone === 'drive' ? 'guitar_crunch' : 'guitar_clean',
            midi,
            ev.durationSec,
            stepIndex + idx,
          ))

    const g = ctx.createGain()
    const tailEnd = startAt + ev.durationSec
    g.gain.setValueAtTime(pickGain, startAt)
    g.gain.setValueAtTime(pickGain * (muted ? .38 : .84), startAt + Math.max(.015, ev.durationSec * .65))
    g.gain.exponentialRampToValueAtTime(0.0006, tailEnd)

    routePick(src, g)
    if (tone === 'drive') {
      const send = ctx.createGain()
      send.gain.value = 2.1
      const left = ctx.createStereoPanner()
      left.pan.value = -.65
      g.connect(left).connect(send)
      const right = ctx.createStereoPanner()
      right.pan.value = .65
      const double = ctx.createBufferSource()
      double.buffer = src.buffer
      double.playbackRate.value = src.playbackRate.value
      double.detune.value = idx % 2 ? 5 : -5
      const second = ctx.createGain()
      second.gain.setValueAtTime(perVoiceGain * .9, startAt)
      second.gain.setValueAtTime(perVoiceGain * .7, startAt + ev.durationSec * .65)
      second.gain.exponentialRampToValueAtTime(.0001, tailEnd + .018)
      routePick(double, second)
      second.connect(right).connect(send)
      send.connect(bus.amp)
      double.start(startAt + .016)
      double.stop(tailEnd + .025)
    }
    const revAmt =
      ev.voicingMode === 'rhodes' ? 0.28 : ev.voicingMode === 'guitar_crunch' ? 0.22 : 0.18
    connectRouted(bus, g, panSpread, revAmt)
    src.start(startAt)
    src.stop(tailEnd + 0.03)
  })
}

/**
 * Full 16th-note physical-modeling Studio Band trigger.
 * Accepts optional exact `currentBeat` to subtract display-frame lag for <1ms pocket precision.
 */
export function triggerBandStep(
  ctx: AudioContext,
  stepSixteenth: number,
  backing: BackingData,
  stems: StemMixer,
  style: GrooveStyle = 'rock_drive',
  tempoBpm = 100,
  currentBeat?: number,
): void {
  const bus = getStudioBus(ctx)
  const events = buildBandStepEvents(stepSixteenth, backing, style, tempoBpm)

  // Sub-frame timing alignment: small lookahead minus clamped frame-crossing overshoot
  const safeBpm = Math.max(40, Math.min(240, tempoBpm || 100))
  const subFrameLagSec =
    typeof currentBeat === 'number'
      ? Math.max(0, Math.min(0.014, ((currentBeat - stepSixteenth / 4) * 60) / safeBpm))
      : 0
  const when = Math.max(
    ctx.currentTime,
    ctx.currentTime + 0.014 - subFrameLagSec + events.swingOffsetSec,
  )

  // Drums stem (round-robin kit buffers)
  if (!stems.drums.muted && stems.drums.vol > 0) {
    const drumVol = stems.drums.vol * 0.44
    const d = events.drums
    if (d.kick) {
      const kickKind: AcousticDrumKind = d.kick.tone === 'sub' ? 'kick_sub' : 'kick'
      playDrumBuffer(bus, kickKind, when, drumVol * d.kick.velocity, 0, 0.06, stepSixteenth, d.kick.velocity)
    }
    if (d.snare) {
      const snareKind: AcousticDrumKind = d.snare.isRim
        ? 'rim'
        : d.snare.isGhost
          ? 'snare_ghost'
          : 'snare'
      playDrumBuffer(
        bus,
        snareKind,
        when,
        drumVol * d.snare.velocity * 0.92,
        -0.05,
        d.snare.isGhost ? 0.14 : 0.3,
        stepSixteenth + 1,
        d.snare.velocity,
      )
    }
    if (d.hat) {
      playDrumBuffer(
        bus,
        d.hat.open ? 'hat_open' : 'hat_closed',
        when,
        drumVol * d.hat.velocity * 0.54,
        -0.24,
        d.hat.open ? 0.18 : 0.06,
        stepSixteenth + 2,
        d.hat.velocity,
      )
    }
    if (d.ride) {
      playDrumBuffer(
        bus,
        d.ride.bell ? 'ride_bell' : 'ride',
        when,
        drumVol * d.ride.velocity * 0.56,
        0.26,
        0.24,
        stepSixteenth,
      )
    }
    if (d.crash) {
      playDrumBuffer(bus, 'crash', when, drumVol * d.crash.velocity * 0.62, 0.14, 0.36, 0)
    }
    if (d.tom) {
      playDrumBuffer(
        bus,
        d.tom.pitch === 'hi' ? 'tom_hi' : 'tom_lo',
        when,
        drumVol * d.tom.velocity * 0.82,
        d.tom.pitch === 'hi' ? -0.16 : 0.22,
        0.24,
        stepSixteenth,
      )
    }
  }

  // Bass stem
  if (!stems.bass.muted && stems.bass.vol > 0 && events.bass) {
    triggerBassNote(bus, when, events.bass, stems.bass.vol)
  }

  // Chords stem
  if (!stems.chords.muted && stems.chords.vol > 0 && events.chords) {
    triggerChordStrum(bus, when, events.chords, stems.chords.vol, stepSixteenth)
  }
}

/** Legacy 8th-note wrapper kept for backward compatibility with any 8th-step caller. */
export function triggerSynthStep(
  ctx: AudioContext,
  stepEighth: number,
  backing: BackingData,
  stems: StemMixer,
  style: GrooveStyle = 'rock_drive',
  tempoBpm = 100,
): void {
  triggerBandStep(ctx, stepEighth * 2, backing, stems, style, tempoBpm)
}

/** Physical Karplus-Strong plucked electric guitar guide voice for hit feedback and Mission 001. */
export function playGuideNote(
  ctx: AudioContext,
  midi: number,
  durSec: number,
  leadVol: number,
  leadMuted: boolean,
): void {
  if (leadMuted || leadVol <= 0) return
  const bus = getStudioBus(ctx)
  const now = ctx.currentTime
  const safeDur = Math.max(0.12, durSec)

  const src = ctx.createBufferSource()
  src.buffer = getStringBuffer(bus, 'guitar_lead', midi, safeDur, midi)

  const g = ctx.createGain()
  g.gain.setValueAtTime(leadVol * 0.24, now)
  g.gain.setValueAtTime(leadVol * 0.2, now + safeDur * 0.68)
  g.gain.exponentialRampToValueAtTime(0.0008, now + safeDur)

  src.connect(g)
  connectRouted(bus, g, 0.04, 0.26)
  src.start(now)
  src.stop(now + safeDur + 0.03)
}
