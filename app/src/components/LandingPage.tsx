import { useCallback, useEffect, useRef, useState } from 'react'
import { ACADEMY_LESSONS, ACADEMY_TRACKS } from '../academy/curriculum'
import { triggerSynthStep } from '../audio/backingSynth'
import { generateDynamicExercise } from '../ghost/exerciseGenerator'
import { parseGhostIntent } from '../ghost/intentEngine'
import { DEFAULT_PRESET, PRESETS, PRESET_BACKING } from '../presets'
import type { BackingData, Exercise, GameState, StemMixer } from '../types/music'
import { BEATS_PER_BAR, STRINGS, stringIdx, totalBeats } from '../types/music'
import { FretboardRadar } from './FretboardRadar'
import { HighwayCanvas } from './HighwayCanvas'
import { PreVizMap } from './PreVizMap'

export interface LaunchStudioPayload {
  startMode: 'free' | 'tour' | 'mission001' | 'academy'
  exercise?: Exercise
  backing?: BackingData
}

interface LandingPageProps {
  onLaunchStudio: (payload: LaunchStudioPayload) => void
  masteredCount: number
}

const SLIDES = [
  { id: 'highway', num: '01', label: 'Highway', title: '3D Guitar Highway' },
  { id: 'rocksmith', num: '02', label: 'Vs Rocksmith', title: 'Why Wicked Wins' },
  { id: 'ghost', num: '03', label: 'Ghost AI', title: 'Ghost Band Director' },
  { id: 'academy', num: '04', label: 'Academy', title: 'Academy & Mission 001' },
  { id: 'roadmap', num: '05', label: 'Coming Soon', title: 'GPU Add-Ons & Waitlist' },
] as const

const PREVIEW_PRESETS: Array<{ id: keyof typeof PRESETS; label: string }> = [
  { id: 'adorian', label: 'A Dorian Groove' },
  { id: 'banchor', label: 'Blues Shuffle' },
  { id: 'gbass', label: 'G Bass Pocket' },
  { id: 'elydian', label: 'E Lydian Shimmer' },
]

const GHOST_DEMO_PROMPTS = [
  'Ghost, give me a blues shuffle in A at 75 BPM',
  'Play a bass rhythm in G at 85 BPM',
  'Create a Dorian lead with bends in D at 82 BPM',
  'Funk pocket in E minor at 96 BPM',
]

const COMPARISON_ROWS: Array<{
  dimension: string
  wicked: string
  rocksmith: string
}> = [
  {
    dimension: 'Hardware & Setup',
    wicked: 'Runs in browser in seconds with any USB amp (Mooer, Katana, Scarlett) or mic',
    rocksmith: 'Requires 20+ GB desktop install and proprietary Real Tone Cable or strict setup',
  },
  {
    dimension: 'Visual & Harmonic Clarity',
    wicked: '3 synced views: Pre-Viz chord timeline + 3D neck + 0–15 Fretboard Radar with finger rings',
    rocksmith: 'Scrolling arcade notes with minimal scale-box or upcoming chord-change context',
  },
  {
    dimension: 'AI Band Director',
    wicked: 'Text & voice Ghost engine composes custom 4-bar riffs, basslines, and loops on demand',
    rocksmith: 'Fixed pre-authored catalog; cannot invent custom exercises around a key or technique',
  },
  {
    dimension: 'Audio Calibration',
    wicked: 'Live 70–950 Hz YIN tuner, 1-second room-noise Calibrate Silence, and 0–80 ms latency offset',
    rocksmith: 'Opaque calibration wizard with limited DSP gate or clarity transparency',
  },
  {
    dimension: 'Backing Mix Control',
    wicked: 'Independent Mute / Solo / Volume on Drums, Bass, Harmony, and Guide Lead stems',
    rocksmith: 'Single blended backing track with coarse volume balance',
  },
  {
    dimension: 'Try Before Paying',
    wicked: 'Open studio, plug in, and complete Mission 001 + Academy Tracks immediately',
    rocksmith: 'Paywall / subscription required before unlocking core curriculum',
  },
]

const WAITLIST_STORAGE_KEY = 'wicked_ai_band_gpu_waitlist_v1'

const PREVIEW_STEMS: StemMixer = {
  drums: { vol: 0.7, muted: false },
  bass: { vol: 0.75, muted: false },
  chords: { vol: 0.6, muted: false },
  lead: { vol: 0.5, muted: false },
}

function createPreviewState(exercise: Exercise, backing: BackingData): GameState {
  return {
    exercise,
    backing,
    isPlaying: true,
    waitMode: false,
    starPowerPct: 65,
    starPowerActive: false,
    score: 0,
    streak: 0,
    multiplier: 1,
    currentBeat: 0,
    selectedBarFilter: 0,
    loopRange: null,
    hitIds: new Set<string>(),
    vibratoBonusIds: new Set<string>(),
    detectedMidi: null,
    detectedHz: 0,
    detectedCents: 0,
    detectedDb: -96,
    nearestString: null,
    lastValidPitchTime: 0,
    recentCentsHistory: [],
    liveVibratoCents: 0,
    lastSynthStep: -1,
    lastFrameTime: typeof performance !== 'undefined' ? performance.now() : 0,
  }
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
    'Try a prompt or type any key, groove style, and tempo—Ghost builds a custom 4-bar phrase and updates the 3D highway immediately.',
  )
  const [hasCustomGhostChart, setHasCustomGhostChart] = useState(false)

  const [waitlistEmail, setWaitlistEmail] = useState('')
  const [waitlistStatus, setWaitlistStatus] = useState<'idle' | 'error' | 'saved'>('idle')
  const [waitlistMessage, setWaitlistMessage] = useState('')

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
          const step = Math.floor(s.currentBeat * 2)
          if (step !== s.lastSynthStep) {
            s.lastSynthStep = step
            triggerSynthStep(
              audioCtxRef.current,
              step,
              s.backing,
              PREVIEW_STEMS,
              s.exercise.groove.style,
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

  const handleWaitlistSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = waitlistEmail.trim().toLowerCase()
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)
    if (!valid) {
      setWaitlistStatus('error')
      setWaitlistMessage('Enter a valid email address to reserve early access.')
      return
    }
    try {
      const raw = localStorage.getItem(WAITLIST_STORAGE_KEY)
      const list: string[] = raw ? (JSON.parse(raw) as string[]) : []
      if (!list.includes(clean)) {
        list.push(clean)
        localStorage.setItem(WAITLIST_STORAGE_KEY, JSON.stringify(list))
      }
    } catch {
      // ignore storage quota failures
    }
    setWaitlistStatus('saved')
    setWaitlistMessage(
      `Reserved early access for ${clean}. You will get priority access when GPU Stems launch.`,
    )
    setWaitlistEmail('')
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 lg:h-screen lg:overflow-hidden">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="h-14 shrink-0 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-8 px-6">
          <button
            type="button"
            onClick={() => goToSlide(0)}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Wicked AI Band
          </button>

          <nav
            className="hidden md:flex items-center gap-6 text-sm font-medium"
            aria-label="Feature slides"
          >
            {SLIDES.map((slide, idx) => {
              const isCurrent = activeSlide === idx
              return (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => goToSlide(idx)}
                  className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isCurrent
                      ? 'border-blue-700 text-slate-950 font-semibold'
                      : 'border-transparent text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {slide.label}
                </button>
              )
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onLaunchStudio({ startMode: 'free' })}
              className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Launch Studio
            </button>
          </div>
        </div>
      </header>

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
          className="flex h-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
          style={{ transform: `translateX(-${activeSlide * 100}%)` }}
        >
          {/* SLIDE 01: Live 3D Guitar Highway Showcase */}
          <section
            aria-label="3D Guitar Highway Showcase"
            className="h-full w-full shrink-0 overflow-y-auto bg-white"
          >
            <div className="mx-auto flex min-h-full max-w-7xl flex-col justify-center px-6 py-6 lg:py-8">
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-5 flex flex-col gap-5">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                    <span>01. 3D Highway</span>
                    <span aria-hidden="true">·</span>
                    <span>Zero Install</span>
                    <span aria-hidden="true">·</span>
                    <span>USB Amp &amp; Mic Ready</span>
                  </div>

                  <h1
                    className="font-display font-extrabold tracking-tight text-slate-950 [text-wrap:balance]"
                    style={{ fontSize: 'clamp(2.25rem, 3.4vw, 3.25rem)', lineHeight: 1.08 }}
                  >
                    Real-guitar 3D highway with an AI band director.
                  </h1>

                  <p className="max-w-lg text-base leading-relaxed text-slate-600">
                    Plug in a Mooer, Katana, Scarlett, or laptop mic and play in seconds. Watch
                    chords ahead on the Pre-Viz Map, track every bend and vibrato on a 3D rosewood
                    neck, and direct your backing band without a proprietary cable.
                  </p>

                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <button
                      type="button"
                      onClick={() => onLaunchStudio({ startMode: 'free' })}
                      className="rounded-lg bg-blue-700 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Open Live Studio
                    </button>
                    <button
                      type="button"
                      onClick={() => goToSlide(1)}
                      className="px-2 py-2 text-sm font-semibold text-slate-700 underline-offset-4 hover:text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Compare vs Rocksmith+ →
                    </button>
                  </div>

                  <div className="mt-2 grid grid-cols-3 gap-4 border-t border-slate-200 pt-5">
                    <div>
                      <div className="font-mono-tabular text-lg font-bold text-slate-950">
                        70–950 Hz
                      </div>
                      <div className="text-xs text-slate-500">YIN pitch &amp; vibrato DSP</div>
                    </div>
                    <div>
                      <div className="font-mono-tabular text-lg font-bold text-slate-950">
                        0–80 ms
                      </div>
                      <div className="text-xs text-slate-500">USB latency offset</div>
                    </div>
                    <div>
                      <div className="font-mono-tabular text-lg font-bold text-slate-950">
                        $0 Install
                      </div>
                      <div className="text-xs text-slate-500">100% browser Web Audio</div>
                    </div>
                  </div>
                </div>

                {/* Live Interactive 3-Layer Highway Stage */}
                <div className="lg:col-span-7">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {previewExercise.title}
                        </div>
                        <div className="font-mono-tabular text-xs text-slate-500">
                          {previewBarLabel} · {previewExercise.groove.tempoBpm} BPM ·{' '}
                          {previewExercise.groove.key}{' '}
                          {previewExercise.groove.mode.replace('_', ' ')}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewVisualRunning((v) => !v)}
                          className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {previewVisualRunning ? 'Pause Motion' : 'Resume Motion'}
                        </button>
                        <button
                          type="button"
                          onClick={handleTogglePreviewAudio}
                          className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            previewAudioOn
                              ? 'border-blue-600 bg-blue-50 text-blue-800'
                              : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-100'
                          }`}
                        >
                          {previewAudioOn ? 'Mute Synth Audio' : 'Hear Backing Synth'}
                        </button>
                      </div>
                    </div>

                    <div className="mb-2.5 flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1">
                      {PREVIEW_PRESETS.map((preset) => {
                        const active = activePresetId === preset.id
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => handleSelectPreset(preset.id)}
                            className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              active
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {preset.label}
                          </button>
                        )
                      })}
                      {hasCustomGhostChart && (
                        <span className="px-2.5 py-1 text-xs font-semibold text-blue-700">
                          Ghost Groove Active
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col gap-2">
                      <div className="rounded-xl border border-slate-200 bg-white p-1.5">
                        <PreVizMap stateRef={previewStateRef} onScrub={handlePreviewScrub} />
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-gradient-to-b from-white via-slate-50 to-slate-200/70 px-2 pt-1">
                        <HighwayCanvas stateRef={previewStateRef} />
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-white p-1.5">
                        <FretboardRadar stateRef={previewStateRef} showStringGutter={true} />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* SLIDE 02: What Rocksmith+ Lacks */}
          <section
            aria-label="Wicked AI Band vs Rocksmith+"
            className="h-full w-full shrink-0 overflow-y-auto bg-slate-50"
          >
            <div className="mx-auto flex min-h-full max-w-6xl flex-col justify-center px-6 py-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="max-w-2xl">
                  <div className="text-xs font-semibold text-blue-700">
                    02. Built Where Legacy Guitar Games Stop
                  </div>
                  <h2 className="font-display mt-1.5 text-3xl font-bold tracking-tight text-slate-950 [text-wrap:balance]">
                    What Rocksmith+ lacks—handled cleanly in one browser tab
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onLaunchStudio({ startMode: 'mission001' })}
                  className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Test Your Guitar (Mission 001)
                </button>
              </div>

              <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500">
                      <th className="px-5 py-3">Capability</th>
                      <th className="px-5 py-3 text-blue-800">Wicked AI Band (Available Now)</th>
                      <th className="px-5 py-3">Rocksmith+ &amp; Legacy Tab Apps</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {COMPARISON_ROWS.map((row) => (
                      <tr key={row.dimension} className="align-top">
                        <td className="px-5 py-3.5 font-semibold text-slate-900 whitespace-nowrap">
                          {row.dimension}
                        </td>
                        <td className="px-5 py-3.5 text-slate-800">{row.wicked}</td>
                        <td className="px-5 py-3.5 text-slate-500">{row.rocksmith}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* SLIDE 03: Ghost AI Band Director Live Sandbox */}
          <section
            aria-label="Ghost AI Band Director"
            className="h-full w-full shrink-0 overflow-y-auto bg-white"
          >
            <div className="mx-auto flex min-h-full max-w-7xl flex-col justify-center px-6 py-8">
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-6">
                  <div className="text-xs font-semibold text-blue-700">
                    03. Live Deterministic AI · Zero Server Cost
                  </div>
                  <h2 className="font-display mt-1.5 text-3xl font-bold tracking-tight text-slate-950 [text-wrap:balance]">
                    Direct your backing band by text or voice
                  </h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                    Ask Ghost for any key, mode, groove style, tempo, bar loop, or stem mute.
                    It writes a playable 4-bar phrase + backing chart instantly in your browser.
                  </p>

                  <div className="mt-5 flex flex-wrap gap-2">
                    {GHOST_DEMO_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => {
                          setGhostPrompt(prompt)
                          runGhostDemo(prompt)
                        }}
                        className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs font-medium text-slate-700 transition-colors hover:border-blue-400 hover:bg-white hover:text-blue-800 cursor-pointer"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      runGhostDemo(ghostPrompt)
                    }}
                    className="mt-4 flex gap-2"
                  >
                    <input
                      type="text"
                      value={ghostPrompt}
                      onChange={(e) => setGhostPrompt(e.target.value)}
                      placeholder='Try "Dorian jam in G at 80 BPM" or "blues shuffle in E"'
                      aria-label="Ghost band director prompt"
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Compose
                    </button>
                  </form>

                  <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="text-xs font-semibold text-slate-500">Ghost Response</div>
                    <p className="mt-1 text-sm text-slate-800">{ghostReply}</p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
                      <button
                        type="button"
                        onClick={() => goToSlide(0)}
                        className="text-xs font-semibold text-slate-700 hover:text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        ← Preview on 3D Highway
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onLaunchStudio({
                            startMode: 'free',
                            exercise: previewExercise,
                            backing: previewBacking,
                          })
                        }
                        className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Open This Groove in Studio →
                      </button>
                    </div>
                  </div>
                </div>

                {/* Live Generated Phrase Chart + Zero-Cost Features */}
                <div className="lg:col-span-6 flex flex-col gap-5">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {previewExercise.title}
                        </div>
                        <div className="font-mono-tabular text-xs text-slate-500">
                          {previewExercise.groove.key}{' '}
                          {previewExercise.groove.mode.replace('_', ' ')} ·{' '}
                          {previewExercise.groove.tempoBpm} BPM · {previewExercise.notes.length}{' '}
                          notes
                        </div>
                      </div>
                      <span className="font-mono-tabular text-xs font-semibold text-blue-700">
                        {previewExercise.groove.chordProgression.join(' · ')}
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {previewExercise.notes.slice(0, 8).map((note) => (
                        <div
                          key={note.id}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-2"
                        >
                          <div className="font-mono-tabular text-xs text-slate-500">
                            Bar {note.bar} · {STRINGS[stringIdx(note.string)].short}
                          </div>
                          <div className="font-mono-tabular mt-0.5 text-sm font-bold text-slate-900">
                            {note.noteName} · F{note.fret}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <h3 className="font-display text-sm font-bold text-slate-900">
                        Wait Mode &amp; Bar Looping
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        Freeze the highway on every note until you play it cleanly, or isolate any
                        single bar from 50 to 140 BPM.
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <h3 className="font-display text-sm font-bold text-slate-900">
                        4-Stem Web Audio Synth
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        Drums, Bass, Harmony, and Guide Lead play procedurally in-browser with full
                        Mute / Solo / Volume control.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* SLIDE 04: Academy Curriculum & Mission 001 */}
          <section
            aria-label="Guitar Academy Curriculum"
            className="h-full w-full shrink-0 overflow-y-auto bg-slate-50"
          >
            <div className="mx-auto flex min-h-full max-w-7xl flex-col justify-center px-6 py-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="max-w-2xl">
                  <div className="text-xs font-semibold text-blue-700">
                    04. Progressive Curriculum · {ACADEMY_TRACKS.length} Tracks ·{' '}
                    {ACADEMY_LESSONS.length} Playable Lessons
                  </div>
                  <h2 className="font-display mt-1.5 text-3xl font-bold tracking-tight text-slate-950 [text-wrap:balance]">
                    From open strings to modal soloing—ready today
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => onLaunchStudio({ startMode: 'academy' })}
                  className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Academy ({masteredCount}/{ACADEMY_LESSONS.length} Mastered)
                </button>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {ACADEMY_TRACKS.map((track) => {
                  const count = ACADEMY_LESSONS.filter((l) => l.trackId === track.id).length
                  return (
                    <div
                      key={track.id}
                      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
                    >
                      <div>
                        <div className="font-mono-tabular text-xs font-medium text-slate-500">
                          {track.level} · {count} Lessons
                        </div>
                        <h3 className="font-display mt-1 text-base font-bold text-slate-950">
                          {track.title}
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                          {track.subtitle}
                        </p>
                      </div>
                      <div className="mt-4 border-t border-slate-100 pt-3">
                        <button
                          type="button"
                          onClick={() => onLaunchStudio({ startMode: 'academy' })}
                          className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                        >
                          Play Track in Studio →
                        </button>
                      </div>
                    </div>
                  )
                })}

                <div className="flex flex-col justify-between rounded-xl border border-blue-200 bg-blue-50/70 p-5">
                  <div>
                    <div className="font-mono-tabular text-xs font-medium text-blue-700">
                      First-Play Check · 6 Open Strings
                    </div>
                    <h3 className="font-display mt-1 text-base font-bold text-slate-950">
                      Mission 001 — Meet Your Guitar
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      Verify every open string from Low E (82.4 Hz) to High e (329.6 Hz) with live
                      pitch detection or practice manually.
                    </p>
                  </div>
                  <div className="mt-4 border-t border-blue-100 pt-3">
                    <button
                      type="button"
                      onClick={() => onLaunchStudio({ startMode: 'mission001' })}
                      className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                    >
                      Run Mission 001 →
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* SLIDE 05: Coming Soon GPU Add-Ons & Early Access Waitlist */}
          <section
            aria-label="Coming Soon GPU Add-Ons"
            className="h-full w-full shrink-0 overflow-y-auto bg-white"
          >
            <div className="mx-auto flex min-h-full max-w-7xl flex-col justify-center px-6 py-8">
              <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-7">
                  <div className="text-xs font-semibold text-slate-500">
                    05. Coming Soon Add-On · Cloud GPU Pipeline
                  </div>
                  <h2 className="font-display mt-1.5 text-3xl font-bold tracking-tight text-slate-950 [text-wrap:balance]">
                    Drop-in MP3 stem separation &amp; AI riff practice
                  </h2>
                  <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600">
                    Neural source separation requires dedicated GPU servers. While we polish the
                    zero-cost browser studio first, you can test the local 4-band EQ preview inside
                    the Studio Stems panel today and reserve early access for the GPU release.
                  </p>

                  <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
                      <div className="text-xs font-semibold text-slate-500">Planned GPU Add-On</div>
                      <h3 className="font-display mt-1 text-base font-bold text-slate-900">
                        Studio HTDemucs 4-Stem Split
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                        Drop any MP3 or WAV and isolate clean Drums, Bass, Harmony, and Lead guitar
                        tracks powered by server-side HTDemucs with cached playback.
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
                      <div className="text-xs font-semibold text-slate-500">Planned GPU Add-On</div>
                      <h3 className="font-display mt-1 text-base font-bold text-slate-900">
                        Automated Riff Practice &amp; Tab Sync
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                        Convert dropped song sections into bar-synced Wait Mode riff loops with
                        chord extraction and Ghost LLM coaching.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-slate-50 p-6">
                  <h3 className="font-display text-lg font-bold text-slate-950">
                    Get notified when GPU Stems launch
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600">
                    One message when Cloud HTDemucs Stem Separation &amp; Riff Practice Pro open
                    for early testing.
                  </p>

                  <form onSubmit={handleWaitlistSubmit} className="mt-5 flex flex-col gap-3">
                    <label className="text-xs font-semibold text-slate-700" htmlFor="waitlist-email">
                      Email address
                    </label>
                    <input
                      id="waitlist-email"
                      type="email"
                      value={waitlistEmail}
                      onChange={(e) => {
                        setWaitlistEmail(e.target.value)
                        if (waitlistStatus !== 'idle') setWaitlistStatus('idle')
                      }}
                      placeholder="guitarist@example.com"
                      className="rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 cursor-pointer"
                    >
                      Join GPU Stems Waitlist
                    </button>
                  </form>

                  {waitlistMessage && (
                    <p
                      role="status"
                      className={`mt-3 text-xs font-medium ${
                        waitlistStatus === 'error' ? 'text-red-700' : 'text-emerald-700'
                      }`}
                    >
                      {waitlistMessage}
                    </p>
                  )}

                  <div className="mt-5 border-t border-slate-200 pt-4 flex items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => onLaunchStudio({ startMode: 'tour' })}
                      className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                    >
                      Take 8-Step Studio Tour →
                    </button>
                    <button
                      type="button"
                      onClick={() => onLaunchStudio({ startMode: 'free' })}
                      className="text-xs font-semibold text-slate-700 hover:underline cursor-pointer"
                    >
                      Open Studio Now
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* Bottom Lateral Slide Controls */}
      <footer className="h-12 shrink-0 border-t border-slate-200 bg-white">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 px-6">
          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span className="font-mono-tabular font-semibold text-slate-900">
              {SLIDES[activeSlide].num} / 0{SLIDES.length}
            </span>
            <span className="hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="hidden sm:inline font-medium text-slate-700">
              {SLIDES[activeSlide].title}
            </span>
          </div>

          {/* Clickable Slide Stepper */}
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Feature screens">
            {SLIDES.map((slide, idx) => {
              const active = activeSlide === idx
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => goToSlide(idx)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="font-mono-tabular">{slide.num}</span>
                  <span className="hidden lg:inline"> · {slide.label}</span>
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => goToSlide(activeSlide - 1)}
              disabled={activeSlide === 0}
              aria-label="Previous feature screen"
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
            >
              ← Prev
            </button>
            <button
              type="button"
              onClick={() => goToSlide(activeSlide + 1)}
              disabled={activeSlide === SLIDES.length - 1}
              aria-label="Next feature screen"
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
            >
              Next →
            </button>
          </div>
        </div>
      </footer>
    </div>
  )
}
