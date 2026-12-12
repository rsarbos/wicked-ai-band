import { useEffect, useRef, type RefObject } from 'react'
import { globalBeat, STRINGS, stringIdx, type GameState, type NoteEvent } from '../types/music'

// Keep a stable four-fret hand position until a note actually requires a shift.
function positionFor(notes: NoteEvent[], beat: number) {
  let first = 1
  let initialized = false
  for (const note of notes) {
    const start = globalBeat(note)
    if (initialized && start > beat + .32) break
    if (!note.fret) continue
    const fret = note.slideToFret && beat >= start + note.durationBeats * .55 ? note.slideToFret : note.fret
    if (!initialized || fret < first || fret > first + 3) {
      first = Math.max(1, fret - (note.finger ?? 2) + 1)
      initialized = true
    }
  }
  return first
}

function paint(ctx: CanvasRenderingContext2D, state: GameState, w: number, h: number, first: number, camera: number) {
  const { currentBeat: beat, exercise, hitIds } = state
  const cx = w / 2
  const step = Math.min(w / 6.4, 128)
  const top = h * .62
  const gap = (h - top - 52) / 5
  const bottom = top + gap * 5
  const horizon = 54
  const accent = state.starPowerActive ? '#ffac59' : '#42f5ed'
  const depth = (b: number) => (1 - b / 5) / (1 + b * .37)
  const x = (f: number, t = 1) => cx + (f - camera - 1.5) * step * (.19 + .81 * t)
  const y = (s: number, t = 1) => horizon + (top - horizon) * t + s * gap * (.15 + .85 * t)
  const line = (a: number, b: number, c: number, d: number, color: string, width = 1) => {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath(); ctx.moveTo(a,b); ctx.lineTo(c,d); ctx.stroke()
  }
  const label = (text: string, px: number, py: number, size: number, color: string) => {
    ctx.fillStyle = color
    ctx.font = `bold ${size}px system-ui`
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(text, px, py)
  }
  ctx.clearRect(0,0,w,h)
  const left = first - .5
  const right = first + 3.5
  const floor = ctx.createLinearGradient(0,horizon,0,bottom)
  floor.addColorStop(0, '#04172755'); floor.addColorStop(.75, '#042638e6'); floor.addColorStop(1,'#090e1c')
  ctx.fillStyle = floor
  ctx.beginPath(); ctx.moveTo(x(left,0),horizon); ctx.lineTo(x(right,0),horizon)
  ctx.lineTo(x(right),top); ctx.lineTo(x(left),top); ctx.fill()
  for (let f = first - 3; f <= first + 6; f++) {
    const u = f - .5
    const edge = u === left || u === right
    line(x(u,0),horizon,x(u),top,edge ? accent : '#79d9fa44',edge ? 2 : 1)
  }
  for (let b = Math.ceil(beat); b < beat + 5; b++) {
    const t = depth(b - beat)
    line(x(left,t),y(0,t),x(right,t),y(0,t),b % 4 ? '#6bdfff50' : '#d4f6ffbb',1.5)
  }
  ctx.fillStyle = '#040711db'; ctx.fillRect(0,top-10,w,bottom-top+20)
  ctx.fillStyle = '#10475988'; ctx.fillRect(x(left),top-10,step*4,bottom-top+20)
  for (let f = first - 6; f <= first + 9; f++) {
    if (f < 1) continue
    const inZone = f >= first && f < first + 4
    line(x(f-.5),top-10,x(f-.5),bottom+10,'#e1c7ac70',2)
    label(String(f),x(f),bottom+30,inZone ? 17 : 12,inZone ? '#ffcf76' : '#8291ac')
    if ([3,5,7,9,12,15,17,19,21].includes(f)) label('◆',x(f),y(2.5),12,'#e9dcc94d')
  }
  STRINGS.forEach((s,i) => {
    line(0,y(i),w,y(i),s.color+'73',2)
    ctx.shadowBlur = 9; ctx.shadowColor = s.color
    line(x(left),y(i),x(right),y(i),s.color,3)
    ctx.shadowBlur = 0
    label(s.short,12,y(i),12,'white')
  })
  for (const edge of [left,right]) {
    ctx.shadowBlur = 14; ctx.shadowColor = accent
    line(x(edge),top-12,x(edge),bottom+12,accent,6)
    line(x(edge),top-12,x(edge),bottom+12,'#f3ffff',2)
    ctx.shadowBlur = 0
  }
  const visible = exercise.notes.filter(n => globalBeat(n) <= beat + 5 && globalBeat(n) + n.durationBeats >= beat - .12)
  for (const n of visible.reverse()) {
    const offset = globalBeat(n) - beat
    const t = depth(Math.max(0,offset))
    const s = stringIdx(n.string)
    const hit = hitIds.has(n.id)
    const color = hit ? '#73ffbe' : STRINGS[s].color
    const fret = n.fret || first + 1.5
    const progress = Math.min(1, Math.max(0, -offset / Math.max(.01, n.durationBeats)))
    const px = x(fret + ((n.slideToFret ?? fret) - fret) * progress,t), py = y(s,t)
    const end = depth(Math.min(5, Math.max(0,offset+n.durationBeats)))
    const targetX = x(n.slideToFret ?? fret,end)
    line(px,py,targetX,y(s,end),color+'66',8*t+2)
    line(px,py,targetX,y(s,end),color,2.4)
    if (offset + n.durationBeats < 0) continue
    const text = hit ? '✓' : !n.fret ? `OPEN ${STRINGS[s].short}` : `${n.fret}${n.slideToFret ? '→'+n.slideToFret : n.bendSemitones ? '↑'+n.bendSemitones : n.vibratoExpected ? '~' : n.articulation === 'hopo' ? 'h' : ''}`
    const width = !n.fret ? step*3*(.2+.8*t) : Math.min(step*.96,Math.max(34,text.length*11))*(.6+.4*t)
    const height = 11+12*t
    ctx.shadowBlur = 12; ctx.shadowColor = color
    ctx.beginPath(); ctx.roundRect(px-width/2,py-height/2,width,height,4)
    ctx.fillStyle = '#060d1c'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = color; ctx.stroke()
    ctx.shadowBlur = 0
    label(text,px,py,Math.min(9+6*t,width*1.42/text.length),'white')
  }
  const chord = exercise.groove.chordProgression[Math.floor(beat/4)] ?? exercise.groove.key
  label(`${chord}    /    Frets ${first}–${first+3}`,cx,22,15,'#fff3df')
}

export function FretStage({stateRef}: {stateRef: RefObject<GameState>}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    let w = 0, h = 0, frame = 0, camera = 0
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const observer = new ResizeObserver(([entry]) => {
      w = entry.contentRect.width; h = entry.contentRect.height
      const ratio = window.devicePixelRatio || 1
      canvas.width = Math.round(w*ratio); canvas.height = Math.round(h*ratio)
      ctx.setTransform(ratio,0,0,ratio,0,0)
    })
    observer.observe(canvas)
    const tick = () => {
      const state = stateRef.current
      const first = positionFor(state.exercise.notes,state.currentBeat)
      camera = reduced || !camera || Math.abs(first-camera)>2 ? first : camera + (first-camera)*.3
      if (w && h) paint(ctx,state,w,h,first,camera)
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => { observer.disconnect(); cancelAnimationFrame(frame) }
  },[stateRef])
  return <canvas id="highwayCanvas" className="fret-stage" ref={ref} aria-label="Four-fret practice zone, low E at top" />
}
