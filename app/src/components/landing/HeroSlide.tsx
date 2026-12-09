import type { CSSProperties, RefObject } from 'react'
import { useEffect, useRef, useState } from 'react'
import { PRESETS } from '../../presets'
import type { Exercise, GameState } from '../../types/music'
import { HighwayCanvas } from '../HighwayCanvas'
import { StringDivider } from './StringDivider'
import {
  HERO_HEADLINE_WORDS,
  HERO_SOCIAL_PROOF_COUNT,
  computeCursorTilt,
  formatSocialProof,
  interpolateHeroStats,
} from './heroLogic'
import type { LaunchStudioPayload } from './landingData'
import { SLIDES } from './landingData'

interface HeroSlideProps {
  previewExercise: Exercise
  previewBarLabel: string
  previewVisualRunning: boolean
  previewAudioOn: boolean
  activePresetId: string
  hasCustomGhostChart: boolean
  previewStateRef: RefObject<GameState>
  onLaunchStudio: (payload: LaunchStudioPayload) => void
  onSelectSlide: (index: number) => void
  onToggleVisualRunning: () => void
  onTogglePreviewAudio: () => void
  onSelectPreset: (id: keyof typeof PRESETS) => void
  onPreviewScrub: (beat: number) => void
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

export function HeroSlide({
  previewExercise,
  previewBarLabel,
  previewStateRef,
  onLaunchStudio,
  onSelectSlide,
}: HeroSlideProps) {
  const statsContainerRef = useRef<HTMLDivElement>(null)
  const hasCountedRef = useRef(false)
  const [stats, setStats] = useState(() =>
    interpolateHeroStats(prefersReducedMotion() ? 1 : 0),
  )
  const [cursorTilt, setCursorTilt] = useState({ rotateX: 0, rotateY: 0 })

  useEffect(() => {
    const el = statsContainerRef.current
    if (!el || hasCountedRef.current) return
    if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
      hasCountedRef.current = true
      return
    }

    let rafId = 0
    const durationMs = 850

    const startCountUp = () => {
      if (hasCountedRef.current) return
      hasCountedRef.current = true
      const startedAt = performance.now()
      const step = (now: number) => {
        const progress = Math.min(1, (now - startedAt) / durationMs)
        setStats(interpolateHeroStats(progress))
        if (progress < 1) {
          rafId = requestAnimationFrame(step)
        }
      }
      rafId = requestAnimationFrame(step)
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect()
          startCountUp()
        }
      },
      { threshold: 0.25 },
    )

    observer.observe(el)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(rafId)
    }
  }, [])

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (prefersReducedMotion()) return
    if (typeof window === 'undefined') return
    if (window.innerWidth < 1024) return
    if (!window.matchMedia?.('(pointer: fine)').matches) return

    const rect = e.currentTarget.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const normX = ((e.clientX - rect.left) / rect.width) * 2 - 1
    const normY = ((e.clientY - rect.top) / rect.height) * 2 - 1
    setCursorTilt(computeCursorTilt(normX, normY, 2))
  }

  const handleMouseLeave = () => {
    if (cursorTilt.rotateX !== 0 || cursorTilt.rotateY !== 0) {
      setCursorTilt({ rotateX: 0, rotateY: 0 })
    }
  }

  const stageTiltStyle = {
    '--hero-tilt-x': `${cursorTilt.rotateX}deg`,
    '--hero-tilt-y': `${cursorTilt.rotateY}deg`,
  } as CSSProperties

  const socialProofText = formatSocialProof(HERO_SOCIAL_PROOF_COUNT)

  return (
    <section
      aria-label="3D Guitar Highway Showcase"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="h-full min-h-[calc(100dvh-var(--landing-nav-h)-var(--landing-bar-h))] w-full shrink-0 overflow-y-auto overflow-x-hidden bg-[var(--bg)]"
    >
      <div className="mx-auto flex min-h-full w-full max-w-[1240px] flex-col px-6 py-5 lg:py-6">
        <div className="my-auto grid w-full grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
          <div className="relative z-10 flex flex-col gap-5 lg:col-span-5">
            <div className="landing-eyebrow flex flex-wrap items-center gap-2">
              <span>01. Live 3D Neck</span>
              <span aria-hidden="true">·</span>
              <span>Zero Install</span>
              <span aria-hidden="true">·</span>
              <span>Amp or Mic</span>
            </div>

            <h1 className="landing-h1">
              {HERO_HEADLINE_WORDS.map((token, idx) => (
                <span key={`${token.word}-${idx}`}>
                  <span
                    className={`hero-word ${
                      token.emberGradient ? 'landing-ember-gradient' : ''
                    }`}
                    style={{ animationDelay: `${idx * 60}ms` }}
                  >
                    {token.word}
                    {token.trailing && (
                      <span className="text-[var(--text)]">{token.trailing}</span>
                    )}
                  </span>
                  {idx < HERO_HEADLINE_WORDS.length - 1 ? ' ' : ''}
                </span>
              ))}
            </h1>

            <p className="max-w-md text-base leading-relaxed text-[var(--muted)]">
              Plug in. Get a band. Beginners lock in fast, intermediates break box ruts, and
              lead players direct stems by voice.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onLaunchStudio({ startMode: 'mission001' })}
                className="landing-btn-primary hero-cta-glow px-6 py-3 text-sm"
              >
                Play free in 10 seconds
              </button>
              <button
                type="button"
                onClick={() => onSelectSlide(SLIDES.length - 1)}
                className="landing-btn-secondary px-5 py-3 text-sm"
              >
                Get Founders Pass
              </button>
            </div>

            <p className="text-xs font-medium text-[var(--muted)]">
              No download <span aria-hidden="true">·</span> Any USB amp or laptop mic{' '}
              <span aria-hidden="true">·</span> Chrome / Edge
            </p>

            {socialProofText && (
              <p className="text-xs font-medium text-[var(--text)]">{socialProofText}</p>
            )}

            <StringDivider />

            <div ref={statsContainerRef} className="grid grid-cols-3 gap-4 pt-1">
              <div>
                <div className="font-mono-tabular text-lg font-bold text-[var(--text)]">
                  {stats.freqRangeLabel}
                </div>
                <div className="text-xs text-[var(--muted)]">Bends &amp; vibrato</div>
              </div>
              <div>
                <div className="font-mono-tabular text-lg font-bold text-[var(--text)]">
                  {stats.latencyLabel}
                </div>
                <div className="text-xs text-[var(--muted)]">Amp or mic sync</div>
              </div>
              <div>
                <div className="font-mono-tabular text-lg font-bold text-[var(--text)]">
                  {stats.installLabel}
                </div>
                <div className="text-xs text-[var(--muted)]">Zero bloat</div>
              </div>
            </div>
          </div>

          {/* Right Highway Preview Stage (scaled ~130%, bleeding right, tilted on desktop) */}
          <div className="relative flex items-center justify-center lg:col-span-7 lg:justify-start">
            <div className="hero-highway-enter w-full">
              <div className="hero-highway-stage" style={stageTiltStyle}>
                <div className="hero-strike-glow" aria-hidden="true" />
                <div className="landing-card relative z-10 rounded-2xl p-3.5">
                  <div className="mb-2.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-display text-sm font-semibold text-[var(--text)]">
                        {previewExercise.title}
                      </div>
                      <div className="font-mono-tabular text-xs text-[var(--muted)]">
                        {previewBarLabel} · {previewExercise.groove.tempoBpm} BPM ·{' '}
                        {previewExercise.groove.key}{' '}
                        {previewExercise.groove.mode.replace('_', ' ')}
                      </div>
                    </div>
                  </div>

                  <div className="landing-stage-canvas-frame relative overflow-hidden rounded-xl px-2 pt-1">
                    <HighwayCanvas stateRef={previewStateRef} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
