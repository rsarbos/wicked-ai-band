import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import type { GameState } from '../types/music'
import { BEATS_PER_BAR, STRINGS, globalBeat, stringIdx } from '../types/music'

interface HighwayCanvasProps {
  stateRef: RefObject<GameState>
}

interface Spark {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  color: string
}

function drawHighway(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: GameState,
  nowMs: number,
  seenHits: Set<string>,
  sparks: Spark[],
  prevFrameMs: number,
): void {
  const { exercise, currentBeat, starPowerActive, hitIds, liveVibratoCents, detectedMidi } = state
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - prevFrameMs) / 1000))

  const topY = 18
  const hitY = h - 42
  const botY = h - 10
  const topHalfW = Math.min(w * 0.18, 98)
  const botHalfW = Math.min(w * 0.44, 275)
  const cx = w / 2
  const lookAheadBeats = 4.5

  ctx.clearRect(0, 0, w, h)

  // Helper: X position for string index (0..5) at perspective depth (0 = topY, 1 = hitY)
  const neckHalfWAtY = (y: number): number => {
    const t = (y - topY) / Math.max(1, hitY - topY)
    return topHalfW + t * (botHalfW - topHalfW)
  }

  const laneX = (sIdx: number, persp: number): number => {
    const halfW = (topHalfW + persp * (botHalfW - topHalfW)) * 0.84
    const norm = (sIdx / 5) * 2 - 1 // -1 (low E) .. +1 (high e)
    return cx + norm * halfW
  }

  // 1. 3D Rosewood Guitar Neck Base + Beveled Binding
  const botEdgeHalfW = neckHalfWAtY(botY)
  ctx.save()

  // Outer drop shadow under neck
  ctx.shadowColor = 'rgba(15, 23, 42, 0.25)'
  ctx.shadowBlur = 24
  ctx.shadowOffsetY = 8

  const neckGrad = ctx.createLinearGradient(cx - botEdgeHalfW, 0, cx + botEdgeHalfW, 0)
  if (starPowerActive) {
    neckGrad.addColorStop(0, '#0f293a')
    neckGrad.addColorStop(0.2, '#164e63')
    neckGrad.addColorStop(0.5, '#0e3748')
    neckGrad.addColorStop(0.8, '#164e63')
    neckGrad.addColorStop(1, '#0f293a')
  } else {
    neckGrad.addColorStop(0, '#221510')
    neckGrad.addColorStop(0.15, '#462c21')
    neckGrad.addColorStop(0.5, '#352017')
    neckGrad.addColorStop(0.85, '#482d22')
    neckGrad.addColorStop(1, '#20140e')
  }

  ctx.fillStyle = neckGrad
  ctx.beginPath()
  ctx.moveTo(cx - topHalfW, topY)
  ctx.lineTo(cx + topHalfW, topY)
  ctx.lineTo(cx + botEdgeHalfW, botY)
  ctx.lineTo(cx - botEdgeHalfW, botY)
  ctx.closePath()
  ctx.fill()
  ctx.restore()

  // Neck side bevel trim
  ctx.strokeStyle = starPowerActive ? 'rgba(34, 211, 238, 0.55)' : 'rgba(214, 185, 160, 0.4)'
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.moveTo(cx - topHalfW, topY)
  ctx.lineTo(cx - botEdgeHalfW, botY)
  ctx.moveTo(cx + topHalfW, topY)
  ctx.lineTo(cx + botEdgeHalfW, botY)
  ctx.stroke()

  // Subtle vertical woodgrain lines clipped to the fretboard
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(cx - topHalfW, topY)
  ctx.lineTo(cx + topHalfW, topY)
  ctx.lineTo(cx + botEdgeHalfW, botY)
  ctx.lineTo(cx - botEdgeHalfW, botY)
  ctx.closePath()
  ctx.clip()

  for (let g = -6; g <= 6; g++) {
    const ratio = g / 7
    ctx.strokeStyle = g % 2 === 0 ? 'rgba(0, 0, 0, 0.16)' : 'rgba(255, 220, 190, 0.04)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(cx + ratio * topHalfW, topY)
    ctx.lineTo(cx + ratio * botEdgeHalfW, botY)
    ctx.stroke()
  }

  // 2. Metallic Fret Wires + Beat/Measure Grid + Pearloid Inlays
  const startBeat = Math.floor(currentBeat)
  for (let b = startBeat; b <= startBeat + 5; b += 0.5) {
    const rel = (b - currentBeat) / lookAheadBeats
    if (rel < 0 || rel > 1) continue
    const persp = 1 - rel
    const y = topY + persp * (hitY - topY)
    const halfW = topHalfW + persp * (botHalfW - topHalfW)
    const isBarLine = Math.abs(b % BEATS_PER_BAR) < 0.001
    const isWholeBeat = Math.abs(b % 1) < 0.001

    // Pearloid fret dot inlays on beats 1 and 3
    if (isWholeBeat && Math.round(b) % 2 === 1 && persp > 0.12 && persp < 0.96) {
      ctx.fillStyle = 'rgba(241, 245, 249, 0.28)'
      ctx.beginPath()
      ctx.ellipse(cx, y, 4 + persp * 3, 2 + persp * 1.5, 0, 0, Math.PI * 2)
      ctx.fill()
    }

    // Metallic fret wire
    ctx.strokeStyle = isBarLine
      ? 'rgba(248, 250, 252, 0.68)'
      : isWholeBeat
        ? 'rgba(203, 213, 225, 0.34)'
        : 'rgba(148, 163, 184, 0.16)'
    ctx.lineWidth = isBarLine ? 2.2 : isWholeBeat ? 1.4 : 1
    ctx.beginPath()
    ctx.moveTo(cx - halfW, y)
    ctx.lineTo(cx + halfW, y)
    ctx.stroke()
  }

  // 3. Six Metallic Converging Guitar Strings
  STRINGS.forEach((s, idx) => {
    const xTop = laneX(idx, 0)
    const xBot = cx + ((laneX(idx, 1) - cx) * (botY - topY)) / (hitY - topY)
    const gauge = 2.4 - idx * 0.22 // thicker wound low E, thinner high e
    ctx.strokeStyle = starPowerActive ? 'rgba(165, 243, 252, 0.55)' : 'rgba(226, 232, 240, 0.52)'
    ctx.lineWidth = Math.max(1.1, gauge)
    ctx.beginPath()
    ctx.moveTo(xTop, topY)
    ctx.lineTo(xBot, botY)
    ctx.stroke()
    void s
  })

  // Top mist fade so the neck emerges softly out of the studio sky
  const mistGrad = ctx.createLinearGradient(0, topY, 0, topY + 75)
  mistGrad.addColorStop(0, 'rgba(255, 255, 255, 0.98)')
  mistGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.55)')
  mistGrad.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = mistGrad
  ctx.fillRect(cx - botEdgeHalfW, topY, botEdgeHalfW * 2, 76)

  ctx.restore()

  // Measure markers outside the left neck rail
  for (let b = startBeat; b <= startBeat + 5; b++) {
    if (b % BEATS_PER_BAR !== 0) continue
    const rel = (b - currentBeat) / lookAheadBeats
    if (rel < 0.08 || rel > 1) continue
    const persp = 1 - rel
    const y = topY + persp * (hitY - topY)
    const halfW = topHalfW + persp * (botHalfW - topHalfW)
    ctx.fillStyle = '#64748b'
    ctx.font = '600 11px Inter, sans-serif'
    ctx.textAlign = 'right'
    ctx.fillText(`M${b / BEATS_PER_BAR + 1}`, cx - halfW - 10, y + 4)
  }
  ctx.textAlign = 'left'

  // 4. Bottom 3D Chrome-Ringed Oval Receptors + String Labels
  STRINGS.forEach((s, idx) => {
    const rx = laneX(idx, 1)
    const color = starPowerActive ? '#06b6d4' : s.color

    ctx.save()
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)'
    ctx.beginPath()
    ctx.ellipse(rx, hitY, 19, 9, 0, 0, Math.PI * 2)
    ctx.fill()

    // Chrome rim
    ctx.strokeStyle = '#e2e8f0'
    ctx.lineWidth = 3.2
    ctx.beginPath()
    ctx.ellipse(rx, hitY, 19, 9, 0, 0, Math.PI * 2)
    ctx.stroke()

    // Colored inner ring
    ctx.strokeStyle = color
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.ellipse(rx, hitY, 16, 7, 0, 0, Math.PI * 2)
    ctx.stroke()

    ctx.fillStyle = '#334155'
    ctx.font = '600 11.5px Inter, monospace'
    ctx.textAlign = 'center'
    ctx.fillText(s.label, rx, hitY + 25)
    ctx.restore()
  })

  // 5. Render Scrolling 3D Note Gems, Laser Trails, Vibrato Ribbons, Bends, HOPO & Open Bars
  for (const n of exercise.notes) {
    const nBeat = globalBeat(n)
    const isHit = hitIds.has(n.id)

    // Spawn hit burst particles the first frame a note becomes hit
    if (isHit && !seenHits.has(n.id)) {
      seenHits.add(n.id)
      const sIdx = stringIdx(n.string)
      const burstX = n.articulation === 'open' || n.fret === 0 ? cx : laneX(sIdx, 1)
      const burstColor = starPowerActive ? '#22d3ee' : STRINGS[sIdx].color
      for (let p = 0; p < 14; p++) {
        const angle = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7
        const speed = 90 + Math.random() * 170
        sparks.push({
          x: burstX + (Math.random() - 0.5) * 10,
          y: hitY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: 0.35 + Math.random() * 0.25,
          color: p % 3 === 0 ? '#ffffff' : burstColor,
        })
      }
    }

    const relStart = (nBeat - currentBeat) / lookAheadBeats
    const relEnd = (nBeat + n.durationBeats - currentBeat) / lookAheadBeats
    if (relEnd < -0.05 || relStart > 1.05) continue

    const clampedStart = Math.max(0, Math.min(1, relStart))
    const clampedEnd = Math.max(0, Math.min(1, relEnd))
    const perspStart = 1 - clampedStart
    const perspEnd = 1 - clampedEnd

    const sIdx = stringIdx(n.string)
    const yStart = topY + perspStart * (hitY - topY)
    const yEnd = topY + perspEnd * (hitY - topY)
    const xStart = laneX(sIdx, perspStart)
    const xEnd = laneX(sIdx, perspEnd)

    const sInfo = STRINGS[sIdx]
    const baseColor = starPowerActive ? '#06b6d4' : sInfo.color
    const nearTargetPitch =
      detectedMidi !== null &&
      Math.abs(nBeat - currentBeat) < 1.5 &&
      (detectedMidi === n.midi ||
        (n.articulation === 'bend' &&
          n.bendSemitones !== undefined &&
          detectedMidi >= n.midi + Math.round(n.bendSemitones)) ||
        (n.articulation === 'slide' &&
          n.slideToFret !== undefined &&
          detectedMidi === sInfo.baseMidi + n.slideToFret))

    // Glowing Laser Sustain / Translucent Vibrato Ribbon / Bend Trajectory
    if (n.durationBeats > 0.35 && yStart > yEnd + 4) {
      ctx.save()
      const beamColor = nearTargetPitch ? '#10b981' : baseColor

      if (n.articulation === 'bend' && n.bendSemitones) {
        const bendDx = (18 + n.bendSemitones * 14) * (0.4 + 0.6 * perspStart)
        ctx.strokeStyle = beamColor
        ctx.shadowColor = beamColor
        ctx.shadowBlur = 12
        ctx.lineWidth = 4.5
        ctx.beginPath()
        ctx.moveTo(xStart, yStart)
        ctx.quadraticCurveTo(xStart + bendDx * 0.3, (yStart + yEnd) / 2, xEnd + bendDx, yEnd)
        ctx.stroke()

        // Architectural bend callout outside neck
        if (perspStart > 0.2 && perspStart < 0.9) {
          const tipX = xEnd + bendDx
          ctx.fillStyle = '#475569'
          ctx.font = '500 10px Inter, sans-serif'
          ctx.fillText(
            n.bendSemitones === 0.5 ? '1/2 bend' : 'full bend',
            tipX + 8,
            yEnd + 3,
          )
        }
      } else if (n.vibratoExpected) {
        const segs = 26
        const extraWobble =
          liveVibratoCents > 6 && Math.abs(nBeat - currentBeat) < 1.5
            ? Math.min(9, liveVibratoCents * 0.25)
            : 0

        // Soft glowing core beam + twin translucent sine ribbons (reference look)
        for (const phaseOffset of [0, 0.9]) {
          ctx.strokeStyle = phaseOffset === 0 ? beamColor : 'rgba(255, 255, 255, 0.45)'
          ctx.shadowColor = beamColor
          ctx.shadowBlur = phaseOffset === 0 ? 14 : 4
          ctx.lineWidth = phaseOffset === 0 ? 5.5 : 2
          ctx.lineCap = 'round'
          ctx.beginPath()
          for (let i = 0; i <= segs; i++) {
            const t = i / segs
            const py = yStart + t * (yEnd - yStart)
            const px =
              xStart +
              (xEnd - xStart) * t +
              Math.sin(t * Math.PI * 5.5 + nowMs * 0.009 + phaseOffset) *
                (7 + extraWobble) *
                (0.45 + 0.55 * perspStart)
            if (i === 0) ctx.moveTo(px, py)
            else ctx.lineTo(px, py)
          }
          ctx.stroke()
        }

        if (perspStart > 0.25 && perspStart < 0.88) {
          ctx.shadowBlur = 0
          ctx.fillStyle = '#64748b'
          ctx.font = '500 9.5px Inter, sans-serif'
          ctx.fillText('vibrato', xStart + 18, (yStart + yEnd) / 2)
        }
      } else if (n.articulation === 'slide' && n.slideToFret !== undefined) {
        const slideOffset = (n.slideToFret >= n.fret ? 14 : -14) * (0.4 + 0.6 * perspStart)
        ctx.strokeStyle = beamColor
        ctx.shadowColor = beamColor
        ctx.shadowBlur = 12
        ctx.lineWidth = 5
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(xStart, yStart)
        ctx.lineTo(xEnd + slideOffset, yEnd)
        ctx.stroke()
      } else {
        // Glowing laser trail
        ctx.strokeStyle = beamColor
        ctx.shadowColor = beamColor
        ctx.shadowBlur = 14
        ctx.lineWidth = 5.5
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(xStart, yStart)
        ctx.lineTo(xEnd, yEnd)
        ctx.stroke()

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)'
        ctx.shadowBlur = 0
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(xStart, yStart)
        ctx.lineTo(xEnd, yEnd)
        ctx.stroke()
      }
      ctx.restore()
    }

    // Open-string full-width bar (fret === 0 or articulation === 'open')
    if (n.articulation === 'open' || n.fret === 0) {
      const leftEdge = laneX(0, perspStart) - 16
      const rightEdge = laneX(5, perspStart) + 16
      const barH = 8 + perspStart * 4
      ctx.save()
      ctx.shadowColor = baseColor
      ctx.shadowBlur = 10
      ctx.fillStyle = isHit ? '#10b981' : baseColor
      ctx.strokeStyle = '#f8fafc'
      ctx.lineWidth = 2.2
      ctx.beginPath()
      ctx.roundRect(leftEdge, yStart - barH / 2, rightEdge - leftEdge, barH, 999)
      ctx.fill()
      ctx.stroke()
      ctx.shadowBlur = 0
      ctx.fillStyle = '#0f172a'
      ctx.font = `700 ${Math.round(10 + perspStart * 2)}px Inter, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(`OPEN ${sInfo.short}`, cx, yStart)
      ctx.restore()
      continue
    }

    // 3D Chrome-Ringed Glossy Puck Gem
    const radiusX = 14.5 + perspStart * 5.5
    const radiusY = 7.2 + perspStart * 2.8

    ctx.save()
    ctx.shadowColor = isHit ? '#10b981' : nearTargetPitch ? '#34d399' : baseColor
    ctx.shadowBlur = isHit || nearTargetPitch ? 16 : 10

    // Chrome rim
    const chromeGrad = ctx.createLinearGradient(xStart, yStart - radiusY, xStart, yStart + radiusY)
    chromeGrad.addColorStop(0, '#ffffff')
    chromeGrad.addColorStop(0.5, '#cbd5e1')
    chromeGrad.addColorStop(1, '#64748b')
    ctx.fillStyle = chromeGrad
    ctx.beginPath()
    ctx.ellipse(xStart, yStart, radiusX + 2.4, radiusY + 1.8, 0, 0, Math.PI * 2)
    ctx.fill()

    // Colored glossy dome
    const gemColor = isHit ? '#10b981' : baseColor
    const domeGrad = ctx.createRadialGradient(
      xStart - radiusX * 0.2,
      yStart - radiusY * 0.35,
      1,
      xStart,
      yStart,
      radiusX,
    )
    domeGrad.addColorStop(0, '#ffffff')
    domeGrad.addColorStop(0.35, gemColor)
    domeGrad.addColorStop(1, '#0f172a')
    ctx.fillStyle = domeGrad
    ctx.beginPath()
    ctx.ellipse(xStart, yStart, radiusX, radiusY, 0, 0, Math.PI * 2)
    ctx.fill()

    // HOPO white cap
    if (n.articulation === 'hopo') {
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.ellipse(
        xStart,
        yStart - radiusY * 0.35,
        radiusX * 0.6,
        radiusY * 0.42,
        0,
        0,
        Math.PI * 2,
      )
      ctx.fill()
    }

    // Star Power outer halo
    if (n.isStarPower && !isHit) {
      ctx.strokeStyle = '#38bdf8'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.ellipse(xStart, yStart, radiusX + 4.5, radiusY + 3, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.restore()

    // Crisp Fret / Slide / Bend Label inside Gem
    ctx.save()
    ctx.fillStyle = n.articulation === 'hopo' && !isHit ? '#0f172a' : '#ffffff'
    ctx.shadowColor = 'rgba(0,0,0,0.85)'
    ctx.shadowBlur = 3
    ctx.font = `700 ${Math.round(10.5 + perspStart * 2)}px Inter, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    let gemText = `${n.fret}`
    if (n.articulation === 'slide' && n.slideToFret !== undefined) {
      gemText = n.slideToFret >= n.fret ? `${n.fret}/${n.slideToFret}` : `${n.fret}\\${n.slideToFret}`
    } else if (n.articulation === 'bend' && n.bendSemitones !== undefined) {
      gemText = `${n.fret}↑${n.bendSemitones === 0.5 ? '½' : n.bendSemitones}`
    }
    ctx.fillText(gemText, xStart, yStart + 0.5)
    ctx.restore()
  }

  // 6. Update & Draw Hit Sparks
  for (let i = sparks.length - 1; i >= 0; i--) {
    const sp = sparks[i]
    sp.life += dt
    if (sp.life >= sp.maxLife) {
      sparks.splice(i, 1)
      continue
    }
    sp.x += sp.vx * dt
    sp.y += sp.vy * dt
    sp.vy += 280 * dt
    const alpha = 1 - sp.life / sp.maxLife
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.strokeStyle = sp.color
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(sp.x, sp.y)
    ctx.lineTo(sp.x - sp.vx * 0.025, sp.y - sp.vy * 0.025)
    ctx.stroke()
    ctx.restore()
  }

  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
}

export function HighwayCanvas({ stateRef }: HighwayCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = 1
    let height = 360
    const seenHits = new Set<string>()
    const sparks: Spark[] = []
    let prevFrameMs = performance.now()
    let prevExerciseId = ''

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
      const st = stateRef.current
      if (st) {
        if (st.exercise.id !== prevExerciseId || st.hitIds.size === 0) {
          seenHits.clear()
          prevExerciseId = st.exercise.id
        }
        drawHighway(ctx, width, height, st, nowMs, seenHits, sparks, prevFrameMs)
      }
      prevFrameMs = nowMs
      rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(rafId)
      observer.disconnect()
    }
  }, [stateRef])

  return <canvas ref={canvasRef} id="highwayCanvas" />
}
