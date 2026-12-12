import type { AcousticDrumKind } from './physicalModels'

// Immutable buffers can be reused by the landing preview and studio contexts.
const buffers = new Map<string, AudioBuffer>()
const drums = ['kick','snare','hat_closed','hatSoft','crash','hat_open','snareSoft','kickSoft','snare_ghost','ride','ride_bell','rim','tom_hi','tom_lo']
const nylon = [40,43,45,48,50,52,55,57,60,62,64,67,69,72]
const electric = [40,41,45,48,50,52,55,59,61,64,67,71,72]
const keys = [
  ...drums.slice(0,5).map(name => name+'1'),
  ...Array.from({length:13}, (_,i) => 'pick'+(28+i)),
  ...Array.from({length:12}, (_,i) => 'finger'+(28+i)),
  ...electric.map(root => `electric${root}-1`),
  ...nylon.map(root => `nylon${root}`),
  ...electric.map(root => `electric${root}-2`),
  ...drums.slice(5).map(name => name+'1'),
  ...drums.flatMap(name => [name+'2', name+'3']),
]
const listeners = new Set<() => void>()
let status = 'Modeled band'
let loading: Promise<void> | undefined
export const sampleStatus = () => status
export function subscribeSamples(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
function update(text: string) {
  status = text
  listeners.forEach(fn => fn())
}
export function loadRecordings(ctx: BaseAudioContext) {
  if (loading) return loading
  const queue = keys.filter(key => !buffers.has(key))
  if (!queue.length) return Promise.resolve()
  update('Loading recorded band…')
  async function worker() {
    while (queue.length) {
      const name = queue.shift()!
      try {
        const response = await fetch(`/band/${name}.mp3`)
        if (!response.ok) continue
        buffers.set(name, await ctx.decodeAudioData(await response.arrayBuffer()))
      } catch { /* Use the physical model for unavailable takes. */ }
    }
  }
  loading = Promise.all(Array.from({length: 5}, worker)).then(() => {
    loading = undefined
    update(buffers.size === keys.length ? 'Salamander drums · Yamaha RBX' : buffers.size ? 'Hybrid · some takes unavailable' : 'Modeled band · recordings unavailable')
  })
  return loading
}

const takes = new Map<string,number>()
export function recordedDrum(kind: AcousticDrumKind, velocity: number) {
  const instrument = kind === 'kick_sub' ? 'kick' : kind
  const layer = instrument === 'kick' && velocity < .8 ? 'kickSoft'
    : instrument === 'snare' && velocity < .72 ? 'snareSoft'
    : instrument === 'hat_closed' && velocity < .65 ? 'hatSoft' : instrument
  const take = (takes.get(layer) ?? 0) % 3 + 1
  takes.set(layer,take)
  return buffers.get(layer+take) ?? buffers.get(layer+'1') ?? buffers.get(instrument+'1')
}

export type GuitarTone = 'auto' | 'clean' | 'drive' | 'nylon'
let tone: GuitarTone = 'auto'
export const guitarTone = () => tone
export function selectTone(next: GuitarTone) {
  tone = next
  listeners.forEach(fn => fn())
}

export function recordedGuitar(midi: number, acoustic: boolean) {
  const roots = acoustic ? nylon : electric
  const root = roots.reduce((a,b) => Math.abs(b-midi) < Math.abs(a-midi) ? b : a)
  const key = `electric${root}`
  const take = takes.get(key) === 1 ? 2 : 1
  takes.set(key, take)
  const buffer = acoustic ? buffers.get(`nylon${root}`) : buffers.get(`${key}-${take}`) ?? buffers.get(`${key}-1`)
  return buffer && { buffer, rate: 2 ** ((midi-root)/12) }
}

export function recordedBass(midi: number, picked: boolean) {
  const root = Math.min(picked ? 40 : 39, Math.max(28, Math.round(midi)))
  const buffer = buffers.get((picked ? 'pick' : 'finger')+root)
  return buffer && { buffer, rate: 2 ** ((midi-root)/12) }
}
