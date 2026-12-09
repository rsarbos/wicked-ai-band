import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import type { GameState, NoteEvent } from '../types/music'
import { BEATS_PER_BAR, STRINGS, globalBeat, stringIdx } from '../types/music'

interface PreVizMapProps {
  stateRef: RefObject<GameState>
  onScrub: (beat: number) => void
}

function drawPreViz(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: GameState,
  nowMs: number,
): void {
  const { exercise, currentBeat, selectedBarFilter, hitIds } = state
  const totalBars = exercise.totalBars || 4
  const totalBeats = totalBars * BEATS_PER_BAR
  const padX = 18
  const usableW = Math.max(1, w - padX * 2)

  ctx.clearRect(0, 0, w, h)

  // Bar shading, dividers, and chord headers (strided cleanly for long full-track MP3s)
  const labelStride = totalBars <= 12 ? 1 : totalBars <= 28 ? 2 : totalBars <= 60 ? 4 : 8
  for (let b = 0; b < totalBars; b++) {
    const x0 = padX + (b / totalBars) * usableW
    const bw = usableW / totalBars
    const isCurrentBar = Math.floor(currentBeat / BEATS_PER_BAR) === b
    const inLoop =
      state.loopRange !== null && b + 1 >= state.loopRange[0] && b + 1 <= state.loopRange[1]
    if (selectedBarFilter === b + 1 || inLoop || (selectedBarFilter === 0 && !state.loopRange && isCurrentBar)) {
      ctx.fillStyle = isCurrentBar ? 'rgba(34, 211, 238, 0.12)' : 'rgba(255, 106, 26, 0.08)'
      ctx.fillRect(x0, 0, bw, h)
    }

    if (b > 0 && (totalBars <= 32 || b % labelStride === 0 || b % 4 === 0)) {
      ctx.strokeStyle = b % 4 === 0 ? 'rgba(148, 163, 184, 0.28)' : 'rgba(148, 163, 184, 0.12)'
      ctx.lineWidth = b % 4 === 0 ? 1.2 : 0.8
      ctx.beginPath()
      ctx.moveTo(x0, 0)
      ctx.lineTo(x0, h)
      ctx.stroke()
    }

    if (b % labelStride === 0) {
      const chord = exercise.groove.chordProgression[b] ?? ''
      ctx.fillStyle = isCurrentBar ? '#22d3ee' : '#9a9ab0'
      ctx.font = '600 10.5px "JetBrains Mono", monospace'
      const label = totalBars > 16 ? `M${b + 1} · ${chord}` : `Bar ${b + 1} · ${chord}`
      ctx.fillText(label, x0 + 6, 15)
    }
  }

  // Subtle horizontal string pitch tracks
  for (let s = 0; s < 6; s++) {
    const y = 28 + (s / 5) * (h - 42)
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(padX, y)
    ctx.lineTo(w - padX, y)
    ctx.stroke()
  }

  const noteY = (n: NoteEvent): number => 28 + ((n.string - 1) / 5) * (h - 42)

  // Render Note Gems, Wavy Vibrato Ribbons, Bend Curves, and Stepped Pitch Jumps
  const notes = exercise.notes
  for (let idx = 0; idx < notes.length; idx++) {
    const n = notes[idx]
    const sInfo = STRINGS[stringIdx(n.string)]
    const startB = globalBeat(n)
    const endB = startB + n.durationBeats
    const xStart = padX + (startB / totalBeats) * usableW
    const xEnd = padX + (endB / totalBeats) * usableW
    const y = noteY(n)
    const isHit = hitIds.has(n.id)
    const color = isHit
      ? '#10b981'
      : n.isStarPower
        ? '#22d3ee'
        : n.vibratoExpected
          ? '#a3e635'
          : sInfo.color

    // Stepped vertical pitch jump connector to next note when non-vibrato & distinct string/pitch
    const next = notes[idx + 1]
    if (next && !n.vibratoExpected && n.articulation !== 'bend' && notes.length <= 96) {
      const nextX = padX + (globalBeat(next) / totalBeats) * usableW
      const nextY = noteY(next)
      if (Math.abs(nextY - y) > 1 && nextX >= xEnd - 2) {
        ctx.save()
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)'
        ctx.lineWidth = 1.3
        ctx.setLineDash([3, 3])
        ctx.beginPath()
        ctx.moveTo(xEnd, y)
        ctx.lineTo(xEnd, nextY)
        ctx.lineTo(nextX, nextY)
        ctx.stroke()
        ctx.restore()
      }
    }

    ctx.strokeStyle = color
    ctx.lineWidth = totalBars > 24 ? 2.2 : 3
    ctx.beginPath()
    if (n.articulation === 'bend' && n.bendSemitones) {
      const lift = Math.min(14, n.bendSemitones * 6)
      ctx.moveTo(xStart, y)
      ctx.quadraticCurveTo((xStart + xEnd) / 2, y, xEnd, y - lift)
    } else if (n.vibratoExpected) {
      const steps = Math.max(8, Math.floor((xEnd - xStart) / 4))
      for (let i = 0; i <= steps; i++) {
        const t = i / steps
        const px = xStart + t * (xEnd - xStart)
        const py = y + Math.sin(t * Math.PI * 6 + nowMs * 0.008) * 3
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
    } else if (n.articulation === 'slide' && n.slideToFret !== undefined) {
      const dir = n.slideToFret >= n.fret ? -5 : 5
      ctx.moveTo(xStart, y)
      ctx.lineTo(xEnd, y + dir)
    } else {
      ctx.moveTo(xStart, y)
      ctx.lineTo(xEnd, y)
    }
    ctx.stroke()

    const endY =
      n.articulation === 'bend' && n.bendSemitones
        ? y - Math.min(14, n.bendSemitones * 6)
        : n.articulation === 'slide' && n.slideToFret !== undefined
          ? y + (n.slideToFret >= n.fret ? -5 : 5)
          : y

    const rStart = totalBars > 24 ? 2.6 : 4.2
    const rEnd = totalBars > 24 ? 2.0 : 3.2
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(xStart, y, rStart, 0, Math.PI * 2)
    ctx.fill()

    ctx.beginPath()
    ctx.arc(xEnd, endY, rEnd, 0, Math.PI * 2)
    ctx.fill()
  }

  // Luminous Cyan Vertical Playhead Cursor
  const playheadX = padX + (currentBeat / totalBeats) * usableW
  ctx.save()
  ctx.strokeStyle = '#22d3ee'
  ctx.shadowColor = '#22d3ee'
  ctx.shadowBlur = 10
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.moveTo(playheadX, 4)
  ctx.lineTo(playheadX, h - 4)
  ctx.stroke()
  ctx.restore()
}

export function PreVizMap({ stateRef, onScrub }: PreVizMapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = 1
    let height = 92

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = window.devicePixelRatio || 1
      width = Math.max(1, rect.width)
      height = Math.max(1, rect.height)
      canvas.width = Math.max(1, Math.floor(width * dpr))
      canvas.height = Math.max(1, Math.floor(height * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    syncSize()
    const observer = new ResizeObserver(syncSize)
    observer.observe(canvas)

    let rafId = 0
    const tick = (nowMs: number) => {
      if (stateRef.current) {
        drawPreViz(ctx, width, height, stateRef.current, nowMs)
      }
      rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(rafId)
      observer.disconnect()
    }
  }, [stateRef])

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    const state = stateRef.current
    if (!canvas || !state) return
    const rect = canvas.getBoundingClientRect()
    const x = e.clientX - rect.left
    const padX = 18
    const usableW = Math.max(1, rect.width - padX * 2)
    const ratio = Math.max(0, Math.min(1, (x - padX) / usableW))
    const totalBeats = (state.exercise.totalBars || 4) * BEATS_PER_BAR
    onScrub(ratio * totalBeats)
  }

  return (
    <canvas
      ref={canvasRef}
      id="previzCanvas"
      onClick={handleClick}
      title="Click anywhere on the phrase timeline to scrub"
    />
  )
}
