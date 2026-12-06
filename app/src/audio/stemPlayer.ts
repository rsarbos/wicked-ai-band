// Casper Phase 4 Stem Separation & Synchronized Stem Audio Player.
// Supports optional Demucs/HTDemucs HTTP endpoint with automatic OfflineAudioContext
// multi-band / mid-side 4-stem separation fallback (Drums / Bass / Chords / Lead).
import type { StemMixer, StemName } from '../types/music'

export interface SeparatedStems {
  drums: AudioBuffer
  bass: AudioBuffer
  chords: AudioBuffer
  lead: AudioBuffer
  durationSec: number
  sourceLabel: string
  method: 'demucs' | 'dsp-4band'
}

export function mixDownToMono(buffer: AudioBuffer): Float32Array {
  const len = buffer.length
  const mono = new Float32Array(len)
  const chCount = buffer.numberOfChannels
  for (let ch = 0; ch < chCount; ch++) {
    const data = buffer.getChannelData(ch)
    for (let i = 0; i < len; i++) {
      mono[i] += data[i] / chCount
    }
  }
  return mono
}

async function renderFilteredStem(
  source: AudioBuffer,
  setupGraph: (offline: OfflineAudioContext, src: AudioBufferSourceNode) => AudioNode,
): Promise<AudioBuffer> {
  const offline = new OfflineAudioContext(
    Math.min(2, source.numberOfChannels),
    source.length,
    source.sampleRate,
  )
  const src = offline.createBufferSource()
  src.buffer = source
  const out = setupGraph(offline, src)
  out.connect(offline.destination)
  src.start(0)
  return offline.startRendering()
}

async function separateWithClientDsp(
  source: AudioBuffer,
  sourceLabel: string,
): Promise<SeparatedStems> {
  // 1. Bass stem: tight lowpass at 210 Hz
  const bassPromise = renderFilteredStem(source, (offline, src) => {
    const lp1 = offline.createBiquadFilter()
    lp1.type = 'lowpass'
    lp1.frequency.value = 210
    lp1.Q.value = 0.8
    const lp2 = offline.createBiquadFilter()
    lp2.type = 'lowpass'
    lp2.frequency.value = 210
    lp2.Q.value = 0.8
    src.connect(lp1)
    lp1.connect(lp2)
    return lp2
  })

  // 2. Drums stem: sub-kick punch (95 Hz) + crisp cymbals/snare snap (4200 Hz+)
  const drumsPromise = renderFilteredStem(source, (offline, src) => {
    const sum = offline.createGain()
    sum.gain.value = 1.0

    const kickBp = offline.createBiquadFilter()
    kickBp.type = 'bandpass'
    kickBp.frequency.value = 90
    kickBp.Q.value = 1.5
    const kickGain = offline.createGain()
    kickGain.gain.value = 0.85

    const topHp = offline.createBiquadFilter()
    topHp.type = 'highpass'
    topHp.frequency.value = 4200
    topHp.Q.value = 0.7

    src.connect(kickBp)
    kickBp.connect(kickGain)
    kickGain.connect(sum)
    src.connect(topHp)
    topHp.connect(sum)
    return sum
  })

  // 3. Harmony / Chords stem: warm stereo midrange (240 Hz - 1500 Hz)
  const chordsPromise = renderFilteredStem(source, (offline, src) => {
    const hp = offline.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 240
    const lp = offline.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 1500
    src.connect(hp)
    hp.connect(lp)
    return lp
  })

  // 4. Lead / Vocals stem: presence midrange (800 Hz - 3600 Hz)
  const leadPromise = renderFilteredStem(source, (offline, src) => {
    const hp = offline.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 750
    const lp = offline.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 3600
    src.connect(hp)
    hp.connect(lp)
    return lp
  })

  const [drums, bass, chords, lead] = await Promise.all([
    drumsPromise,
    bassPromise,
    chordsPromise,
    leadPromise,
  ])

  return {
    drums,
    bass,
    chords,
    lead,
    durationSec: source.duration,
    sourceLabel,
    method: 'dsp-4band',
  }
}

export async function separateStemsFromBuffer(
  ctx: AudioContext,
  sourceBuffer: AudioBuffer,
  sourceLabel: string,
  demucsEndpoint?: string,
  rawBlob?: Blob,
): Promise<SeparatedStems> {
  if (demucsEndpoint && rawBlob) {
    try {
      const form = new FormData()
      form.append('file', rawBlob, sourceLabel)
      const res = await fetch(demucsEndpoint, { method: 'POST', body: form })
      if (res.ok) {
        const urls = (await res.json()) as Partial<Record<'drums' | 'bass' | 'other' | 'vocals', string>>
        if (urls.drums && urls.bass && urls.other && urls.vocals) {
          const fetchDecode = async (u: string) => {
            const arr = await (await fetch(u)).arrayBuffer()
            return ctx.decodeAudioData(arr)
          }
          const [drums, bass, chords, lead] = await Promise.all([
            fetchDecode(urls.drums),
            fetchDecode(urls.bass),
            fetchDecode(urls.other),
            fetchDecode(urls.vocals),
          ])
          return {
            drums,
            bass,
            chords,
            lead,
            durationSec: sourceBuffer.duration,
            sourceLabel,
            method: 'demucs',
          }
        }
      }
    } catch {
      // Fall back to client-side 4-band DSP separator
    }
  }

  return separateWithClientDsp(sourceBuffer, sourceLabel)
}

export class StemAudioPlayer {
  private ctx: AudioContext
  private stems: SeparatedStems
  private gains: Record<StemName, GainNode>
  private sources: AudioBufferSourceNode[] = []
  private isPlaying = false
  private startedAtCtxSec = 0
  private offsetSongSec = 0

  constructor(ctx: AudioContext, separated: SeparatedStems, initialMix: StemMixer) {
    this.ctx = ctx
    this.stems = separated
    this.gains = {
      drums: ctx.createGain(),
      bass: ctx.createGain(),
      chords: ctx.createGain(),
      lead: ctx.createGain(),
    }
    for (const k of ['drums', 'bass', 'chords', 'lead'] as const) {
      this.gains[k].connect(ctx.destination)
    }
    this.updateMix(initialMix)
  }

  updateMix(mix: StemMixer): void {
    const now = this.ctx.currentTime
    for (const k of ['drums', 'bass', 'chords', 'lead'] as const) {
      const target = mix[k].muted ? 0 : mix[k].vol
      this.gains[k].gain.setTargetAtTime(target, now, 0.015)
    }
  }

  start(offsetSec: number): void {
    this.stop()
    const safeOffset = Math.max(0, offsetSec % Math.max(0.1, this.stems.durationSec))
    const keys: StemName[] = ['drums', 'bass', 'chords', 'lead']
    const when = this.ctx.currentTime + 0.01

    this.sources = keys.map((k) => {
      const src = this.ctx.createBufferSource()
      src.buffer = this.stems[k]
      src.loop = true
      src.connect(this.gains[k])
      src.start(when, safeOffset)
      return src
    })
    this.startedAtCtxSec = when
    this.offsetSongSec = safeOffset
    this.isPlaying = true
  }

  stop(): void {
    for (const src of this.sources) {
      try {
        src.stop()
        src.disconnect()
      } catch {
        // ignore already stopped
      }
    }
    this.sources = []
    this.isPlaying = false
  }

  seek(offsetSec: number): void {
    if (this.isPlaying) {
      this.start(offsetSec)
    } else {
      this.offsetSongSec = offsetSec
    }
  }

  getPlaying(): boolean {
    return this.isPlaying
  }

  getOffsetSec(): number {
    if (!this.isPlaying) return this.offsetSongSec
    return this.offsetSongSec + (this.ctx.currentTime - this.startedAtCtxSec)
  }

  dispose(): void {
    this.stop()
    for (const k of ['drums', 'bass', 'chords', 'lead'] as const) {
      try {
        this.gains[k].disconnect()
      } catch {
        // ignore
      }
    }
  }
}
