/**
 * Supply a real positive guitarist count when live telemetry/analytics are wired.
 * When null (or <= 0), the hero social proof line renders nothing.
 */
export const HERO_SOCIAL_PROOF_COUNT: number | null = null

export interface HeroWordToken {
  word: string
  trailing?: string
  emberGradient: boolean
}

export const HERO_HEADLINE_WORDS: readonly HeroWordToken[] = [
  { word: 'Stop', emberGradient: false },
  { word: 'practicing', emberGradient: false },
  { word: 'to', emberGradient: false },
  { word: 'a', emberGradient: false },
  { word: 'click.', emberGradient: false },
  { word: 'Play', emberGradient: false },
  { word: 'with', emberGradient: false },
  { word: 'an', emberGradient: false },
  { word: 'AI', emberGradient: true },
  { word: 'band', emberGradient: true },
  { word: 'director', trailing: '.', emberGradient: true },
]

export interface HeroStatsSnapshot {
  freqRangeLabel: string
  latencyLabel: string
  installLabel: string
}

export function interpolateHeroStats(progress: number): HeroStatsSnapshot {
  const clamped = Math.max(0, Math.min(1, progress))
  const eased = 1 - Math.pow(1 - clamped, 3)
  const lowHz = Math.round(70 * eased)
  const highHz = Math.round(950 * eased)
  const latencyMs = Math.round(80 * eased)
  return {
    freqRangeLabel: `${lowHz}–${highHz} Hz`,
    latencyLabel: `0–${latencyMs} ms`,
    installLabel: '$0 install',
  }
}

export function formatSocialProof(count: number | null): string | null {
  if (count === null || !Number.isFinite(count) || count <= 0) {
    return null
  }
  return `${Math.floor(count).toLocaleString('en-US')} guitarists jamming right now`
}

export function computeCursorTilt(
  normX: number,
  normY: number,
  maxDeg = 2,
): { rotateX: number; rotateY: number } {
  const cx = Math.max(-1, Math.min(1, Number.isFinite(normX) ? normX : 0))
  const cy = Math.max(-1, Math.min(1, Number.isFinite(normY) ? normY : 0))
  return {
    rotateX: Number((-cy * maxDeg).toFixed(3)),
    rotateY: Number((cx * maxDeg).toFixed(3)),
  }
}
