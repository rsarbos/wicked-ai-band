import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import type { GameState } from '../types/music'
import { BEATS_PER_BAR, STRINGS, activeNote, globalBeat, stringIdx } from '../types/music'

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

interface HitFlash {
  x: number
  life: number
  maxLife: number
  color: string
}

/** Draw one side PA / guitar amp speaker stack into the cached arena layer. */
function drawSpeakerStack(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  stackW: number,
  stackH: number,
  side: 'left' | 'right',
): void {
  const dir = side === 'left' ? 1 : -1
  ctx.save()

  // Main dual-cabinet chassis
  const bodyGrad = ctx.createLinearGradient(x, y, x + stackW, y)
  bodyGrad.addColorStop(0, side === 'left' ? '#070b14' : '#131d2f')
  bodyGrad.addColorStop(0.5, '#101827')
  bodyGrad.addColorStop(1, side === 'left' ? '#131d2f' : '#070b14')
  ctx.fillStyle = bodyGrad
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.roundRect(x, y, stackW, stackH, 5)
  ctx.fill()
  ctx.stroke()

  // Top horn tweeter cab
  const hornH = stackH * 0.24
  ctx.fillStyle = '#060a12'
  ctx.beginPath()
  ctx.roundRect(x + 5, y + 6, stackW - 10, hornH - 6, 3)
  ctx.fill()
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)'
  ctx.lineWidth = 1
  ctx.stroke()

  // Horn louver throat
  ctx.fillStyle = 'rgba(30, 41, 59, 0.9)'
  ctx.fillRect(x + stackW * 0.22, y + hornH * 0.28, stackW * 0.56, hornH * 0.44)

  // Two stacked 12" woofer cones
  const cabTop = y + hornH + 6
  const coneRadius = Math.min(stackW * 0.34, (stackH - hornH - 16) * 0.22)
  const centerX = x + stackW * 0.5 + dir * 1.5
  const centersY = [cabTop + coneRadius + 6, cabTop + coneRadius * 3.15 + 12]

  for (const cy of centersY) {
    // Outer woofer surround
    ctx.fillStyle = '#050811'
    ctx.beginPath()
    ctx.arc(centerX, cy, coneRadius, 0, Math.PI * 2)
    ctx.fill()

    // Subtle concentric ridges
    for (const rScale of [0.95, 0.72, 0.48]) {
      ctx.strokeStyle =
        rScale === 0.95 ? 'rgba(56, 189, 248, 0.24)' : 'rgba(148, 163, 184, 0.16)'
      ctx.lineWidth = rScale === 0.95 ? 1.4 : 1
      ctx.beginPath()
      ctx.arc(centerX, cy, coneRadius * rScale, 0, Math.PI * 2)
      ctx.stroke()
    }

    // Center dust cap with cool stage rim sheen
    const capGrad = ctx.createRadialGradient(
      centerX - coneRadius * 0.1,
      cy - coneRadius * 0.1,
      1,
      centerX,
      cy,
      coneRadius * 0.28,
    )
    capGrad.addColorStop(0, '#334155')
    capGrad.addColorStop(1, '#090d16')
    ctx.fillStyle = capGrad
    ctx.beginPath()
    ctx.arc(centerX, cy, coneRadius * 0.26, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.restore()
}

/** Render static concert arena sky, lighting truss, crowd silhouettes, and speaker stacks to offscreen canvas. */
function renderStaticArenaLayer(w: number, h: number, dpr: number): HTMLCanvasElement {
  const off = document.createElement('canvas')
  off.width = Math.max(1, Math.floor(w * dpr))
  off.height = Math.max(1, Math.floor(h * dpr))
  const ctx = off.getContext('2d')
  if (!ctx) return off

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  const cx = w / 2

  // 1. Nocturnal concert arena backdrop
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h)
  skyGrad.addColorStop(0, '#030712')
  skyGrad.addColorStop(0.32, '#091529')
  skyGrad.addColorStop(0.68, '#0c2038')
  skyGrad.addColorStop(1, '#040812')
  ctx.fillStyle = skyGrad
  ctx.fillRect(0, 0, w, h)

  // Center atmospheric stage haze glow
  const stageGlow = ctx.createRadialGradient(cx, h * 0.34, 8, cx, h * 0.42, w * 0.56)
  stageGlow.addColorStop(0, 'rgba(56, 189, 248, 0.22)')
  stageGlow.addColorStop(0.45, 'rgba(14, 165, 233, 0.08)')
  stageGlow.addColorStop(1, 'rgba(3, 7, 18, 0)')
  ctx.fillStyle = stageGlow
  ctx.fillRect(0, 0, w, h)

  // 2. Overhead lighting truss + spotlight cans
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.85)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(w * 0.14, 14)
  ctx.lineTo(w * 0.86, 14)
  ctx.stroke()

  const lampOffsets = [-0.24, -0.14, -0.05, 0.05, 0.14, 0.24]
  for (const offX of lampOffsets) {
    const lx = cx + w * offX
    ctx.fillStyle = '#0f172a'
    ctx.fillRect(lx - 7, 10, 14, 12)
    const bulbGrad = ctx.createRadialGradient(lx, 20, 1, lx, 20, 15)
    bulbGrad.addColorStop(0, 'rgba(224, 242, 254, 0.95)')
    bulbGrad.addColorStop(0.4, 'rgba(34, 211, 238, 0.55)')
    bulbGrad.addColorStop(1, 'rgba(34, 211, 238, 0)')
    ctx.fillStyle = bulbGrad
    ctx.beginPath()
    ctx.arc(lx, 20, 15, 0, Math.PI * 2)
    ctx.fill()
  }

  // 3. Distant crowd silhouettes along mid-stage horizon
  const horizonY = h * 0.64
  ctx.fillStyle = 'rgba(4, 9, 19, 0.88)'
  ctx.beginPath()
  ctx.moveTo(0, h)
  ctx.lineTo(0, horizonY)
  const crowdCols = Math.max(20, Math.floor(w / 14))
  for (let i = 0; i <= crowdCols; i++) {
    const px = (i / crowdCols) * w
    const distFromCenter = Math.abs(px - cx) / Math.max(1, w * 0.5)
    const headWave = Math.sin(i * 1.9) * 5 + Math.cos(i * 3.1) * 4
    const shoulderWave = i % 5 === 0 ? -9 : 0 // occasional raised hand silhouette
    const py = horizonY + (1 - distFromCenter) * 14 + headWave + shoulderWave
    ctx.lineTo(px, py)
  }
  ctx.lineTo(w, h)
  ctx.closePath()
  ctx.fill()

  // 4. Left & Right PA Speaker Stacks (framed cleanly above foreground guitar neck & headstock)
  if (w >= 460) {
    const stackW = Math.min(82, Math.max(48, w * 0.115))
    const stackH = Math.min(174, h * 0.48)
    const stackY = h - stackH - 82
    drawSpeakerStack(ctx, 10, stackY, stackW, stackH, 'left')
    drawSpeakerStack(ctx, w - stackW - 10, stackY, stackW, stackH, 'right')
  }

  // 5. Subtle vignette
  const vig = ctx.createRadialGradient(cx, h * 0.5, w * 0.25, cx, h * 0.5, w * 0.72)
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)')
  vig.addColorStop(1, 'rgba(2, 6, 14, 0.68)')
  ctx.fillStyle = vig
  ctx.fillRect(0, 0, w, h)

  return off
}

function drawHighway(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: GameState,
  nowMs: number,
  seenHits: Set<string>,
  sparks: Spark[],
  hitFlashes: HitFlash[],
  prevFrameMs: number,
  arenaLayer: HTMLCanvasElement | null,
  reducedMotion: boolean,
): void {
  const { exercise, currentBeat, starPowerActive, hitIds, liveVibratoCents, detectedMidi } = state
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - prevFrameMs) / 1000))

  const topY = 26
  const hitY = h - 62
  const botY = h - 6
  const topHalfW = Math.min(w * 0.145, 86)
  const botHalfW = Math.min(w * 0.36, 250)
  const cx = w / 2
  const lookAheadBeats = 4.5
  const beatPhase = currentBeat % 1
  const beatPulse =
    state.isPlaying && !reducedMotion ? Math.pow(1 - beatPhase, 2.8) : 0.15

  ctx.clearRect(0, 0, w, h)

  // 1. Blit pre-rendered concert arena
  if (arenaLayer) {
    ctx.drawImage(arenaLayer, 0, 0, w, h)
  } else {
    ctx.fillStyle = '#050a14'
    ctx.fillRect(0, 0, w, h)
  }

  const neckHalfWAtY = (y: number): number => {
    const t = (y - topY) / Math.max(1, hitY - topY)
    return topHalfW + t * (botHalfW - topHalfW)
  }

  const laneX = (sIdx: number, persp: number): number => {
    const halfW = (topHalfW + persp * (botHalfW - topHalfW)) * 0.84
    const norm = (sIdx / 5) * 2 - 1 // -1 (low E) .. +1 (high e)
    return cx + norm * halfW
  }

  // 2. Dynamic Volumetric Spotlights & Stage Energy Aura Waves
  ctx.save()
  const beamColor = starPowerActive ? 'rgba(255, 106, 26,' : 'rgba(34, 211, 238,'
  const cyanBeam = 'rgba(56, 189, 248,'
  const sway = reducedMotion ? 0 : Math.sin(nowMs * 0.0009) * w * 0.04

  for (const [originX, targetShift, alphaBase] of [
    [cx - w * 0.14, -w * 0.08 + sway, 0.075],
    [cx + w * 0.14, w * 0.08 - sway, 0.075],
    [cx, sway * 0.4, 0.09],
  ] as const) {
    const beamGrad = ctx.createLinearGradient(originX, 16, originX + targetShift, hitY)
    const a = alphaBase + beatPulse * 0.045
    beamGrad.addColorStop(0, `${originX === cx && starPowerActive ? beamColor : cyanBeam} ${a * 1.4})`)
    beamGrad.addColorStop(0.65, `${cyanBeam} ${a * 0.5})`)
    beamGrad.addColorStop(1, 'rgba(14, 165, 233, 0)')
    ctx.fillStyle = beamGrad
    ctx.beginPath()
    ctx.moveTo(originX - 8, 16)
    ctx.lineTo(originX + 8, 16)
    ctx.lineTo(originX + targetShift + w * 0.15, hitY)
    ctx.lineTo(originX + targetShift - w * 0.15, hitY)
    ctx.closePath()
    ctx.fill()
  }

  // Side stage electric aura energy ribbons hugging the highway rails
  const auraColor = starPowerActive ? '#ff8a4c' : '#22d3ee'
  const auraAlpha = 0.26 + beatPulse * 0.22
  for (const side of [-1, 1] as const) {
    ctx.strokeStyle = auraColor
    ctx.globalAlpha = auraAlpha
    ctx.shadowColor = auraColor
    ctx.shadowBlur = 16
    ctx.lineWidth = 3
    ctx.beginPath()
    const steps = 16
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const py = topY + 10 + t * (hitY - topY - 12)
      const edgeX = cx + side * (neckHalfWAtY(py) + 10 + t * 28)
      const ripple = reducedMotion
        ? Math.sin(t * 9) * 6
        : Math.sin(t * 10 - nowMs * 0.005) * (6 + t * 8)
      const px = edgeX + side * Math.abs(ripple)
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.stroke()
  }
  ctx.restore()

  // Active target note for fret-zone highlighting & foreground neck sync
  const target = activeNote(exercise, currentBeat, hitIds)
  const activeFretAnchor = target && target.fret > 0 ? target.fret : 5
  const zoneMinFret = Math.max(1, activeFretAnchor - 1)
  const zoneMaxFret = Math.min(12, zoneMinFret + 3)

  // 3. Translucent Dark Glass Highway Runway
  const runwayBotHalfW = neckHalfWAtY(hitY)
  ctx.save()
  const runwayGrad = ctx.createLinearGradient(0, topY, 0, hitY)
  if (starPowerActive) {
    runwayGrad.addColorStop(0, 'rgba(12, 26, 46, 0.25)')
    runwayGrad.addColorStop(0.22, 'rgba(14, 52, 74, 0.78)')
    runwayGrad.addColorStop(1, 'rgba(11, 42, 62, 0.9)')
  } else {
    runwayGrad.addColorStop(0, 'rgba(6, 12, 24, 0.22)')
    runwayGrad.addColorStop(0.22, 'rgba(8, 22, 44, 0.8)')
    runwayGrad.addColorStop(1, 'rgba(10, 26, 52, 0.92)')
  }
  ctx.fillStyle = runwayGrad
  ctx.beginPath()
  ctx.moveTo(cx - topHalfW, topY)
  ctx.lineTo(cx + topHalfW, topY)
  ctx.lineTo(cx + runwayBotHalfW, hitY)
  ctx.lineTo(cx - runwayBotHalfW, hitY)
  ctx.closePath()
  ctx.fill()
  ctx.clip()

  // Subtle glowing active hand-zone panel inside runway (Rocksmith cobalt lane highlight)
  const laneHighlightGrad = ctx.createLinearGradient(0, topY, 0, hitY)
  laneHighlightGrad.addColorStop(0, 'rgba(56, 189, 248, 0.02)')
  laneHighlightGrad.addColorStop(0.35, 'rgba(56, 189, 248, 0.14)')
  laneHighlightGrad.addColorStop(1, 'rgba(34, 211, 238, 0.2)')
  ctx.fillStyle = laneHighlightGrad
  ctx.beginPath()
  ctx.moveTo(laneX(1, 0) - 6, topY)
  ctx.lineTo(laneX(4, 0) + 6, topY)
  ctx.lineTo(laneX(4, 1) + 12, hitY)
  ctx.lineTo(laneX(1, 1) - 12, hitY)
  ctx.closePath()
  ctx.fill()

  // Perspective Beat & Bar Grid Lines
  const startBeat = Math.floor(currentBeat)
  for (let b = startBeat; b <= startBeat + 5; b += 0.5) {
    const rel = (b - currentBeat) / lookAheadBeats
    if (rel < 0 || rel > 1) continue
    const persp = 1 - rel
    const y = topY + persp * (hitY - topY)
    const halfW = topHalfW + persp * (botHalfW - topHalfW)
    const isBarLine = Math.abs(b % BEATS_PER_BAR) < 0.001
    const isWholeBeat = Math.abs(b % 1) < 0.001

    ctx.strokeStyle = isBarLine
      ? 'rgba(125, 211, 252, 0.72)'
      : isWholeBeat
        ? 'rgba(56, 189, 248, 0.34)'
        : 'rgba(56, 189, 248, 0.12)'
    ctx.lineWidth = isBarLine ? 2 : isWholeBeat ? 1.2 : 0.9
    ctx.beginPath()
    ctx.moveTo(cx - halfW, y)
    ctx.lineTo(cx + halfW, y)
    ctx.stroke()
  }

  // 6 Converging Perspective String Lanes
  STRINGS.forEach((s, idx) => {
    const xTop = laneX(idx, 0)
    const xBot = laneX(idx, 1)
    const gauge = 2.0 - idx * 0.16
    ctx.strokeStyle = starPowerActive ? '#67e8f9' : s.color
    ctx.globalAlpha = 0.38
    ctx.lineWidth = Math.max(1, gauge)
    ctx.beginPath()
    ctx.moveTo(xTop, topY)
    ctx.lineTo(xBot, hitY)
    ctx.stroke()

    // Crisp bright center filament
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)'
    ctx.globalAlpha = 0.55
    ctx.lineWidth = 0.75
    ctx.beginPath()
    ctx.moveTo(xTop, topY)
    ctx.lineTo(xBot, hitY)
    ctx.stroke()
  })
  ctx.globalAlpha = 1

  // Dark stage horizon mist fade at top of runway (blends cleanly into concert sky!)
  const horizonFade = ctx.createLinearGradient(0, topY, 0, topY + 46)
  horizonFade.addColorStop(0, 'rgba(5, 11, 22, 0.95)')
  horizonFade.addColorStop(0.55, 'rgba(5, 11, 22, 0.45)')
  horizonFade.addColorStop(1, 'rgba(5, 11, 22, 0)')
  ctx.fillStyle = horizonFade
  ctx.fillRect(cx - runwayBotHalfW, topY, runwayBotHalfW * 2, 48)
  ctx.restore()

  // Glowing Neon Cyan Runway Outer Rails
  ctx.save()
  ctx.strokeStyle = starPowerActive ? '#ff8a4c' : '#38bdf8'
  ctx.shadowColor = starPowerActive ? '#ff6a1a' : '#22d3ee'
  ctx.shadowBlur = 12
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.moveTo(cx - topHalfW, topY)
  ctx.lineTo(cx - runwayBotHalfW, hitY)
  ctx.moveTo(cx + topHalfW, topY)
  ctx.lineTo(cx + runwayBotHalfW, hitY)
  ctx.stroke()
  ctx.restore()

  // Active Chord Tag at horizon + Measure Markers outside left rail
  const barIdx = Math.min(
    Math.max(0, exercise.totalBars - 1),
    Math.max(0, Math.floor(currentBeat / BEATS_PER_BAR)),
  )
  const activeChord = exercise.groove.chordProgression[barIdx] ?? exercise.groove.key
  ctx.save()
  ctx.fillStyle = '#e0f2fe'
  ctx.shadowColor = 'rgba(34, 211, 238, 0.85)'
  ctx.shadowBlur = 8
  ctx.font = '700 11.5px "JetBrains Mono", monospace'
  ctx.textAlign = 'center'
  ctx.fillText(activeChord, cx, topY - 7)
  ctx.restore()

  for (let b = startBeat; b <= startBeat + 5; b++) {
    if (b % BEATS_PER_BAR !== 0) continue
    const rel = (b - currentBeat) / lookAheadBeats
    if (rel < 0.08 || rel > 1) continue
    const persp = 1 - rel
    const y = topY + persp * (hitY - topY)
    const halfW = topHalfW + persp * (botHalfW - topHalfW)
    ctx.fillStyle = 'rgba(148, 163, 184, 0.88)'
    ctx.font = '600 10.5px "JetBrains Mono", monospace'
    ctx.textAlign = 'right'
    ctx.fillText(`M${b / BEATS_PER_BAR + 1}`, cx - halfW - 10, y + 4)
  }
  ctx.textAlign = 'left'

  // 4. Foreground 3D Guitar Neck, Headstock & Numbered Frets at Bottom Strike Zone
  const headstockW = w >= 340 ? Math.min(92, Math.max(54, w * 0.11)) : 0
  const neckLeft = Math.max(14 + headstockW, cx - runwayBotHalfW - 22)
  const neckRight = Math.min(w - 14, cx + runwayBotHalfW + 64)
  const neckW = Math.max(120, neckRight - neckLeft)
  const neckTopY = hitY - 12
  const neckBotY = botY - 14
  const neckH = neckBotY - neckTopY
  const fretCount = 12
  const fretW = neckW / fretCount

  ctx.save()

  // 4a. Electric Guitar Headstock attached cleanly to left of the bone nut
  if (headstockW > 0) {
    const hxRight = neckLeft + 1
    const hxLeft = neckLeft - headstockW

    ctx.save()
    const hsGrad = ctx.createLinearGradient(hxLeft, neckTopY - 20, hxRight, neckBotY)
    hsGrad.addColorStop(0, '#0b1120')
    hsGrad.addColorStop(0.5, '#1d161b')
    hsGrad.addColorStop(1, '#0c1220')

    ctx.beginPath()
    ctx.moveTo(hxRight, neckTopY)
    ctx.quadraticCurveTo(
      hxRight - headstockW * 0.16,
      neckTopY - 9,
      hxRight - headstockW * 0.34,
      neckTopY - 14,
    )
    ctx.lineTo(hxLeft + headstockW * 0.14, neckTopY - 22)
    ctx.quadraticCurveTo(hxLeft - 4, neckTopY - 21, hxLeft, neckTopY - 5)
    ctx.quadraticCurveTo(hxLeft + headstockW * 0.08, neckBotY - 1, hxLeft + headstockW * 0.32, neckBotY - 2)
    ctx.quadraticCurveTo(hxRight - headstockW * 0.24, neckBotY - 3, hxRight, neckBotY)
    ctx.closePath()

    ctx.fillStyle = hsGrad
    ctx.fill()
    ctx.strokeStyle = starPowerActive ? 'rgba(255, 138, 76, 0.72)' : 'rgba(56, 189, 248, 0.5)'
    ctx.lineWidth = 1.4
    ctx.stroke()

    // Subtle ember/obsidian sheen strip on headstock face
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(hxRight - 8, neckTopY - 3)
    ctx.lineTo(hxLeft + 14, neckTopY - 16)
    ctx.stroke()

    // 6 Chrome Tuning Pegs + Posts + Tapered Strings from Nut to Posts
    const tuningPosts: Array<{ postX: number; postY: number; nutY: number; strIdx: number }> = []
    for (let i = 0; i < 6; i++) {
      // Top-left peg = Low E (idx 0) .. nearest-nut peg = High e (idx 5)
      const t = i / 5
      const railX = hxLeft + headstockW * 0.17 + t * (headstockW * 0.68)
      const railY = neckTopY - 19 + t * 8.5

      // Tuning key shaft & machined chrome button sticking above rail
      ctx.strokeStyle = '#cbd5e1'
      ctx.lineWidth = 2.2
      ctx.beginPath()
      ctx.moveTo(railX, railY + 2)
      ctx.lineTo(railX - 1.5, railY - 7)
      ctx.stroke()

      const pegGrad = ctx.createLinearGradient(railX - 6, railY - 12, railX + 3, railY - 5)
      pegGrad.addColorStop(0, '#f8fafc')
      pegGrad.addColorStop(0.5, '#94a3b8')
      pegGrad.addColorStop(1, '#334155')
      ctx.fillStyle = pegGrad
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)'
      ctx.lineWidth = 0.9
      ctx.beginPath()
      ctx.roundRect(railX - 5.5, railY - 11.5, 8.5, 5.2, 2)
      ctx.fill()
      ctx.stroke()

      // Staggered post position inside headstock body
      const postX = railX
      const postY = neckTopY - 8 + t * (neckH * 0.56)
      // String mapping: idx 0 (Low E, bottom of neck) routes furthest up/left, idx 5 (High e, top) routes closest
      const nutY = neckTopY + 6 + ((5 - i) / 5) * (neckH - 12)
      tuningPosts.push({ postX, postY, nutY, strIdx: i })
    }

    // Tapered strings from nut into headstock tuning posts
    for (const p of tuningPosts) {
      const sInfo = STRINGS[p.strIdx]
      ctx.strokeStyle = starPowerActive ? '#22d3ee' : sInfo.color
      ctx.globalAlpha = 0.78
      ctx.lineWidth = 1.2 + p.strIdx * 0.08
      ctx.beginPath()
      ctx.moveTo(neckLeft, p.nutY)
      ctx.lineTo(p.postX, p.postY)
      ctx.stroke()
    }
    ctx.globalAlpha = 1

    // Chrome tuning post bushings on top of string wraps
    for (const p of tuningPosts) {
      ctx.fillStyle = '#1e293b'
      ctx.beginPath()
      ctx.arc(p.postX, p.postY, 3.6, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = '#e2e8f0'
      ctx.beginPath()
      ctx.arc(p.postX, p.postY, 2.0, 0, Math.PI * 2)
      ctx.fill()
    }

    // Mini Wicked emblem dot at headstock tip
    ctx.fillStyle = starPowerActive ? '#ff8a4c' : '#22d3ee'
    ctx.beginPath()
    ctx.arc(hxLeft + 8, neckTopY - 6, 2.1, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  // 4b. Foreground dark rosewood / obsidian fingerboard bar
  const fgNeckGrad = ctx.createLinearGradient(0, neckTopY, 0, neckBotY)
  fgNeckGrad.addColorStop(0, 'rgba(15, 23, 42, 0.94)')
  fgNeckGrad.addColorStop(0.45, 'rgba(30, 22, 18, 0.96)')
  fgNeckGrad.addColorStop(1, 'rgba(9, 13, 22, 0.98)')
  ctx.fillStyle = fgNeckGrad
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.roundRect(neckLeft, neckTopY, neckW, neckH, 6)
  ctx.fill()
  ctx.stroke()

  // Subtle pearloid/slate inlay markers on frets 3, 5, 7, 9, and double 12
  ctx.fillStyle = 'rgba(226, 232, 240, 0.16)'
  for (const inlayFret of [3, 5, 7, 9]) {
    const ix = neckLeft + (inlayFret - 0.5) * fretW
    ctx.beginPath()
    ctx.arc(ix, neckTopY + neckH * 0.5, 3, 0, Math.PI * 2)
    ctx.fill()
  }
  const i12x = neckLeft + 11.5 * fretW
  ctx.beginPath()
  ctx.arc(i12x, neckTopY + neckH * 0.3, 2.6, 0, Math.PI * 2)
  ctx.arc(i12x, neckTopY + neckH * 0.7, 2.6, 0, Math.PI * 2)
  ctx.fill()

  // Active hand-position highlight across zoneMinFret..zoneMaxFret
  const zoneX = neckLeft + (zoneMinFret - 1) * fretW
  const zoneWidth = (zoneMaxFret - zoneMinFret + 1) * fretW
  ctx.fillStyle = starPowerActive ? 'rgba(255, 106, 26, 0.16)' : 'rgba(34, 211, 238, 0.14)'
  ctx.fillRect(zoneX, neckTopY + 1, zoneWidth, neckH - 2)

  // Metallic vertical fret wires + bone nut + fret numbers along bottom edge
  for (let f = 0; f <= fretCount; f++) {
    const fx = neckLeft + f * fretW
    const isNut = f === 0
    ctx.strokeStyle = isNut ? '#f1f5f9' : 'rgba(203, 213, 225, 0.48)'
    ctx.lineWidth = isNut ? 3.5 : 1.35
    ctx.beginPath()
    ctx.moveTo(fx, neckTopY + 1)
    ctx.lineTo(fx, neckBotY - 1)
    ctx.stroke()

    if (f >= 1) {
      const fretCenterX = fx - fretW * 0.5
      const isTargetFret = target && target.fret === f
      const isInHandBox = f >= zoneMinFret && f <= zoneMaxFret
      ctx.fillStyle = isTargetFret
        ? '#fbbf24'
        : isInHandBox
          ? '#e2e8f0'
          : 'rgba(148, 163, 184, 0.6)'
      ctx.font = `${isTargetFret ? '700' : '600'} 10px "JetBrains Mono", monospace`
      ctx.textAlign = 'center'
      ctx.fillText(`${f}`, fretCenterX, botY - 2)
    }
  }

  // Six illuminated horizontal strings across the foreground neck
  STRINGS.forEach((s, idx) => {
    const sy = neckTopY + 6 + ((5 - idx) / 5) * (neckH - 12)
    const strColor = starPowerActive ? '#22d3ee' : s.color
    ctx.strokeStyle = strColor
    ctx.shadowColor = strColor
    ctx.shadowBlur = 4
    ctx.lineWidth = 1.6 + idx * 0.12
    ctx.beginPath()
    ctx.moveTo(neckLeft + 2, sy)
    ctx.lineTo(neckRight - 2, sy)
    ctx.stroke()
  })

  // Target note glowing fret marker on the foreground horizontal neck
  if (target && target.fret >= 1 && target.fret <= fretCount) {
    const tSIdx = stringIdx(target.string)
    const ty = neckTopY + 6 + ((5 - tSIdx) / 5) * (neckH - 12)
    const tx = neckLeft + (target.fret - 0.5) * fretW
    const tColor = starPowerActive ? '#22d3ee' : STRINGS[tSIdx].color
    ctx.fillStyle = tColor
    ctx.shadowColor = tColor
    ctx.shadowBlur = 10
    ctx.beginPath()
    ctx.roundRect(tx - 8, ty - 4.5, 16, 9, 3)
    ctx.fill()
  }
  ctx.restore()

  // 5. Glowing Beveled String Strike Receptors at hitY
  STRINGS.forEach((s, idx) => {
    const rx = laneX(idx, 1)
    const color = starPowerActive ? '#22d3ee' : s.color
    const isTargetLane = target && stringIdx(target.string) === idx

    ctx.save()
    ctx.shadowColor = color
    ctx.shadowBlur = isTargetLane ? 14 : 6
    ctx.fillStyle = 'rgba(6, 12, 24, 0.88)'
    ctx.beginPath()
    ctx.roundRect(rx - 17, hitY - 8, 34, 16, 4)
    ctx.fill()

    // Neon beveled frame
    ctx.strokeStyle = isTargetLane ? '#ffffff' : color
    ctx.lineWidth = isTargetLane ? 2.4 : 1.8
    ctx.beginPath()
    ctx.roundRect(rx - 17, hitY - 8, 34, 16, 4)
    ctx.stroke()

    ctx.fillStyle = '#f1f5f9'
    ctx.shadowBlur = 0
    ctx.font = '700 9.5px "JetBrains Mono", monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(s.short, rx, hitY + 0.5)
    ctx.restore()
  })

  // 6. Render Scrolling Beveled 3D Note Blocks, Laser Beams, Vibrato Ribbons, Bends & Open Bars
  for (const n of exercise.notes) {
    const nBeat = globalBeat(n)
    const isHit = hitIds.has(n.id)

    // Spawn hit sparks + strike flash on newly hit notes
    if (isHit && !seenHits.has(n.id)) {
      seenHits.add(n.id)
      const sIdx = stringIdx(n.string)
      const burstX = n.articulation === 'open' || n.fret === 0 ? cx : laneX(sIdx, 1)
      const burstColor = starPowerActive ? '#22d3ee' : STRINGS[sIdx].color
      hitFlashes.push({ x: burstX, life: 0, maxLife: 0.28, color: burstColor })
      for (let p = 0; p < 16; p++) {
        const angle = -Math.PI * 0.12 - Math.random() * Math.PI * 0.76
        const speed = 100 + Math.random() * 190
        sparks.push({
          x: burstX + (Math.random() - 0.5) * 12,
          y: hitY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: 0.35 + Math.random() * 0.24,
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
    const baseColor = starPowerActive ? '#22d3ee' : sInfo.color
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

    // Glowing Laser Sustain / Vibrato Ribbon / Bend Trajectory
    if (n.durationBeats > 0.35 && yStart > yEnd + 4) {
      ctx.save()
      const beamColor = nearTargetPitch ? '#10b981' : baseColor

      if (n.articulation === 'bend' && n.bendSemitones) {
        const bendDx = (18 + n.bendSemitones * 14) * (0.4 + 0.6 * perspStart)
        ctx.strokeStyle = beamColor
        ctx.shadowColor = beamColor
        ctx.shadowBlur = 14
        ctx.lineWidth = 5
        ctx.beginPath()
        ctx.moveTo(xStart, yStart)
        ctx.quadraticCurveTo(xStart + bendDx * 0.3, (yStart + yEnd) / 2, xEnd + bendDx, yEnd)
        ctx.stroke()

        if (perspStart > 0.2 && perspStart < 0.9) {
          const tipX = xEnd + bendDx
          ctx.shadowBlur = 0
          ctx.fillStyle = '#e2e8f0'
          ctx.font = '600 9.5px "JetBrains Mono", monospace'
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

        for (const phaseOffset of [0, 0.9]) {
          ctx.strokeStyle = phaseOffset === 0 ? beamColor : 'rgba(255, 255, 255, 0.62)'
          ctx.shadowColor = beamColor
          ctx.shadowBlur = phaseOffset === 0 ? 15 : 4
          ctx.lineWidth = phaseOffset === 0 ? 6 : 2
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
          ctx.fillStyle = '#cbd5e1'
          ctx.font = '600 9.5px "JetBrains Mono", monospace'
          ctx.fillText('vibrato', xStart + 18, (yStart + yEnd) / 2)
        }
      } else if (n.articulation === 'slide' && n.slideToFret !== undefined) {
        const slideOffset = (n.slideToFret >= n.fret ? 14 : -14) * (0.4 + 0.6 * perspStart)
        ctx.strokeStyle = beamColor
        ctx.shadowColor = beamColor
        ctx.shadowBlur = 14
        ctx.lineWidth = 5.5
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(xStart, yStart)
        ctx.lineTo(xEnd + slideOffset, yEnd)
        ctx.stroke()
      } else {
        // Glowing outer beam + bright core laser sustain (reference look)
        ctx.strokeStyle = beamColor
        ctx.shadowColor = beamColor
        ctx.shadowBlur = 16
        ctx.lineWidth = 5 + perspStart * 4
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(xStart, yStart)
        ctx.lineTo(xEnd, yEnd)
        ctx.stroke()

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'
        ctx.shadowBlur = 0
        ctx.lineWidth = 2 + perspStart * 1.2
        ctx.beginPath()
        ctx.moveTo(xStart, yStart)
        ctx.lineTo(xEnd, yEnd)
        ctx.stroke()
      }
      ctx.restore()
    }

    // Open-string full-width glowing bar
    if (n.articulation === 'open' || n.fret === 0) {
      const leftEdge = laneX(0, perspStart) - 16
      const rightEdge = laneX(5, perspStart) + 16
      const barH = 8 + perspStart * 4
      ctx.save()
      ctx.shadowColor = baseColor
      ctx.shadowBlur = 14
      ctx.fillStyle = isHit ? '#10b981' : baseColor
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.roundRect(leftEdge, yStart - barH / 2, rightEdge - leftEdge, barH, 4)
      ctx.fill()
      ctx.stroke()
      ctx.shadowBlur = 0
      ctx.fillStyle = '#060c18'
      ctx.font = `700 ${Math.round(9.5 + perspStart * 2)}px "JetBrains Mono", monospace`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(`OPEN ${sInfo.short}`, cx, yStart + 0.5)
      ctx.restore()
      continue
    }

    // 3D Beveled Neon Note Block (Rocksmith perspective style)
    const noteW = 24 + perspStart * 14
    const noteH = 11 + perspStart * 6
    const gemColor = isHit ? '#10b981' : nearTargetPitch ? '#34d399' : baseColor

    ctx.save()
    ctx.shadowColor = gemColor
    ctx.shadowBlur = isHit || nearTargetPitch ? 20 : 12

    // Outer 3D perspective trapezoidal/rounded tile
    const blockGrad = ctx.createLinearGradient(xStart, yStart - noteH / 2, xStart, yStart + noteH / 2)
    blockGrad.addColorStop(0, '#ffffff')
    blockGrad.addColorStop(0.2, gemColor)
    blockGrad.addColorStop(0.85, '#0b1628')
    blockGrad.addColorStop(1, '#040914')

    ctx.fillStyle = blockGrad
    ctx.strokeStyle = isHit ? '#a7f3d0' : '#f8fafc'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.roundRect(xStart - noteW / 2, yStart - noteH / 2, noteW, noteH, 4)
    ctx.fill()
    ctx.stroke()

    // Colored neon inner rim
    ctx.strokeStyle = gemColor
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.roundRect(xStart - noteW / 2 + 1.5, yStart - noteH / 2 + 1.5, noteW - 3, noteH - 3, 3)
    ctx.stroke()

    // HOPO top luminous bar
    if (n.articulation === 'hopo') {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(xStart - noteW * 0.34, yStart - noteH / 2 + 1.5, noteW * 0.68, 2.5)
    }

    // Star Power outer halo
    if (n.isStarPower && !isHit) {
      ctx.strokeStyle = '#38bdf8'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.roundRect(xStart - noteW / 2 - 4, yStart - noteH / 2 - 3, noteW + 8, noteH + 6, 6)
      ctx.stroke()
    }
    ctx.restore()

    // Crisp Fret / Slide / Bend Label inside 3D Block
    ctx.save()
    ctx.fillStyle = '#ffffff'
    ctx.shadowColor = 'rgba(0,0,0,0.9)'
    ctx.shadowBlur = 3
    ctx.font = `700 ${Math.round(10 + perspStart * 2.2)}px "JetBrains Mono", monospace`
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

  // 7. Update & Draw Strike Shockwaves & Hit Sparks
  for (let i = hitFlashes.length - 1; i >= 0; i--) {
    const fl = hitFlashes[i]
    fl.life += dt
    if (fl.life >= fl.maxLife) {
      hitFlashes.splice(i, 1)
      continue
    }
    const p = fl.life / fl.maxLife
    ctx.save()
    ctx.globalAlpha = (1 - p) * 0.85
    ctx.strokeStyle = fl.color
    ctx.shadowColor = fl.color
    ctx.shadowBlur = 14
    ctx.lineWidth = 2.5 * (1 - p)
    const rw = 34 + p * 26
    const rh = 16 + p * 12
    ctx.beginPath()
    ctx.roundRect(fl.x - rw / 2, hitY - rh / 2, rw, rh, 6)
    ctx.stroke()
    ctx.restore()
  }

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
    ctx.shadowColor = sp.color
    ctx.shadowBlur = 6
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(sp.x, sp.y)
    ctx.lineTo(sp.x - sp.vx * 0.028, sp.y - sp.vy * 0.028)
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
    let arenaLayer: HTMLCanvasElement | null = null
    const seenHits = new Set<string>()
    const sparks: Spark[] = []
    const hitFlashes: HitFlash[] = []
    let prevFrameMs = performance.now()
    let prevExerciseId = ''
    const reducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = window.devicePixelRatio || 1
      width = Math.max(1, rect.width)
      height = Math.max(1, rect.height)
      canvas.width = Math.max(1, Math.floor(width * dpr))
      canvas.height = Math.max(1, Math.floor(height * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      arenaLayer = renderStaticArenaLayer(width, height, dpr)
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
        drawHighway(
          ctx,
          width,
          height,
          st,
          nowMs,
          seenHits,
          sparks,
          hitFlashes,
          prevFrameMs,
          arenaLayer,
          reducedMotion,
        )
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
