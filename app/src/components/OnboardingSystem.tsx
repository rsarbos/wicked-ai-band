import { useEffect, useState } from 'react'
import {
  CONTEXTUAL_HINTS,
  MISSION_001_STRINGS,
  TOUR_STEPS,
} from '../onboarding/onboardingStore'
import type { TourStepConfig } from '../onboarding/onboardingStore'
import { STRINGS, stringIdx } from '../types/music'
import type { TunerSnapshot } from './AudioAndCasperPanel'

interface WelcomeOverlayProps {
  onStartSession: () => void
  onExploreFreely: () => void
}

export function WelcomeOverlay({ onStartSession, onExploreFreely }: WelcomeOverlayProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Wicked AI Band"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        background: 'rgba(15, 23, 42, 0.36)',
        backdropFilter: 'blur(5px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
      }}
    >
      <div
        style={{
          maxWidth: '480px',
          width: '100%',
          background: 'rgba(255, 255, 255, 0.97)',
          border: '1px solid rgba(15, 23, 42, 0.12)',
          borderRadius: '20px',
          padding: '28px 26px 24px',
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.22)',
          position: 'relative',
          color: '#0f172a',
        }}
      >
        <button
          type="button"
          onClick={onExploreFreely}
          style={{
            position: 'absolute',
            top: '16px',
            right: '16px',
            background: 'transparent',
            border: 'none',
            color: '#64748b',
            fontSize: '0.76rem',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          Skip
        </button>

        <div
          style={{
            fontSize: '0.7rem',
            fontWeight: 700,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: '#2563eb',
            marginBottom: '8px',
          }}
        >
          Interactive Guitar Studio
        </div>

        <h2
          style={{
            fontSize: '1.45rem',
            fontWeight: 700,
            letterSpacing: '-0.025em',
            marginBottom: '10px',
          }}
        >
          WELCOME TO WICKED AI BAND
        </h2>

        <p
          style={{
            fontSize: '0.94rem',
            lineHeight: 1.55,
            color: '#475569',
            marginBottom: '22px',
          }}
        >
          Your guitar journey starts here. Learn, play, experiment and develop your own musical
          language. Your band is ready.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
          <button
            type="button"
            className="btn btn-primary"
            style={{ padding: '10px 20px', fontSize: '0.86rem' }}
            onClick={onStartSession}
          >
            START MY FIRST SESSION
          </button>
          <button
            type="button"
            className="btn"
            style={{ padding: '10px 16px', fontSize: '0.84rem' }}
            onClick={onExploreFreely}
          >
            EXPLORE FREELY
          </button>
        </div>
      </div>
    </div>
  )
}

interface SpotlightRect {
  top: number
  left: number
  width: number
  height: number
}

interface GuidedTourSpotlightProps {
  stepIndex: number
  onNext: () => void
  onBack: () => void
  onSkip: () => void
  onStepAction: (step: TourStepConfig) => void
}

export function GuidedTourSpotlight({
  stepIndex,
  onNext,
  onBack,
  onSkip,
  onStepAction,
}: GuidedTourSpotlightProps) {
  const step = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0]
  const [rect, setRect] = useState<SpotlightRect | null>(null)
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }))

  useEffect(() => {
    const findTarget = () =>
      document.querySelector(`[data-tour="${step.targetId}"]`) as HTMLElement | null

    const target = findTarget()
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }

    const measure = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight })
      const el = findTarget()
      if (!el) {
        setRect(null)
        return
      }
      const r = el.getBoundingClientRect()
      const pad = 6
      setRect({
        top: Math.max(0, r.top - pad),
        left: Math.max(0, r.left - pad),
        width: Math.min(window.innerWidth, r.width + pad * 2),
        height: Math.min(window.innerHeight, r.height + pad * 2),
      })
    }

    measure()
    const t1 = window.setTimeout(measure, 180)
    const t2 = window.setTimeout(measure, 420)

    const observer = new ResizeObserver(measure)
    if (target) observer.observe(target)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)

    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
      observer.disconnect()
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [step.targetId])

  const isMobile = viewport.w < 720
  const cardWidth = isMobile ? Math.min(viewport.w - 24, 420) : 340

  // Position explanation card cleanly without covering the highlighted component
  let cardStyle: React.CSSProperties = {
    position: 'fixed',
    zIndex: 56,
    width: `${cardWidth}px`,
    background: 'rgba(255, 255, 255, 0.98)',
    border: '1px solid rgba(15, 23, 42, 0.14)',
    borderRadius: '16px',
    padding: '15px 16px',
    boxShadow: '0 20px 44px rgba(15, 23, 42, 0.22)',
    color: '#0f172a',
    transition: 'top 0.2s ease, left 0.2s ease',
  }

  if (isMobile || !rect) {
    const targetInLowerHalf = rect ? rect.top > viewport.h * 0.45 : false
    cardStyle = {
      ...cardStyle,
      left: '50%',
      transform: 'translateX(-50%)',
      ...(targetInLowerHalf ? { top: '12px' } : { bottom: '12px' }),
    }
  } else {
    const spaceBelow = viewport.h - (rect.top + rect.height)
    const spaceAbove = rect.top
    const placeBelow = spaceBelow >= 230 || spaceBelow >= spaceAbove
    const topPos = placeBelow
      ? Math.min(viewport.h - 235, rect.top + rect.height + 12)
      : Math.max(12, rect.top - 235)
    const leftPos = Math.max(
      12,
      Math.min(viewport.w - cardWidth - 12, rect.left + rect.width / 2 - cardWidth / 2),
    )
    cardStyle = {
      ...cardStyle,
      top: `${topPos}px`,
      left: `${leftPos}px`,
    }
  }

  const dimStyle: React.CSSProperties = {
    position: 'fixed',
    zIndex: 54,
    background: 'rgba(15, 23, 42, 0.54)',
    transition: 'all 0.2s ease',
  }

  const progressPct = ((stepIndex + 1) / TOUR_STEPS.length) * 100
  const isLast = stepIndex === TOUR_STEPS.length - 1

  return (
    <>
      {/* 4-panel spotlight dim mask so the highlighted target stays 100% interactive */}
      {rect ? (
        <>
          <div style={{ ...dimStyle, top: 0, left: 0, right: 0, height: `${rect.top}px` }} />
          <div
            style={{
              ...dimStyle,
              top: `${rect.top}px`,
              left: 0,
              width: `${rect.left}px`,
              height: `${rect.height}px`,
            }}
          />
          <div
            style={{
              ...dimStyle,
              top: `${rect.top}px`,
              left: `${rect.left + rect.width}px`,
              right: 0,
              height: `${rect.height}px`,
            }}
          />
          <div
            style={{
              ...dimStyle,
              top: `${rect.top + rect.height}px`,
              left: 0,
              right: 0,
              bottom: 0,
            }}
          />
          <div
            aria-hidden="true"
            style={{
              position: 'fixed',
              zIndex: 55,
              top: `${rect.top}px`,
              left: `${rect.left}px`,
              width: `${rect.width}px`,
              height: `${rect.height}px`,
              borderRadius: '14px',
              border: '2px solid #2563eb',
              boxShadow: '0 0 0 4px rgba(37, 99, 235, 0.2)',
              pointerEvents: 'none',
              transition: 'all 0.2s ease',
            }}
          />
        </>
      ) : (
        <div style={{ ...dimStyle, inset: 0 }} />
      )}

      {/* Contextual Tour Card */}
      <aside style={cardStyle} role="dialog" aria-label={step.title}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '6px',
          }}
        >
          <span
            style={{
              fontSize: '0.67rem',
              fontWeight: 700,
              letterSpacing: '0.07em',
              color: '#2563eb',
              textTransform: 'uppercase',
            }}
          >
            {step.title}
          </span>
          <span style={{ fontSize: '0.72rem', color: '#64748b', fontVariantNumeric: 'tabular-nums' }}>
            {stepIndex + 1} / {TOUR_STEPS.length}
          </span>
        </div>

        <div
          style={{
            height: '3px',
            width: '100%',
            background: 'rgba(15, 23, 42, 0.08)',
            borderRadius: '999px',
            overflow: 'hidden',
            marginBottom: '10px',
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${progressPct}%`,
              background: '#2563eb',
              transition: 'width 0.2s ease',
            }}
          />
        </div>

        <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '5px' }}>{step.headline}</h3>
        <p style={{ fontSize: '0.82rem', color: '#334155', lineHeight: 1.48, marginBottom: '6px' }}>
          {step.body}
        </p>
        <p style={{ fontSize: '0.75rem', color: '#64748b', lineHeight: 1.42, marginBottom: '12px' }}>
          {step.detail}
        </p>

        {step.actionLabel && (
          <button
            type="button"
            className="chip"
            onClick={() => onStepAction(step)}
            style={{
              marginBottom: '12px',
              borderColor: '#3b82f6',
              color: '#1d4ed8',
              background: 'rgba(37, 99, 235, 0.07)',
              fontWeight: 600,
              width: '100%',
              textAlign: 'left',
            }}
          >
            {step.actionLabel}
          </button>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={onSkip}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#64748b',
              fontSize: '0.76rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Skip Tour
          </button>

          <div style={{ display: 'flex', gap: '6px' }}>
            {stepIndex > 0 && (
              <button
                type="button"
                className="btn"
                style={{ padding: '6px 12px', fontSize: '0.76rem' }}
                onClick={onBack}
              >
                Back
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: '6px 14px', fontSize: '0.76rem' }}
              onClick={onNext}
            >
              {isLast ? 'Mission 001 →' : 'Next'}
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}

interface Mission001PanelProps {
  currentStringIdx: number
  completedStrings: Array<'audio' | 'manual' | null>
  isAudioConnected: boolean
  tuner: TunerSnapshot
  detectionStatus: 'listening' | 'matched' | 'idle'
  onConnectAudio: () => void
  onHearTone: (midi: number) => void
  onManualAdvance: () => void
  onFinishToAcademy: () => void
  onReplayMission: () => void
  onExitMission: () => void
}

export function Mission001Panel({
  currentStringIdx,
  completedStrings,
  isAudioConnected,
  tuner,
  detectionStatus,
  onConnectAudio,
  onHearTone,
  onManualAdvance,
  onFinishToAcademy,
  onReplayMission,
  onExitMission,
}: Mission001PanelProps) {
  const isFinished = currentStringIdx >= MISSION_001_STRINGS.length
  const currentTarget = !isFinished ? MISSION_001_STRINGS[currentStringIdx] : null
  const audioVerifiedCount = completedStrings.filter((s) => s === 'audio').length
  const manualCount = completedStrings.filter((s) => s === 'manual').length

  return (
    <section
      className="panel"
      aria-label="Mission 001 — Meet Your Guitar"
      style={{
        borderColor: 'rgba(37, 99, 235, 0.35)',
        background: 'linear-gradient(180deg, rgba(255,255,255,0.96) 0%, rgba(239,246,255,0.92) 100%)',
      }}
    >
      <div className="panel-header" style={{ marginBottom: '8px' }}>
        <div>
          <div
            style={{
              fontSize: '0.68rem',
              fontWeight: 700,
              letterSpacing: '0.08em',
              color: '#2563eb',
              textTransform: 'uppercase',
            }}
          >
            First Guided Exercise · {Math.min(currentStringIdx + 1, 6)} / 6 Strings
          </div>
          <div className="panel-title" style={{ fontSize: '1rem' }}>
            MISSION 001 — MEET YOUR GUITAR
          </div>
        </div>
        <button type="button" className="chip" onClick={onExitMission}>
          Exit Mission
        </button>
      </div>

      {/* 6 Open String Progress Pills */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(95px, 1fr))', gap: '6px', marginBottom: '12px' }}>
        {MISSION_001_STRINGS.map((item, idx) => {
          const status = completedStrings[idx]
          const isCurrent = idx === currentStringIdx
          const color = STRINGS[stringIdx(item.string)].color
          return (
            <div
              key={item.string}
              style={{
                padding: '7px 9px',
                borderRadius: '10px',
                background: isCurrent ? '#ffffff' : status ? 'rgba(5, 150, 105, 0.08)' : '#f8fafc',
                border: isCurrent
                  ? `2px solid ${color}`
                  : status
                    ? '1px solid rgba(5, 150, 105, 0.35)'
                    : '1px solid rgba(15, 23, 42, 0.08)',
                boxShadow: isCurrent ? `0 0 12px ${color}33` : 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: '0.76rem',
              }}
            >
              <div>
                <div style={{ fontWeight: 700, color: '#0f172a' }}>{item.short}</div>
                <div style={{ fontSize: '0.68rem', color: '#64748b' }}>{item.hz} Hz</div>
              </div>
              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: status ? '#059669' : '#64748b' }}>
                {status === 'audio' ? '✓ Mic' : status === 'manual' ? '✓ Man' : isCurrent ? 'Now' : '·'}
              </span>
            </div>
          )
        })}
      </div>

      {isFinished ? (
        <div
          style={{
            background: '#ffffff',
            border: '1px solid rgba(5, 150, 105, 0.35)',
            borderRadius: '12px',
            padding: '14px 16px',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <div>
            <div style={{ fontSize: '0.96rem', fontWeight: 700, color: '#059669' }}>
              ✓ Mission 001 Complete
            </div>
            <div style={{ fontSize: '0.88rem', color: '#0f172a', marginTop: '2px' }}>
              Your guitar is no longer a mystery. You have just completed your first exercise.
            </div>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '3px' }}>
              Audio verified: {audioVerifiedCount}/6 · Manual practice: {manualCount}/6
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={onReplayMission}>
              Replay Mission
            </button>
            <button type="button" className="btn btn-primary" onClick={onFinishToAcademy}>
              Continue to Academy →
            </button>
          </div>
        </div>
      ) : (
        currentTarget && (
          <div
            style={{
              background: '#ffffff',
              border: '1px solid rgba(15, 23, 42, 0.1)',
              borderRadius: '12px',
              padding: '12px 14px',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '12px',
            }}
          >
            <div>
              <div style={{ fontSize: '0.96rem', fontWeight: 700, color: '#0f172a' }}>
                Play: {currentTarget.label} ({currentTarget.noteName} · {currentTarget.hz} Hz)
              </div>
              <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: '3px' }}>
                {detectionStatus === 'matched' ? (
                  <span style={{ color: '#059669', fontWeight: 700 }}>
                    ✓ {currentTarget.noteName} recognized! Advancing to next string...
                  </span>
                ) : isAudioConnected ? (
                  <span>
                    Listening live —{' '}
                    {tuner.active
                      ? `Heard ${tuner.noteLabel} (${tuner.hz.toFixed(1)} Hz)`
                      : 'Pluck the open string cleanly'}
                  </span>
                ) : (
                  <span>
                    Audio recognition unavailable (input disconnected). Connect your guitar or use
                    manual practice.
                  </span>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {!isAudioConnected && (
                <button type="button" className="btn btn-primary" onClick={onConnectAudio}>
                  Connect Guitar / Mic
                </button>
              )}
              <button
                type="button"
                className="btn"
                onClick={() => onHearTone(currentTarget.midi)}
              >
                Hear {currentTarget.noteName}
              </button>
              <button
                type="button"
                className="btn"
                onClick={onManualAdvance}
                title="Advance manually without claiming live audio recognition"
              >
                Practice Manually →
              </button>
            </div>
          </div>
        )
      )}
    </section>
  )
}

interface ContextualHintToastProps {
  hintId: string | null
  onDismiss: (hintId: string) => void
}

export function ContextualHintToast({ hintId, onDismiss }: ContextualHintToastProps) {
  if (!hintId) return null
  const hint = CONTEXTUAL_HINTS[hintId]
  if (!hint) return null

  return (
    <aside
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        right: '16px',
        bottom: '16px',
        zIndex: 50,
        maxWidth: '320px',
        background: 'rgba(255, 255, 255, 0.97)',
        border: '1px solid rgba(37, 99, 235, 0.35)',
        borderRadius: '14px',
        padding: '12px 14px',
        boxShadow: '0 12px 30px rgba(15, 23, 42, 0.16)',
        color: '#0f172a',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '8px',
          marginBottom: '4px',
        }}
      >
        <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#2563eb' }}>
          {hint.title}
        </span>
        <button
          type="button"
          className="chip"
          style={{ padding: '2px 8px', fontSize: '0.68rem' }}
          onClick={() => onDismiss(hintId)}
        >
          Got it
        </button>
      </div>
      <p style={{ fontSize: '0.78rem', color: '#475569', lineHeight: 1.45 }}>{hint.body}</p>
    </aside>
  )
}
