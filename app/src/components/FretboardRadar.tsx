import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import type { GameState } from '../types/music'
import { STRINGS, activeNote, stringIdx } from '../types/music'

interface FretboardRadarProps {
  stateRef: RefObject<GameState>
  showStringGutter?: boolean
}

function fretX(fret: number, leftPad: number, boardW: number, totalFrets: number): number {
  if (fret <= 0) return leftPad
  return leftPad + ((fret - 0.5) / totalFrets) * boardW
}

function drawFretboard(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: GameState,
  showStringGutter: boolean,
): void {
  const { exercise, currentBeat, hitIds, starPowerActive } = state
  const totalFrets = 16
  const leftPad = showStringGutter ? 34 : 14
  const rightPad = 18
  const topPad = 14
  const botPad = 22
  const boardW = Math.max(1, w - leftPad - rightPad)
  const boardH = Math.max(1, h - topPad - botPad)

  ctx.clearRect(0, 0, w, h)

  // Left string labels e, B, G, D, A, E (Top = String 1 High e, Bottom = String 6 Low E)
  const visualStrings = [
    { label: 'e', stringNum: 1 },
    { label: 'B', stringNum: 2 },
    { label: 'G', stringNum: 3 },
    { label: 'D', stringNum: 4 },
    { label: 'A', stringNum: 5 },
    { label: 'E', stringNum: 6 },
  ] as const

  visualStrings.forEach((vs, rowIdx) => {
    const y = topPad + (rowIdx / 5) * boardH
    if (showStringGutter) {
      ctx.fillStyle = '#334155'
      ctx.font = '600 11px Inter, monospace'
      ctx.textAlign = 'center'
      ctx.fillText(vs.label, 16, y + 4)
    }

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)'
    ctx.lineWidth = 1.1 + rowIdx * 0.14
    ctx.beginPath()
    ctx.moveTo(leftPad, y)
    ctx.lineTo(leftPad + boardW, y)
    ctx.stroke()
  })

  // Fret wires & fret numbers (3, 5, 7, 9, 12, 15)
  const markedFrets = new Set([3, 5, 7, 9, 12, 15])
  for (let f = 0; f <= totalFrets; f++) {
    const x = leftPad + (f / totalFrets) * boardW
    ctx.strokeStyle = f === 0 ? 'rgba(15, 23, 42, 0.65)' : 'rgba(15, 23, 42, 0.22)'
    ctx.lineWidth = f === 0 ? 3 : 1
    ctx.beginPath()
    ctx.moveTo(x, topPad)
    ctx.lineTo(x, topPad + boardH)
    ctx.stroke()

    if (markedFrets.has(f)) {
      const fretCenterX = leftPad + ((f - 0.5) / totalFrets) * boardW
      ctx.fillStyle = '#64748b'
      ctx.font = '600 10.5px Inter, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(`${f}`, fretCenterX, h - 5)
    }
  }

  // Ghosted scale-box context dots (architectural slate dots like reference fretboard)
  for (const dot of exercise.scaleContextDots) {
    const rowIdx = dot.string - 1
    const y = topPad + (rowIdx / 5) * boardH
    const x = fretX(dot.fret, leftPad, boardW, totalFrets)
    ctx.fillStyle = dot.isRoot ? 'rgba(51, 65, 85, 0.55)' : 'rgba(100, 116, 139, 0.34)'
    ctx.beginPath()
    ctx.arc(x, y, dot.isRoot ? 6 : 5, 0, Math.PI * 2)
    ctx.fill()
  }

  // Soft glow on all upcoming unhit notes in the current phrase so triad/melody shape reads clearly
  for (const n of exercise.notes) {
    if (hitIds.has(n.id)) continue
    const rowIdx = n.string - 1
    const y = topPad + (rowIdx / 5) * boardH
    const x = fretX(n.fret, leftPad, boardW, totalFrets)
    const sColor = STRINGS[stringIdx(n.string)].color
    ctx.save()
    ctx.fillStyle = sColor
    ctx.globalAlpha = 0.26
    ctx.beginPath()
    ctx.arc(x, y, 8, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  // Two-tier active target badge (spec §3.4.1) with radiant aura like reference image
  const target = activeNote(exercise, currentBeat, hitIds)
  if (target) {
    const rowIdx = target.string - 1
    const y = topPad + (rowIdx / 5) * boardH
    const x = fretX(target.fret, leftPad, boardW, totalFrets)
    const strColor = starPowerActive ? '#06b6d4' : STRINGS[stringIdx(target.string)].color

    // Outer radiant aura
    ctx.save()
    const aura = ctx.createRadialGradient(x, y, 2, x, y, 20)
    aura.addColorStop(0, strColor)
    aura.addColorStop(0.55, `${strColor}55`)
    aura.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = aura
    ctx.beginPath()
    ctx.arc(x, y, 20, 0, Math.PI * 2)
    ctx.fill()

    // Gold/amber inner target badge
    ctx.shadowColor = strColor
    ctx.shadowBlur = 12
    ctx.fillStyle = '#facc15'
    ctx.beginPath()
    ctx.arc(x, y, 9.5, 0, Math.PI * 2)
    ctx.fill()

    ctx.strokeStyle = strColor
    ctx.lineWidth = 2.2
    ctx.stroke()
    ctx.restore()

    ctx.fillStyle = '#0f172a'
    ctx.font = '800 10.5px Inter, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(`${target.fret}`, x, y + 0.5)

    // Recommended finger badge in emerald ring offset upper-right
    if (target.finger) {
      const fx = x + 12
      const fy = Math.max(10, y - 9)
      ctx.save()
      ctx.fillStyle = '#ffffff'
      ctx.strokeStyle = '#059669'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(fx, fy, 7.2, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()

      ctx.fillStyle = '#047857'
      ctx.font = '800 9.5px Inter, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(`${target.finger}`, fx, fy + 0.5)
      ctx.restore()
    }
  }

  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
}

export function FretboardRadar({ stateRef, showStringGutter = true }: FretboardRadarProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const gutterRef = useRef(showStringGutter)

  useEffect(() => {
    gutterRef.current = showStringGutter
  }, [showStringGutter])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = 1
    let height = 112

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
    const tick = () => {
      if (stateRef.current) {
        drawFretboard(ctx, width, height, stateRef.current, gutterRef.current)
      }
      rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(rafId)
      observer.disconnect()
    }
  }, [stateRef])

  return <canvas ref={canvasRef} id="fretboardCanvas" />
}
