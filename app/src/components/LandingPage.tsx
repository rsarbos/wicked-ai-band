import { useCallback, useEffect, useRef, useState } from 'react'
import { loadRecordings } from '../audio/recordings'
import { triggerBandStep } from '../audio/backingSynth'
import { generateDynamicExercise } from '../ghost/exerciseGenerator'
import { parseGhostIntent } from '../ghost/intentEngine'
import { DEFAULT_PRESET, PRESETS, PRESET_BACKING } from '../presets'
import type { BackingData, Exercise, GameState } from '../types/music'
import { BEATS_PER_BAR, totalBeats } from '../types/music'
import { AcademySlide } from './landing/AcademySlide'
import { ComparisonSlide } from './landing/ComparisonSlide'
import { GhostSlide } from './landing/GhostSlide'
import { HeroSlide } from './landing/HeroSlide'
import { LandingNav } from './landing/LandingNav'
import { RoadmapSlide } from './landing/RoadmapSlide'
import { SlideDeckBar } from './landing/SlideDeckBar'
import type { LaunchStudioPayload } from './landing/landingData'
import { PREVIEW_STEMS, SLIDES, createPreviewState } from './landing/landingData'

export type { LaunchStudioPayload }

interface LandingPageProps {
  onLaunchStudio: (payload: LaunchStudioPayload) => void
  masteredCount: number
}

export function LandingPage({ onLaunchStudio, masteredCount }: LandingPageProps) {
  const [activeSlide, setActiveSlide] = useState(0)
  const [activePresetId, setActivePresetId] = useState<string>(DEFAULT_PRESET)
  const [previewExercise, setPreviewExercise] = useState<Exercise>(() => PRESETS[DEFAULT_PRESET])
  const [previewBacking, setPreviewBacking] = useState<BackingData>(
    () => PRESET_BACKING[DEFAULT_PRESET],
  )
  const [previewVisualRunning, setPreviewVisualRunning] = useState(() =>
    typeof window === 'undefined'
      ? true
      : !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  )
  const [previewAudioOn, setPreviewAudioOn] = useState(false)
  const [previewBarLabel, setPreviewBarLabel] = useState('Bar 1 / 4 · Am7')

  const [ghostPrompt, setGhostPrompt] = useState('')
  const [ghostReply, setGhostReply] = useState(
    'Ask for any key, feel, or tempo—Ghost writes a 4-bar riff, chord progression, and live backing chart in seconds.',
  )
  const [hasCustomGhostChart, setHasCustomGhostChart] = useState(false)

  const previewStateRef = useRef<GameState>(
    createPreviewState(PRESETS[DEFAULT_PRESET], PRESET_BACKING[DEFAULT_PRESET]),
  )
  const audioCtxRef = useRef<AudioContext | null>(null)
  const previewAudioOnRef = useRef(false)
  const previewVisualRunningRef = useRef(previewVisualRunning)
  const touchStartXRef = useRef<number | null>(null)

  useEffect(() => {
    previewAudioOnRef.current = previewAudioOn
  }, [previewAudioOn])

  useEffect(() => {
    previewVisualRunningRef.current = previewVisualRunning
  }, [previewVisualRunning])

  const goToSlide = useCallback((index: number) => {
    setActiveSlide(Math.max(0, Math.min(SLIDES.length - 1, index)))
  }, [])

  // Keyboard arrow navigation between lateral feature screens
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.key === 'ArrowRight') {
        setActiveSlide((prev) => Math.min(SLIDES.length - 1, prev + 1))
      } else if (e.key === 'ArrowLeft') {
        setActiveSlide((prev) => Math.max(0, prev - 1))
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const loadPreviewSession = useCallback((nextEx: Exercise, nextBack: BackingData) => {
    const s = previewStateRef.current
    s.exercise = nextEx
    s.backing = nextBack
    s.currentBeat = 0
    s.lastSynthStep = -1
    s.hitIds.clear()
    s.vibratoBonusIds.clear()
    setPreviewExercise(nextEx)
    setPreviewBacking(nextBack)
  }, [])

  const handleSelectPreset = useCallback(
    (id: keyof typeof PRESETS) => {
      setActivePresetId(id)
      setHasCustomGhostChart(false)
      loadPreviewSession(PRESETS[id], PRESET_BACKING[id])
    },
    [loadPreviewSession],
  )

  const handleTogglePreviewAudio = useCallback(() => {
    if (!previewAudioOn) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!audioCtxRef.current) {
        audioCtxRef.current = new Ctx()
        void loadRecordings(audioCtxRef.current)
      }
      if (audioCtxRef.current.state === 'suspended') {
        void audioCtxRef.current.resume()
      }
      setPreviewVisualRunning(true)
      setPreviewAudioOn(true)
    } else {
      setPreviewAudioOn(false)
    }
  }, [previewAudioOn])

  useEffect(() => {
    let rafId = 0
    const tick = (nowMs: number) => {
      const s = previewStateRef.current
      const dtSec = Math.min(0.1, Math.max(0, (nowMs - s.lastFrameTime) / 1000))
      s.lastFrameTime = nowMs

      if (previewVisualRunningRef.current) {
        const beatsPerSec = s.exercise.groove.tempoBpm / 60
        s.currentBeat += beatsPerSec * dtSec
        const maxB = totalBeats(s.exercise)
        if (s.currentBeat >= maxB) {
          s.currentBeat = 0
          s.lastSynthStep = -1
          s.hitIds.clear()
        }

        for (const n of s.exercise.notes) {
          const nb = (n.bar - 1) * BEATS_PER_BAR + (n.beat - 1)
          if (nb <= s.currentBeat && !s.hitIds.has(n.id)) {
            s.hitIds.add(n.id)
          }
        }

        if (previewAudioOnRef.current && audioCtxRef.current) {
          const step = Math.floor(s.currentBeat * 4)
          if (step !== s.lastSynthStep) {
            s.lastSynthStep = step
            triggerBandStep(
              audioCtxRef.current,
              step,
              s.backing,
              PREVIEW_STEMS,
              s.exercise.groove.style,
              s.exercise.groove.tempoBpm,
              s.currentBeat,
            )
          }
        }
      }

      const barNum = Math.min(
        s.exercise.totalBars,
        Math.floor(s.currentBeat / BEATS_PER_BAR) + 1,
      )
      const chord = s.exercise.groove.chordProgression[barNum - 1] ?? s.exercise.groove.key
      const nextLabel = `Bar ${barNum} / ${s.exercise.totalBars} · ${chord}`
      setPreviewBarLabel((prev) => (prev === nextLabel ? prev : nextLabel))

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(rafId)
      if (audioCtxRef.current && audioCtxRef.current.state === 'running') {
        void audioCtxRef.current.suspend()
      }
    }
  }, [])

  const handlePreviewScrub = useCallback((beat: number) => {
    const s = previewStateRef.current
    s.currentBeat = beat
    s.lastSynthStep = -1
    s.hitIds.clear()
  }, [])

  const runGhostDemo = useCallback(
    (rawPrompt: string) => {
      const trimmed = rawPrompt.trim()
      if (!trimmed) return
      const actions = parseGhostIntent(trimmed, previewStateRef.current.exercise.groove.tempoBpm)
      for (const action of actions) {
        if (action.type === 'generate_exercise') {
          const { exercise: nextEx, backing: nextBack } = generateDynamicExercise(action.request)
          loadPreviewSession(nextEx, nextBack)
          setActivePresetId('custom')
          setHasCustomGhostChart(true)
          setGhostReply(action.reply)
        } else if (action.type === 'load_preset') {
          loadPreviewSession(PRESETS[action.presetId], PRESET_BACKING[action.presetId])
          setActivePresetId(action.presetId)
          setHasCustomGhostChart(true)
          setGhostReply(action.reply)
        } else if (action.type === 'transport_control' && action.tempoBpm !== undefined) {
          const clamped = Math.max(50, Math.min(140, action.tempoBpm))
          previewStateRef.current.exercise.groove.tempoBpm = clamped
          setPreviewExercise((prev) => ({
            ...prev,
            groove: { ...prev.groove, tempoBpm: clamped },
          }))
          setGhostReply(action.reply)
        } else {
          setGhostReply(action.reply)
        }
      }
    },
    [loadPreviewSession],
  )

  return (
    <div className="landing-root flex h-dvh flex-col overflow-hidden bg-[var(--bg)] text-[var(--text)]">
      <LandingNav
        activeSlide={activeSlide}
        onSelectSlide={goToSlide}
        onLaunchStudio={onLaunchStudio}
      />

      {/* Lateral Slide Viewport (1 Screen Per Feature) */}
      <main
        className="relative flex-1 min-h-0 overflow-hidden"
        onTouchStart={(e) => {
          touchStartXRef.current = e.touches[0]?.clientX ?? null
        }}
        onTouchEnd={(e) => {
          if (touchStartXRef.current === null) return
          const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current
          const delta = endX - touchStartXRef.current
          touchStartXRef.current = null
          if (delta < -50) goToSlide(activeSlide + 1)
          if (delta > 50) goToSlide(activeSlide - 1)
        }}
      >
        <div
          className="landing-slide-track flex h-full"
          style={{ transform: `translateX(-${activeSlide * 100}%)` }}
        >
          <HeroSlide
            previewExercise={previewExercise}
            previewBarLabel={previewBarLabel}
            previewVisualRunning={previewVisualRunning}
            previewAudioOn={previewAudioOn}
            activePresetId={activePresetId}
            hasCustomGhostChart={hasCustomGhostChart}
            previewStateRef={previewStateRef}
            onLaunchStudio={onLaunchStudio}
            onSelectSlide={goToSlide}
            onToggleVisualRunning={() => setPreviewVisualRunning((v) => !v)}
            onTogglePreviewAudio={handleTogglePreviewAudio}
            onSelectPreset={handleSelectPreset}
            onPreviewScrub={handlePreviewScrub}
          />

          <ComparisonSlide onLaunchStudio={onLaunchStudio} />

          <GhostSlide
            ghostPrompt={ghostPrompt}
            ghostReply={ghostReply}
            previewExercise={previewExercise}
            previewBacking={previewBacking}
            onGhostPromptChange={setGhostPrompt}
            onRunGhostDemo={runGhostDemo}
            onSelectSlide={goToSlide}
            onLaunchStudio={onLaunchStudio}
          />

          <AcademySlide masteredCount={masteredCount} onLaunchStudio={onLaunchStudio} />

          <RoadmapSlide onLaunchStudio={onLaunchStudio} />
        </div>
      </main>

      <SlideDeckBar activeSlide={activeSlide} onSelectSlide={goToSlide} />
    </div>
  )
}
