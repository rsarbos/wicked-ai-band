import { useCallback, useEffect, useRef, useState } from 'react'
import type { AcademyLesson, AcademyProgressMap } from './academy/curriculum'
import { ACADEMY_LESSONS, loadAcademyProgress, saveLessonResult } from './academy/curriculum'
import { loadRecordings } from './audio/recordings'
import { playGuideNote, triggerBandStep } from './audio/backingSynth'
import type { InputChain } from './audio/deviceManager'
import { closeInput, enumerateAudioInputs, openInput } from './audio/deviceManager'
import { analyzePitchFrame } from './audio/pitchDetector'
import { transcribeAudioToExercise } from './audio/songAnalyzer'
import { StemAudioPlayer, mixDownToMono, separateStemsFromBuffer } from './audio/stemPlayer'
import { AcademyIndex } from './components/AcademyIndex'
import type { TunerSnapshot } from './components/AudioAndCasperPanel'
import { AudioAndCasperPanel } from './components/AudioAndCasperPanel'
import { FretboardRadar } from './components/FretboardRadar'
import type { ChatMessage } from './components/GhostConsole'
import { GhostConsole } from './components/GhostConsole'
import { FretStage } from './components/FretStage'
import { HighwayCanvas } from './components/HighwayCanvas'
import type { LaunchStudioPayload } from './components/LandingPage'
import { LandingPage } from './components/LandingPage'
import { LessonScorecardModal } from './components/LessonScorecardModal'
import {
  ContextualHintToast,
  GuidedTourSpotlight,
  Mission001Panel,
  WelcomeOverlay,
} from './components/OnboardingSystem'
import { PreVizMap } from './components/PreVizMap'
import type { SideNavTab } from './components/SideNavDrawer'
import { SideNavDrawer } from './components/SideNavDrawer'
import { LeftStageRail, RightStageRail } from './components/StageRails'
import { generateDynamicExercise } from './ghost/exerciseGenerator'
import { parseGhostIntent } from './ghost/intentEngine'
import type { OnboardingState, TourStepConfig } from './onboarding/onboardingStore'
import {
  MISSION_001_STRINGS,
  TOUR_STEPS,
  createMission001Session,
  dismissContextualHint,
  loadOnboardingState,
  saveOnboardingState,
} from './onboarding/onboardingStore'
import { DEFAULT_PRESET, PRESETS, PRESET_BACKING } from './presets'
import type {
  BackingData,
  Exercise,
  GameState,
  NoteEvent,
  StemMixer,
  StemName,
} from './types/music'
import {
  BEATS_PER_BAR,
  STRINGS,
  activeNote,
  globalBeat,
  stringIdx,
  totalBeats,
} from './types/music'

const INITIAL_STEMS: StemMixer = {
  drums: { vol: 0.85, muted: false },
  bass: { vol: 0.85, muted: false },
  chords: { vol: 0.7, muted: false },
  lead: { vol: 0.6, muted: false },
}

const AUDIO_PREFS_STORAGE_KEY = 'wicked_ai_band_audio_prefs_v1'

interface AudioPrefs {
  deviceId: string
  inputGain: number
  noiseGatePct: number
  clarityThreshold: number
  latencyOffsetMs: number
}

const DEFAULT_AUDIO_PREFS: AudioPrefs = {
  deviceId: '',
  inputGain: 2.0,
  noiseGatePct: 12,
  clarityThreshold: 0.72,
  latencyOffsetMs: 15,
}

function loadAudioPrefs(): AudioPrefs {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_AUDIO_PREFS }
  try {
    const raw = localStorage.getItem(AUDIO_PREFS_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_AUDIO_PREFS }
    const parsed = JSON.parse(raw) as Partial<AudioPrefs>
    return {
      deviceId: typeof parsed.deviceId === 'string' ? parsed.deviceId : '',
      inputGain: typeof parsed.inputGain === 'number' ? parsed.inputGain : 2.0,
      noiseGatePct: typeof parsed.noiseGatePct === 'number' ? parsed.noiseGatePct : 12,
      clarityThreshold: typeof parsed.clarityThreshold === 'number' ? parsed.clarityThreshold : 0.72,
      latencyOffsetMs: typeof parsed.latencyOffsetMs === 'number' ? parsed.latencyOffsetMs : 15,
    }
  } catch {
    return { ...DEFAULT_AUDIO_PREFS }
  }
}

function saveAudioPrefs(prefs: AudioPrefs): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(AUDIO_PREFS_STORAGE_KEY, JSON.stringify(prefs))
  } catch {
    // ignore storage errors
  }
}

function createInitialGameState(): GameState {
  const exercise = PRESETS[DEFAULT_PRESET]
  const backing = PRESET_BACKING[DEFAULT_PRESET]
  return {
    exercise,
    backing,
    isPlaying: false,
    waitMode: false,
    starPowerPct: 50,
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

function computeLoopBounds(state: GameState): { minBeat: number; maxBeat: number } {
  const fullBeats = totalBeats(state.exercise)
  if (state.loopRange) {
    const [startBar, endBar] = state.loopRange
    return {
      minBeat: (startBar - 1) * BEATS_PER_BAR,
      maxBeat: Math.min(fullBeats, endBar * BEATS_PER_BAR),
    }
  }
  if (state.selectedBarFilter > 0) {
    return {
      minBeat: (state.selectedBarFilter - 1) * BEATS_PER_BAR,
      maxBeat: state.selectedBarFilter * BEATS_PER_BAR,
    }
  }
  return { minBeat: 0, maxBeat: fullBeats }
}

export function App() {
  const stateRef = useRef<GameState>(createInitialGameState())
  const stemsRef = useRef<StemMixer>(structuredClone(INITIAL_STEMS))
  const audioCtxRef = useRef<AudioContext | null>(null)
  const inputChainRef = useRef<InputChain | null>(null)
  const stemPlayerRef = useRef<StemAudioPlayer | null>(null)
  const songFirstBeatSecRef = useRef(0)
  const ghostInputRef = useRef<HTMLInputElement>(null)

  const [viewMode, setViewMode] = useState<'landing' | 'studio'>('landing')
  const [initialAudioPrefs] = useState<AudioPrefs>(() => loadAudioPrefs())
  const [exercise, setExercise] = useState<Exercise>(() => PRESETS[DEFAULT_PRESET])
  const [isPlaying, setIsPlaying] = useState(false)
  const [waitMode, setWaitMode] = useState(false)
  const [waitingNoteText, setWaitingNoteText] = useState<string | null>(null)
  const [tempoBpm, setTempoBpm] = useState(() => PRESETS[DEFAULT_PRESET].groove.tempoBpm)
  const [selectedBarFilter, setSelectedBarFilter] = useState(0)
  const [loopRange, setLoopRange] = useState<[number, number] | null>(null)
  const [activeSideTab, setActiveSideTab] = useState<SideNavTab>(null)
  const [isExpandedStage, setIsExpandedStage] = useState(false)
  const [zoneView, setZoneView] = useState(true)
  const [focusMode, setFocusMode] = useState(true)
  const [showStringGutter, setShowStringGutter] = useState(true)
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null)
  const activeLessonIdRef = useRef<string | null>(null)
  const [academyProgress, setAcademyProgress] = useState<AcademyProgressMap>(() =>
    loadAcademyProgress(),
  )
  const [scorecard, setScorecard] = useState<{
    lesson: AcademyLesson
    score: number
    hits: number
    totalNotes: number
    accuracyPct: number
    vibratoHits: number
    tempoBpm: number
  } | null>(null)

  const [hud, setHud] = useState({
    score: 0,
    streak: 0,
    multiplier: 1,
    starPowerPct: 50,
    starPowerActive: false,
    pitchText: '-- · Idle',
    playheadText: 'Bar 1 / 4 · Beat 1.0',
    accuracyPct: 100,
    currentChord: PRESETS[DEFAULT_PRESET].groove.chordProgression[0] ?? 'Am7',
    techniqueLabel: 'Vibrato / Slide',
    beatInBarNum: 1,
    signalPct: 15,
    targetNote: (PRESETS[DEFAULT_PRESET].notes[0] ?? null) as NoteEvent | null,
  })

  const [tuner, setTuner] = useState<TunerSnapshot>({
    active: false,
    noteLabel: '--',
    nearestString: null,
    hz: 0,
    cents: 0,
    db: -96,
  })

  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [selectedDeviceId, setSelectedDeviceId] = useState(initialAudioPrefs.deviceId)
  const [audioStatus, setAudioStatus] = useState({ label: 'Disconnected', color: '#94a3b8' })
  const [isAudioConnected, setIsAudioConnected] = useState(false)
  const [isCalibrating, setIsCalibrating] = useState(false)

  const [onboarding, setOnboarding] = useState<OnboardingState>(() => loadOnboardingState())
  const onboardingRef = useRef(onboarding)
  const [activeHintId, setActiveHintId] = useState<string | null>(null)
  const [missionStep, setMissionStep] = useState(0)
  const missionStepRef = useRef(0)
  const [missionResults, setMissionResults] = useState<Array<'audio' | 'manual' | null>>(() =>
    Array.from({ length: 6 }, () => null),
  )
  const [missionDetectionStatus, setMissionDetectionStatus] = useState<'listening' | 'matched' | 'idle'>('idle')
  const missionMatchSinceRef = useRef<number | null>(null)
  const missionAdvancingRef = useRef(false)

  const [inputGain, setInputGain] = useState(initialAudioPrefs.inputGain)
  const [noiseGatePct, setNoiseGatePct] = useState(initialAudioPrefs.noiseGatePct)
  const [clarityThreshold, setClarityThreshold] = useState(initialAudioPrefs.clarityThreshold)
  const [latencyOffsetMs, setLatencyOffsetMs] = useState(initialAudioPrefs.latencyOffsetMs)
  const dspConfigRef = useRef({
    inputGain: initialAudioPrefs.inputGain,
    noiseGatePct: initialAudioPrefs.noiseGatePct,
    clarityThreshold: initialAudioPrefs.clarityThreshold,
    latencyOffsetMs: initialAudioPrefs.latencyOffsetMs,
  })

  const [stems, setStems] = useState<StemMixer>(() => structuredClone(INITIAL_STEMS))
  const [loadedSong, setLoadedSong] = useState<{ label: string; method: string } | null>(null)
  const [isSeparating, setIsSeparating] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'init-1',
      role: 'ghost',
      text: 'Loaded A Dorian Melodic Groove at 78 BPM. Focus on the 3rd-string fret 7 vibrato sustain and the B-string 5→7 slide. Ask me for any key, rhythm, stem mix, or loop anytime.',
    },
  ])

  const appendChat = useCallback((role: 'ghost' | 'user', text: string) => {
    setMessages((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, role, text },
    ])
  }, [])

  const ensureAudioCtx = useCallback((): AudioContext => {
    if (!audioCtxRef.current) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      audioCtxRef.current = new Ctx()
      void loadRecordings(audioCtxRef.current)
    }
    if (audioCtxRef.current.state === 'suspended') {
      void audioCtxRef.current.resume()
    }
    return audioCtxRef.current
  }, [])

  const refreshDevices = useCallback(async () => {
    try {
      const inputs = await enumerateAudioInputs()
      setDevices(inputs)
      setSelectedDeviceId((prev) => {
        if (prev && inputs.some((d) => d.deviceId === prev)) return prev
        const mooer = inputs.find((d) => (d.label || '').toLowerCase().includes('mooer'))
        return mooer?.deviceId ?? inputs[0]?.deviceId ?? ''
      })
    } catch {
      // ignore enumeration error
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    void enumerateAudioInputs()
      .then((inputs) => {
        if (cancelled) return
        setDevices(inputs)
        const mooer = inputs.find((d) => (d.label || '').toLowerCase().includes('mooer'))
        setSelectedDeviceId((prev) => {
          if (prev && inputs.some((d) => d.deviceId === prev)) return prev
          return mooer?.deviceId ?? inputs[0]?.deviceId ?? ''
        })
      })
      .catch(() => {
        // ignore enumeration error
      })
    return () => {
      cancelled = true
      closeInput(inputChainRef.current)
      inputChainRef.current = null
      stemPlayerRef.current?.dispose()
      stemPlayerRef.current = null
    }
  }, [])

  const syncHudFromState = useCallback(() => {
    const s = stateRef.current
    const barNum = Math.min(s.exercise.totalBars, Math.floor(s.currentBeat / BEATS_PER_BAR) + 1)
    const beatInBarNum = (s.currentBeat % BEATS_PER_BAR) + 1
    const beatInBar = beatInBarNum.toFixed(1)
    const currentChord = s.exercise.groove.chordProgression[barNum - 1] ?? s.exercise.groove.key
    const targetNote = activeNote(s.exercise, s.currentBeat, s.hitIds)

    const techniqueLabel = targetNote
      ? targetNote.articulation === 'bend'
        ? 'Bend / Sustain'
        : targetNote.articulation === 'slide'
          ? 'Slide / Vibrato'
          : targetNote.articulation === 'hopo'
            ? 'Legato / HOPO'
            : targetNote.articulation === 'open'
              ? 'Open String'
              : targetNote.vibratoExpected
                ? 'Vibrato / Sustain'
                : 'Strum / Pocket'
      : 'Groove Complete'

    const passedNotes = s.exercise.notes.filter(
      (n) => globalBeat(n) <= s.currentBeat - 0.5 || s.hitIds.has(n.id),
    )
    const accuracyPct =
      passedNotes.length > 0
        ? Math.min(100, Math.round((s.hitIds.size / passedNotes.length) * 100))
        : 100

    const signalPct =
      s.detectedMidi !== null
        ? Math.max(35, Math.min(100, Math.round((s.detectedDb + 70) * 1.5)))
        : s.isPlaying
          ? Math.round(25 + Math.abs(Math.sin(s.currentBeat * Math.PI)) * 45)
          : 12

    const pitchText =
      s.detectedMidi !== null
        ? `${s.exercise.notes.find((n) => n.midi === s.detectedMidi)?.noteName ?? s.nearestString ?? ''} ${s.detectedCents >= 0 ? '+' : ''}${s.detectedCents}c${s.liveVibratoCents >= 8 ? ` · Vib ±${s.liveVibratoCents}c` : ''}`.trim()
        : '-- · Idle'

    setHud((prev) => {
      const playheadText = `Bar ${barNum} / ${s.exercise.totalBars} · Beat ${beatInBar}`
      if (
        prev.score === s.score &&
        prev.streak === s.streak &&
        prev.multiplier === s.multiplier &&
        Math.round(prev.starPowerPct) === Math.round(s.starPowerPct) &&
        prev.starPowerActive === s.starPowerActive &&
        prev.pitchText === pitchText &&
        prev.playheadText === playheadText &&
        prev.accuracyPct === accuracyPct &&
        prev.currentChord === currentChord &&
        prev.techniqueLabel === techniqueLabel &&
        prev.targetNote?.id === targetNote?.id &&
        Math.abs(prev.signalPct - signalPct) < 6
      ) {
        return prev
      }
      return {
        score: s.score,
        streak: s.streak,
        multiplier: s.multiplier,
        starPowerPct: s.starPowerPct,
        starPowerActive: s.starPowerActive,
        pitchText,
        playheadText,
        accuracyPct,
        currentChord,
        techniqueLabel,
        beatInBarNum,
        signalPct,
        targetNote,
      }
    })
  }, [])

  const registerHit = useCallback(
    (note: NoteEvent) => {
      const s = stateRef.current
      if (s.hitIds.has(note.id)) return
      s.hitIds.add(note.id)

      s.streak += 1
      const baseMult = s.streak >= 15 ? 4 : s.streak >= 10 ? 3 : s.streak >= 5 ? 2 : 1
      s.multiplier = s.starPowerActive ? baseMult * 2 : baseMult
      s.score += 100 * s.multiplier

      if (note.isStarPower && !s.starPowerActive) {
        s.starPowerPct = Math.min(100, s.starPowerPct + 25)
      }

      const ctx = ensureAudioCtx()
      playGuideNote(ctx, note.midi, 0.32, stemsRef.current.lead.vol, stemsRef.current.lead.muted)
      syncHudFromState()
    },
    [ensureAudioCtx, syncHudFromState],
  )

  const loadSession = useCallback(
    (
      nextExercise: Exercise,
      nextBacking: BackingData,
      customBpm?: number,
      keepLoadedStems = false,
    ) => {
      if (!keepLoadedStems && stemPlayerRef.current) {
        stemPlayerRef.current.dispose()
        stemPlayerRef.current = null
        songFirstBeatSecRef.current = 0
        setLoadedSong(null)
      }

      const cloned: Exercise = {
        ...nextExercise,
        groove: {
          ...nextExercise.groove,
          tempoBpm: customBpm ?? nextExercise.groove.tempoBpm,
        },
      }
      const s = stateRef.current
      s.exercise = cloned
      s.backing = nextBacking
      s.currentBeat = 0
      s.lastSynthStep = -1
      s.selectedBarFilter = 0
      s.loopRange = null
      s.hitIds.clear()
      s.vibratoBonusIds.clear()

      setExercise(cloned)
      setTempoBpm(cloned.groove.tempoBpm)
      setSelectedBarFilter(0)
      setLoopRange(null)
      setWaitingNoteText(null)
      syncHudFromState()
    },
    [syncHudFromState],
  )

  const handleConnectAudio = useCallback(async () => {
    try {
      const ctx = ensureAudioCtx()
      closeInput(inputChainRef.current)
      inputChainRef.current = await openInput(ctx, selectedDeviceId, dspConfigRef.current.inputGain)
      await refreshDevices()
      setIsAudioConnected(true)
      setMissionDetectionStatus((prev) => (prev === 'idle' ? 'listening' : prev))
      setAudioStatus({ label: 'Connected · Live (HP 70Hz / LP 1.2kHz)', color: '#10b981' })
    } catch (err) {
      console.error(err)
      setIsAudioConnected(false)
      setAudioStatus({ label: 'Permission / Device Error', color: '#ef4444' })
    }
  }, [ensureAudioCtx, refreshDevices, selectedDeviceId])

  const handleCalibrateFloor = useCallback(() => {
    const chain = inputChainRef.current
    if (!chain) {
      appendChat(
        'ghost',
        'Connect your Mooer SD10i or microphone first, mute your strings, and click Calibrate Silence.',
      )
      return
    }
    setIsCalibrating(true)
    let maxRmsPct = 0
    const start = performance.now()
    const timer = window.setInterval(() => {
      chain.analyser.getFloatTimeDomainData(chain.timeDomainBuf)
      let s = 0
      for (let i = 0; i < chain.timeDomainBuf.length; i++) {
        s += chain.timeDomainBuf[i] * chain.timeDomainBuf[i]
      }
      const pct = Math.sqrt(s / chain.timeDomainBuf.length) * 220
      if (pct > maxRmsPct) maxRmsPct = pct
      if (performance.now() - start >= 900) {
        window.clearInterval(timer)
        const nextGate = Math.min(38, Math.max(4, Math.ceil(maxRmsPct + 3)))
        dspConfigRef.current.noiseGatePct = nextGate
        setNoiseGatePct(nextGate)
        saveAudioPrefs({
          deviceId: selectedDeviceId,
          inputGain: dspConfigRef.current.inputGain,
          noiseGatePct: nextGate,
          clarityThreshold: dspConfigRef.current.clarityThreshold,
          latencyOffsetMs: dspConfigRef.current.latencyOffsetMs,
        })
        setIsCalibrating(false)
        appendChat(
          'ghost',
          `Casper calibrated idle noise floor at ${maxRmsPct.toFixed(1)}% and set Noise Gate to ${nextGate}%.`,
        )
      }
    }, 50)
  }, [appendChat, selectedDeviceId])

  // Main 60fps Audio DSP + Beat Progression Loop
  useEffect(() => {
    let rafId = 0

    const loop = (nowMs: number) => {
      const s = stateRef.current
      const dtSec = Math.min(0.1, Math.max(0, (nowMs - s.lastFrameTime) / 1000))
      s.lastFrameTime = nowMs

      // 1. Analyze audio frame if connected
      const chain = inputChainRef.current
      const ctx = audioCtxRef.current
      if (chain && ctx) {
        chain.analyser.getFloatTimeDomainData(chain.timeDomainBuf)
        const res = analyzePitchFrame(chain.timeDomainBuf, ctx.sampleRate, {
          noiseGatePct: dspConfigRef.current.noiseGatePct,
          clarityThreshold: dspConfigRef.current.clarityThreshold,
        })
        s.detectedDb = res.db

        if (res.valid) {
          s.detectedMidi = res.midi
          s.detectedHz = res.freq
          s.detectedCents = res.cents
          s.nearestString = res.nearestString
          s.lastValidPitchTime = nowMs

          s.recentCentsHistory.push(res.cents)
          if (s.recentCentsHistory.length > 14) s.recentCentsHistory.shift()
          if (s.recentCentsHistory.length >= 4) {
            const minC = Math.min(...s.recentCentsHistory)
            const maxC = Math.max(...s.recentCentsHistory)
            s.liveVibratoCents = Math.round((maxC - minC) / 2)
          }

          setTuner({
            active: true,
            noteLabel: res.noteName,
            nearestString: res.nearestString,
            hz: res.freq,
            cents: res.cents,
            db: res.db,
          })
        } else if (nowMs - s.lastValidPitchTime > 250) {
          s.detectedMidi = null
          s.detectedHz = 0
          s.detectedCents = 0
          s.nearestString = null
          s.recentCentsHistory = []
          s.liveVibratoCents = 0

          setTuner((prev) =>
            !prev.active && Math.abs(prev.db - res.db) < 1
              ? prev
              : {
                  active: false,
                  noteLabel: '--',
                  nearestString: null,
                  hz: 0,
                  cents: 0,
                  db: res.db,
                },
          )
        }
      }

      // 2. Mission 001 live audio detection (when active)
      if (onboardingRef.current.phase === 'mission001') {
        const curIdx = missionStepRef.current
        const mTarget = MISSION_001_STRINGS[curIdx]
        if (mTarget && !missionAdvancingRef.current) {
          if (s.detectedMidi !== null && s.detectedMidi === mTarget.midi) {
            if (missionMatchSinceRef.current === null) {
              missionMatchSinceRef.current = nowMs
            } else if (nowMs - missionMatchSinceRef.current >= 160) {
              missionAdvancingRef.current = true
              missionMatchSinceRef.current = null
              setMissionDetectionStatus('matched')

              const mNote = s.exercise.notes[curIdx]
              if (mNote) registerHit(mNote)

              setMissionResults((prev) => {
                const next = [...prev]
                next[curIdx] = 'audio'
                return next
              })

              window.setTimeout(() => {
                const nextIdx = curIdx + 1
                missionStepRef.current = nextIdx
                setMissionStep(nextIdx)
                missionAdvancingRef.current = false
                setMissionDetectionStatus('listening')
                if (nextIdx < MISSION_001_STRINGS.length) {
                  stateRef.current.currentBeat = nextIdx * 2
                } else {
                  setOnboarding((prev) => {
                    const next = saveOnboardingState({
                      ...prev,
                      completed: true,
                      mission001Completed: true,
                    })
                    onboardingRef.current = next
                    return next
                  })
                }
              }, 550)
            }
          } else {
            missionMatchSinceRef.current = null
          }
        }
      }

      // 3. Auto-detect hit & vibrato bonus (with configurable audio latency compensation)
      const target = activeNote(s.exercise, s.currentBeat, s.hitIds)
      if (s.detectedMidi !== null && target && !s.hitIds.has(target.id)) {
        const targetBeat = globalBeat(target)
        const latencyBeats =
          (dspConfigRef.current.latencyOffsetMs / 1000) * (s.exercise.groove.tempoBpm / 60)
        const beatDiff = Math.abs(targetBeat - (s.currentBeat - latencyBeats))
        const expectedSlideMidi =
          target.articulation === 'slide' && target.slideToFret !== undefined
            ? STRINGS[stringIdx(target.string)].baseMidi + target.slideToFret
            : null
        const expectedBendMidi =
          target.articulation === 'bend' && target.bendSemitones !== undefined
            ? target.midi + Math.round(target.bendSemitones)
            : null

        const pitchMatch =
          s.detectedMidi === target.midi ||
          (expectedSlideMidi !== null && s.detectedMidi === expectedSlideMidi) ||
          (expectedBendMidi !== null && s.detectedMidi === expectedBendMidi)

        if (pitchMatch && beatDiff <= 0.45) {
          registerHit(target)
        }
      }

      // Vibrato bonus while sustaining a vibrato note
      if (s.detectedMidi !== null && s.liveVibratoCents >= 10) {
        const sustaining = s.exercise.notes.find((n) => {
          const startB = globalBeat(n)
          return (
            n.vibratoExpected &&
            s.hitIds.has(n.id) &&
            !s.vibratoBonusIds.has(n.id) &&
            s.currentBeat >= startB &&
            s.currentBeat <= startB + n.durationBeats
          )
        })
        if (sustaining) {
          s.vibratoBonusIds.add(sustaining.id)
          s.score += 25 * s.multiplier
        }
      }

      // 3. Transport progression + Wait Mode + Loop + Synth
      let heldByWaitMode: string | null = null
      if (s.isPlaying) {
        const beatsPerSec = s.exercise.groove.tempoBpm / 60
        const nextBeat = s.currentBeat + beatsPerSec * dtSec

        if (target) {
          const targetBeat = globalBeat(target)
          if (s.waitMode && s.currentBeat <= targetBeat && nextBeat >= targetBeat) {
            s.currentBeat = targetBeat
            const strLabel = STRINGS[stringIdx(target.string)].short
            heldByWaitMode = `Waiting for ${target.noteName} (${strLabel} · Fret ${target.fret})`
          } else {
            s.currentBeat = nextBeat
          }
        } else {
          s.currentBeat = nextBeat
        }

        const { minBeat, maxBeat } = computeLoopBounds(s)
        if (s.currentBeat >= maxBeat) {
          const isFullLessonPass =
            Boolean(activeLessonIdRef.current) &&
            !s.loopRange &&
            s.selectedBarFilter === 0 &&
            s.exercise.notes.length > 0
          if (isFullLessonPass && activeLessonIdRef.current) {
            const lessonId = activeLessonIdRef.current
            const hitsCount = s.hitIds.size
            const totalNotesCount = s.exercise.notes.length
            const passAccuracy = Math.min(100, Math.round((hitsCount / totalNotesCount) * 100))
            const passScore = s.score
            const vibratoCount = s.vibratoBonusIds.size
            const passTempo = s.exercise.groove.tempoBpm
            setAcademyProgress((prev) => saveLessonResult(prev, lessonId, passScore, passAccuracy))
            const finishedLesson = ACADEMY_LESSONS.find((l) => l.id === lessonId)
            if (finishedLesson) {
              s.isPlaying = false
              setIsPlaying(false)
              stemPlayerRef.current?.stop()
              setScorecard({
                lesson: finishedLesson,
                score: passScore,
                hits: hitsCount,
                totalNotes: totalNotesCount,
                accuracyPct: passAccuracy,
                vibratoHits: vibratoCount,
                tempoBpm: passTempo,
              })
            }
          }
          s.currentBeat = minBeat
          s.lastSynthStep = -1
          for (const n of s.exercise.notes) {
            const nb = globalBeat(n)
            if (nb >= minBeat && nb < maxBeat) {
              s.hitIds.delete(n.id)
              s.vibratoBonusIds.delete(n.id)
            }
          }
          if (stemPlayerRef.current) {
            const offsetSec = songFirstBeatSecRef.current + minBeat * (60 / s.exercise.groove.tempoBpm)
            stemPlayerRef.current.seek(offsetSec)
          }
        }

        if (stemPlayerRef.current) {
          if (heldByWaitMode) {
            if (stemPlayerRef.current.getPlaying()) {
              stemPlayerRef.current.stop()
            }
          } else if (!stemPlayerRef.current.getPlaying()) {
            const offsetSec =
              songFirstBeatSecRef.current + s.currentBeat * (60 / s.exercise.groove.tempoBpm)
            stemPlayerRef.current.start(offsetSec)
          }
        } else {
          const currentStep = Math.floor(s.currentBeat * 4)
          if (currentStep !== s.lastSynthStep) {
            s.lastSynthStep = currentStep
            const audioCtx = ensureAudioCtx()
            triggerBandStep(
              audioCtx,
              currentStep,
              s.backing,
              stemsRef.current,
              s.exercise.groove.style,
              s.exercise.groove.tempoBpm,
              s.currentBeat,
            )
          }
        }

        if (s.starPowerActive) {
          s.starPowerPct = Math.max(0, s.starPowerPct - dtSec * 12)
          if (s.starPowerPct === 0) {
            s.starPowerActive = false
          }
        }
      }

      setWaitingNoteText((prev) => (prev === heldByWaitMode ? prev : heldByWaitMode))
      syncHudFromState()
      rafId = requestAnimationFrame(loop)
    }

    rafId = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(rafId)
  }, [ensureAudioCtx, registerHit, syncHudFromState])

  const handleTogglePlay = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.currentTarget.blur()
      ensureAudioCtx()
      const next = !stateRef.current.isPlaying
      stateRef.current.isPlaying = next
      setIsPlaying(next)
      if (!next) {
        setWaitingNoteText(null)
        stemPlayerRef.current?.stop()
      } else if (stemPlayerRef.current) {
        const s = stateRef.current
        const offsetSec =
          songFirstBeatSecRef.current + s.currentBeat * (60 / s.exercise.groove.tempoBpm)
        stemPlayerRef.current.start(offsetSec)
      }
    },
    [ensureAudioCtx],
  )

  const handleToggleWaitMode = useCallback(() => {
    const next = !stateRef.current.waitMode
    stateRef.current.waitMode = next
    setWaitMode(next)
  }, [])

  const handleActivateStarPower = useCallback(() => {
    const s = stateRef.current
    if (!s.starPowerActive && s.starPowerPct >= 50) {
      s.starPowerActive = true
      syncHudFromState()
    }
  }, [syncHudFromState])

  const handleDemoHit = useCallback(() => {
    const s = stateRef.current
    const target = activeNote(s.exercise, s.currentBeat, s.hitIds)
    if (target) {
      s.currentBeat = globalBeat(target)
      registerHit(target)
    }
  }, [registerHit])

  // Spacebar shortcut (Star Power / Simulate Hit), F toggle Expand, Escape exit Expand
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName
      if (
        document.activeElement === ghostInputRef.current ||
        activeTag === 'INPUT' ||
        activeTag === 'TEXTAREA'
      ) {
        return
      }
      if (e.key === 'Escape' && isExpandedStage) {
        e.preventDefault()
        setIsExpandedStage(false)
        return
      }
      if ((e.key === 'f' || e.key === 'F') && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault()
        setIsExpandedStage((v) => !v)
        return
      }
      if (e.code === 'Space') {
        e.preventDefault()
        const s = stateRef.current
        if (!s.starPowerActive && s.starPowerPct >= 50) {
          s.starPowerActive = true
          syncHudFromState()
        } else {
          const target = activeNote(s.exercise, s.currentBeat, s.hitIds)
          if (target) registerHit(target)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isExpandedStage, registerHit, syncHudFromState])

  const handleTempoChange = useCallback((bpm: number) => {
    const clamped = Math.max(50, Math.min(140, bpm))
    stateRef.current.exercise.groove.tempoBpm = clamped
    setTempoBpm(clamped)
  }, [])

  const handleScrub = useCallback(
    (beat: number) => {
      const s = stateRef.current
      s.currentBeat = beat
      s.lastSynthStep = -1
      s.hitIds.clear()
      s.vibratoBonusIds.clear()
      for (const n of s.exercise.notes) {
        if (globalBeat(n) < beat - 0.1) {
          s.hitIds.add(n.id)
        }
      }
      if (stemPlayerRef.current) {
        const offsetSec = songFirstBeatSecRef.current + beat * (60 / s.exercise.groove.tempoBpm)
        stemPlayerRef.current.seek(offsetSec)
      }
      syncHudFromState()
    },
    [syncHudFromState],
  )

  const handleBarPillClick = useCallback(
    (bar: number) => {
      const s = stateRef.current
      s.selectedBarFilter = bar
      s.loopRange = null
      setSelectedBarFilter(bar)
      setLoopRange(null)
      if (bar > 0) {
        s.currentBeat = (bar - 1) * BEATS_PER_BAR
        s.lastSynthStep = -1
        s.hitIds.clear()
        s.vibratoBonusIds.clear()
        if (stemPlayerRef.current) {
          const offsetSec =
            songFirstBeatSecRef.current + s.currentBeat * (60 / s.exercise.groove.tempoBpm)
          stemPlayerRef.current.seek(offsetSec)
        }
      }
      syncHudFromState()
    },
    [syncHudFromState],
  )

  const handleSectionPillClick = useCallback(
    (startBar: number, endBar: number) => {
      const s = stateRef.current
      s.selectedBarFilter = 0
      s.loopRange = [startBar, endBar]
      setSelectedBarFilter(0)
      setLoopRange([startBar, endBar])
      s.currentBeat = (startBar - 1) * BEATS_PER_BAR
      s.lastSynthStep = -1
      s.hitIds.clear()
      s.vibratoBonusIds.clear()
      if (stemPlayerRef.current) {
        const offsetSec =
          songFirstBeatSecRef.current + s.currentBeat * (60 / s.exercise.groove.tempoBpm)
        stemPlayerRef.current.seek(offsetSec)
      }
      syncHudFromState()
    },
    [syncHudFromState],
  )

  const handleStemVolChange = useCallback((stem: StemName, vol: number) => {
    stemsRef.current[stem].vol = vol
    stemPlayerRef.current?.updateMix(stemsRef.current)
    setStems((prev) => ({ ...prev, [stem]: { ...prev[stem], vol } }))
  }, [])

  const handleStemMuteToggle = useCallback((stem: StemName) => {
    const nextMuted = !stemsRef.current[stem].muted
    stemsRef.current[stem].muted = nextMuted
    stemPlayerRef.current?.updateMix(stemsRef.current)
    setStems((prev) => ({ ...prev, [stem]: { ...prev[stem], muted: nextMuted } }))
  }, [])

  const handleStemSoloToggle = useCallback((target: StemName) => {
    const keys: StemName[] = ['drums', 'bass', 'chords', 'lead']
    const alreadySolo =
      !stemsRef.current[target].muted && keys.every((k) => k === target || stemsRef.current[k].muted)
    const nextStems = structuredClone(stemsRef.current)
    for (const k of keys) {
      nextStems[k].muted = alreadySolo ? false : k !== target
    }
    stemsRef.current = nextStems
    stemPlayerRef.current?.updateMix(nextStems)
    setStems(nextStems)
  }, [])

  const ingestDecodedSong = useCallback(
    async (arrayBuffer: ArrayBuffer, label: string, rawBlob?: Blob) => {
      setIsSeparating(true)
      try {
        const ctx = ensureAudioCtx()
        const decoded = await ctx.decodeAudioData(arrayBuffer)
        const mono = mixDownToMono(decoded)
        const transcribed = transcribeAudioToExercise(mono, decoded.sampleRate, {
          title: label.replace(/\.[^.]+$/, ''),
        })
        const separated = await separateStemsFromBuffer(ctx, decoded, label, undefined, rawBlob)

        stemPlayerRef.current?.dispose()
        stemPlayerRef.current = new StemAudioPlayer(ctx, separated, stemsRef.current)
        songFirstBeatSecRef.current = transcribed.firstBeatSec

        activeLessonIdRef.current = null
        setActiveLessonId(null)
        loadSession(transcribed.exercise, transcribed.backing, transcribed.detectedBpm, true)
        stateRef.current.isPlaying = true
        setIsPlaying(true)
        stemPlayerRef.current.start(transcribed.firstBeatSec)
        setLoadedSong({
          label,
          method: separated.method === 'demucs' ? 'HTDemucs' : 'DSP 4-Band',
        })
        appendChat(
          'ghost',
          `Casper split full "${label}" (${Math.round(decoded.duration)}s · ${transcribed.exercise.totalBars} bars) into Drums, Bass, Harmony, and Lead stems at ${transcribed.detectedBpm} BPM (Key of ${transcribed.exercise.groove.key}) and charted ${transcribed.exercise.notes.length} notes across the full track.`,
        )
      } catch (err) {
        console.error(err)
        appendChat(
          'ghost',
          `Could not decode or fetch "${label}". Check the audio format (MP3/WAV/OGG) or CORS permissions on remote URLs.`,
        )
      } finally {
        setIsSeparating(false)
      }
    },
    [appendChat, ensureAudioCtx, loadSession],
  )

  const handleLoadAudioFile = useCallback(
    (file: File) => {
      void file.arrayBuffer().then((buf) => ingestDecodedSong(buf, file.name, file))
    },
    [ingestDecodedSong],
  )

  const handleLoadAudioUrl = useCallback(
    (url: string) => {
      const label = url.split('/').pop()?.split('?')[0] || 'Remote Track'
      void fetch(url)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          return res.blob()
        })
        .then(async (blob) => {
          const buf = await blob.arrayBuffer()
          await ingestDecodedSong(buf, label, blob)
        })
        .catch((err) => {
          console.error(err)
          appendChat(
            'ghost',
            `Failed to load URL "${url}" (network or CORS blocked). Try dropping a local MP3/WAV file.`,
          )
        })
    },
    [appendChat, ingestDecodedSong],
  )

  const handleStartAcademyLesson = useCallback(
    (lesson: AcademyLesson) => {
      ensureAudioCtx()
      activeLessonIdRef.current = lesson.id
      setActiveLessonId(lesson.id)
      loadSession(lesson.exercise, lesson.backing)

      const s = stateRef.current
      s.score = 0
      s.streak = 0
      s.multiplier = 1
      s.isPlaying = true
      setIsPlaying(true)

      s.waitMode = lesson.recommendedWaitMode
      setWaitMode(lesson.recommendedWaitMode)

      syncHudFromState()
      appendChat(
        'ghost',
        `Started Academy ${lesson.number} — ${lesson.title} (${lesson.exercise.groove.tempoBpm} BPM). ${lesson.coachingTip}`,
      )
    },
    [appendChat, ensureAudioCtx, loadSession, syncHudFromState],
  )

  const triggerContextualHint = useCallback(
    (hintId: string) => {
      if (onboardingRef.current.phase !== 'idle') return
      if (onboardingRef.current.dismissedHints.includes(hintId)) return
      setActiveHintId((prev) => prev ?? hintId)
    },
    [],
  )

  const handleDismissHint = useCallback((hintId: string) => {
    setActiveHintId(null)
    setOnboarding((prev) => {
      const next = dismissContextualHint(prev, hintId)
      onboardingRef.current = next
      return next
    })
  }, [])

  const startMission001 = useCallback(() => {
    const { exercise: mEx, backing: mBack } = createMission001Session()
    activeLessonIdRef.current = null
    setActiveLessonId(null)
    loadSession(mEx, mBack)
    stateRef.current.isPlaying = false
    setIsPlaying(false)
    stateRef.current.waitMode = false
    setWaitMode(false)
    stateRef.current.currentBeat = 0

    missionStepRef.current = 0
    setMissionStep(0)
    missionMatchSinceRef.current = null
    missionAdvancingRef.current = false
    setMissionResults(Array.from({ length: 6 }, () => null))
    setMissionDetectionStatus(inputChainRef.current ? 'listening' : 'idle')

    setOnboarding((prev) => {
      const next = saveOnboardingState({ ...prev, phase: 'mission001', completed: false })
      onboardingRef.current = next
      return next
    })
    setActiveHintId(null)
    appendChat(
      'ghost',
      'Mission 001 started — Meet Your Guitar! Play each of the 6 open strings from Low E (6th) to High e (1st).',
    )
  }, [appendChat, loadSession])

  const handleStartFirstSession = useCallback(() => {
    setActiveSideTab('academy')
    setOnboarding((prev) => {
      const next = saveOnboardingState({ ...prev, phase: 'tour', tourStep: 0, completed: false })
      onboardingRef.current = next
      return next
    })
  }, [])

  const handleExploreFreely = useCallback(() => {
    setOnboarding((prev) => {
      const next = saveOnboardingState({ ...prev, phase: 'idle', completed: true })
      onboardingRef.current = next
      return next
    })
  }, [])

  const handleTourNext = useCallback(() => {
    const cur = onboardingRef.current.tourStep
    if (cur + 1 >= TOUR_STEPS.length) {
      startMission001()
      return
    }
    const nextStep = cur + 1
    if (TOUR_STEPS[nextStep]?.targetId === 'academy-index') {
      setActiveSideTab('academy')
    }
    setOnboarding((prev) => {
      const next = saveOnboardingState({ ...prev, phase: 'tour', tourStep: nextStep })
      onboardingRef.current = next
      return next
    })
  }, [startMission001])

  const handleTourBack = useCallback(() => {
    const cur = onboardingRef.current.tourStep
    const prevStep = Math.max(0, cur - 1)
    if (TOUR_STEPS[prevStep]?.targetId === 'academy-index') {
      setActiveSideTab('academy')
    }
    setOnboarding((prev) => {
      const next = saveOnboardingState({ ...prev, phase: 'tour', tourStep: prevStep })
      onboardingRef.current = next
      return next
    })
  }, [])

  const handleMissionHearTone = useCallback(
    (midi: number) => {
      const ctx = ensureAudioCtx()
      playGuideNote(ctx, midi, 0.75, 0.8, false)
    },
    [ensureAudioCtx],
  )

  const handleMissionManualAdvance = useCallback(() => {
    const curIdx = missionStepRef.current
    if (curIdx >= MISSION_001_STRINGS.length || missionAdvancingRef.current) return

    const mNote = stateRef.current.exercise.notes[curIdx]
    if (mNote) registerHit(mNote)

    setMissionResults((prev) => {
      const next = [...prev]
      next[curIdx] = 'manual'
      return next
    })

    const nextIdx = curIdx + 1
    missionStepRef.current = nextIdx
    setMissionStep(nextIdx)
    missionMatchSinceRef.current = null
    if (nextIdx < MISSION_001_STRINGS.length) {
      stateRef.current.currentBeat = nextIdx * 2
    } else {
      setOnboarding((prev) => {
        const next = saveOnboardingState({ ...prev, completed: true, mission001Completed: true })
        onboardingRef.current = next
        return next
      })
    }
  }, [registerHit])

  const handleFinishMissionToAcademy = useCallback(() => {
    setOnboarding((prev) => {
      const next = saveOnboardingState({ ...prev, phase: 'idle', completed: true, mission001Completed: true })
      onboardingRef.current = next
      return next
    })
    setActiveSideTab('academy')
    loadSession(PRESETS[DEFAULT_PRESET], PRESET_BACKING[DEFAULT_PRESET])
  }, [loadSession])

  const handleClearLoadedSong = useCallback(() => {
    stemPlayerRef.current?.dispose()
    stemPlayerRef.current = null
    songFirstBeatSecRef.current = 0
    setLoadedSong(null)
    loadSession(PRESETS[DEFAULT_PRESET], PRESET_BACKING[DEFAULT_PRESET])
    appendChat('ghost', 'Switched back to Casper Web Audio Backing Synth.')
  }, [appendChat, loadSession])

  const handleGhostPrompt = useCallback(
    (raw: string) => {
      const trimmed = raw.trim()
      if (!trimmed) return
      appendChat('user', trimmed)

      const actions = parseGhostIntent(trimmed, stateRef.current.exercise.groove.tempoBpm)
      for (const action of actions) {
        if (action.type === 'load_preset') {
          activeLessonIdRef.current = null
          setActiveLessonId(null)
          loadSession(PRESETS[action.presetId], PRESET_BACKING[action.presetId], action.tempoBpm)
          appendChat('ghost', action.reply)
        } else if (action.type === 'generate_exercise') {
          activeLessonIdRef.current = null
          setActiveLessonId(null)
          const { exercise: genEx, backing: genBack } = generateDynamicExercise(action.request)
          loadSession(genEx, genBack)
          appendChat('ghost', action.reply)
        } else if (action.type === 'stem_control') {
          const nextStems = structuredClone(stemsRef.current)
          for (const upd of action.updates) {
            if (upd.muted !== undefined) nextStems[upd.stem].muted = upd.muted
            if (upd.vol !== undefined) nextStems[upd.stem].vol = upd.vol
          }
          stemsRef.current = nextStems
          stemPlayerRef.current?.updateMix(nextStems)
          setStems(nextStems)
          appendChat('ghost', action.reply)
        } else if (action.type === 'transport_control') {
          const s = stateRef.current
          if (action.waitMode !== undefined) {
            s.waitMode = action.waitMode
            setWaitMode(action.waitMode)
          }
          if (action.isPlaying !== undefined) {
            if (action.isPlaying) ensureAudioCtx()
            s.isPlaying = action.isPlaying
            setIsPlaying(action.isPlaying)
          }
          if (action.tempoBpm !== undefined) {
            handleTempoChange(action.tempoBpm)
          }
          if (action.loopRange !== undefined) {
            s.loopRange = action.loopRange
            setLoopRange(action.loopRange)
            if (action.loopRange) {
              s.currentBeat = (action.loopRange[0] - 1) * BEATS_PER_BAR
              s.lastSynthStep = -1
            }
          }
          if (action.selectedBarFilter !== undefined) {
            s.selectedBarFilter = action.selectedBarFilter
            setSelectedBarFilter(action.selectedBarFilter)
          }
          if (action.starPower) {
            handleActivateStarPower()
          }
          syncHudFromState()
          appendChat('ghost', action.reply)
        } else if (action.type === 'calibrate_silence') {
          appendChat('ghost', action.reply)
          handleCalibrateFloor()
        }
      }
    },
    [
      appendChat,
      ensureAudioCtx,
      handleActivateStarPower,
      handleCalibrateFloor,
      handleTempoChange,
      loadSession,
      syncHudFromState,
    ],
  )

  const handleTourStepAction = useCallback(
    (step: TourStepConfig) => {
      if (step.id === 'playing-arena') {
        const { exercise: mEx, backing: mBack } = createMission001Session()
        loadSession(mEx, mBack)
      } else if (step.id === 'previz-map') {
        handleBarPillClick(2)
      } else if (step.id === 'band-director') {
        handleGhostPrompt('Ghost, give me a simple blues rhythm in A at 75 BPM')
      }
    },
    [handleBarPillClick, handleGhostPrompt, loadSession],
  )

  const spBtnClass = hud.starPowerActive
    ? 'btn btn-sp active'
    : hud.starPowerPct >= 50
      ? 'btn btn-sp ready'
      : 'btn btn-sp'

  const masteredCount = ACADEMY_LESSONS.filter((l) => academyProgress[l.id]?.completed).length

  const persistAudioPrefs = useCallback(
    (patch: Partial<AudioPrefs>) => {
      saveAudioPrefs({
        deviceId: patch.deviceId ?? selectedDeviceId,
        inputGain: patch.inputGain ?? dspConfigRef.current.inputGain,
        noiseGatePct: patch.noiseGatePct ?? dspConfigRef.current.noiseGatePct,
        clarityThreshold: patch.clarityThreshold ?? dspConfigRef.current.clarityThreshold,
        latencyOffsetMs: patch.latencyOffsetMs ?? dspConfigRef.current.latencyOffsetMs,
      })
    },
    [selectedDeviceId],
  )

  const handleLaunchStudio = useCallback(
    (payload: LaunchStudioPayload) => {
      ensureAudioCtx()
      setViewMode('studio')
      setScorecard(null)
      if (payload.exercise && payload.backing) {
        activeLessonIdRef.current = null
        setActiveLessonId(null)
        loadSession(payload.exercise, payload.backing)
        stateRef.current.isPlaying = true
        stateRef.current.lastSynthStep = -1
        setIsPlaying(true)
        setOnboarding((prev) => {
          const next = saveOnboardingState({ ...prev, phase: 'idle', completed: true })
          onboardingRef.current = next
          return next
        })
        appendChat(
          'ghost',
          `Loaded "${payload.exercise.title}" (${payload.exercise.groove.tempoBpm} BPM) — band is live. Ready when you are.`,
        )
        return
      }
      if (payload.startMode === 'mission001') {
        startMission001()
      } else if (payload.startMode === 'tour') {
        handleStartFirstSession()
      } else if (payload.startMode === 'academy') {
        setOnboarding((prev) => {
          const next = saveOnboardingState({ ...prev, phase: 'idle', completed: true })
          onboardingRef.current = next
          return next
        })
        setActiveSideTab('academy')
      } else {
        setOnboarding((prev) => {
          const next = saveOnboardingState({ ...prev, phase: 'idle', completed: true })
          onboardingRef.current = next
          return next
        })
        stateRef.current.lastSynthStep = -1
        stateRef.current.isPlaying = true
        setIsPlaying(true)
      }
    },
    [appendChat, ensureAudioCtx, handleStartFirstSession, loadSession, startMission001],
  )

  const handleGoHome = useCallback(() => {
    stateRef.current.isPlaying = false
    setIsPlaying(false)
    stemPlayerRef.current?.stop()
    setScorecard(null)
    setViewMode('landing')
  }, [])

  const currentLessonIndex = scorecard
    ? ACADEMY_LESSONS.findIndex((l) => l.id === scorecard.lesson.id)
    : -1
  const nextAcademyLesson =
    currentLessonIndex >= 0 && currentLessonIndex + 1 < ACADEMY_LESSONS.length
      ? ACADEMY_LESSONS[currentLessonIndex + 1]
      : null

  if (viewMode === 'landing') {
    return <LandingPage onLaunchStudio={handleLaunchStudio} masteredCount={masteredCount} />
  }

  return (
    <div className="studio-layout">
      <div className={`app-shell${focusMode && onboarding.phase !== 'tour' ? ' focus-mode' : ''}`}>
      {/* Non-Blocking Left Expandable Navigation Rail & Drawer */}
      <SideNavDrawer
        activeTab={activeSideTab}
        onSelectTab={setActiveSideTab}
        masteredCount={masteredCount}
        totalLessons={ACADEMY_LESSONS.length}
        isAudioConnected={isAudioConnected}
        hasLoadedSong={loadedSong !== null}
        score={hud.score}
        streak={hud.streak}
        multiplier={hud.multiplier}
        starPowerPct={hud.starPowerPct}
        starPowerActive={hud.starPowerActive}
        pitchText={hud.pitchText}
        exerciseTitle={exercise.title}
        exerciseSubtitle={exercise.subtitle}
        onStartTour={handleStartFirstSession}
        onStartMission001={startMission001}
        onGoHome={handleGoHome}
        mission001Completed={onboarding.mission001Completed}
      >
        {activeSideTab === 'academy' && (
          <AcademyIndex
            activeLessonId={activeLessonId}
            progress={academyProgress}
            onStartLesson={handleStartAcademyLesson}
            onClose={() => setActiveSideTab(null)}
            onInspectLesson={() => triggerContextualHint('academy_lesson')}
          />
        )}
        {activeSideTab === 'ghost' && (
          <GhostConsole
            messages={messages}
            onSubmitPrompt={handleGhostPrompt}
            inputRef={ghostInputRef}
          />
        )}
        {(activeSideTab === 'audio' || activeSideTab === 'stems') && (
          <AudioAndCasperPanel
            devices={devices}
            selectedDeviceId={selectedDeviceId}
            onSelectDevice={(id) => {
              setSelectedDeviceId(id)
              persistAudioPrefs({ deviceId: id })
            }}
            audioStatus={audioStatus}
            onConnectAudio={handleConnectAudio}
            onCalibrateFloor={handleCalibrateFloor}
            isCalibrating={isCalibrating}
            tuner={tuner}
            inputGain={inputGain}
            onGainChange={(val) => {
              dspConfigRef.current.inputGain = val
              setInputGain(val)
              persistAudioPrefs({ inputGain: val })
              if (inputChainRef.current) {
                inputChainRef.current.gainNode.gain.value = val
              }
            }}
            noiseGatePct={noiseGatePct}
            onGateChange={(val) => {
              dspConfigRef.current.noiseGatePct = val
              setNoiseGatePct(val)
              persistAudioPrefs({ noiseGatePct: val })
            }}
            clarityThreshold={clarityThreshold}
            onClarityChange={(val) => {
              dspConfigRef.current.clarityThreshold = val
              setClarityThreshold(val)
              persistAudioPrefs({ clarityThreshold: val })
            }}
            latencyOffsetMs={latencyOffsetMs}
            onLatencyChange={(val) => {
              dspConfigRef.current.latencyOffsetMs = val
              setLatencyOffsetMs(val)
              persistAudioPrefs({ latencyOffsetMs: val })
            }}
            stems={stems}
            onStemVolChange={handleStemVolChange}
            onStemMuteToggle={handleStemMuteToggle}
            onStemSoloToggle={handleStemSoloToggle}
            loadedSong={loadedSong}
            isSeparating={isSeparating}
            onLoadAudioFile={handleLoadAudioFile}
            onLoadAudioUrl={handleLoadAudioUrl}
            onClearLoadedSong={handleClearLoadedSong}
            onInspectTuner={() => triggerContextualHint('tuner')}
            viewMode={activeSideTab}
          />
        )}
      </SideNavDrawer>

      {/* Mission 001 — Meet Your Guitar (First Guided Exercise) */}
      {onboarding.phase === 'mission001' && (
        <Mission001Panel
          currentStringIdx={missionStep}
          completedStrings={missionResults}
          isAudioConnected={isAudioConnected}
          tuner={tuner}
          detectionStatus={missionDetectionStatus}
          onConnectAudio={handleConnectAudio}
          onHearTone={handleMissionHearTone}
          onManualAdvance={handleMissionManualAdvance}
          onFinishToAcademy={handleFinishMissionToAcademy}
          onReplayMission={startMission001}
          onExitMission={handleFinishMissionToAcademy}
        />
      )}

      {/* Layer 1: Phrase Pre-Visualization Overview (above Hero Stage) */}
      <section className="panel" data-tour="previz-map">
        <div className="panel-header">
          <div className="panel-title">
            Phrase map · Select a bar to loop or tap the timeline to seek
          </div>
          <div className="panel-meta">
            {hud.playheadText}
            {loopRange ? ` · Loop Bars ${loopRange[0]}–${loopRange[1]}` : ''}
            {waitingNoteText ? ` · ${waitingNoteText}` : ''}
          </div>
        </div>
        <div className="bar-pills">
          <button
            type="button"
            className={`bar-pill ${selectedBarFilter === 0 && !loopRange ? 'active' : ''}`}
            onClick={() => handleBarPillClick(0)}
          >
            All Bars ({exercise.totalBars})
          </button>
          {exercise.totalBars <= 16
            ? exercise.groove.chordProgression.map((chord, idx) => {
                const barNum = idx + 1
                const inLoop = loopRange ? barNum >= loopRange[0] && barNum <= loopRange[1] : false
                return (
                  <button
                    key={`${barNum}-${chord}`}
                    type="button"
                    className={`bar-pill ${selectedBarFilter === barNum || inLoop ? 'active' : ''}`}
                    onClick={() => handleBarPillClick(barNum)}
                  >
                    Bar {barNum} · {chord}
                  </button>
                )
              })
            : Array.from({ length: Math.ceil(exercise.totalBars / 8) }, (_, secIdx) => {
                const startBar = secIdx * 8 + 1
                const endBar = Math.min(exercise.totalBars, (secIdx + 1) * 8)
                const isSectionActive =
                  loopRange?.[0] === startBar && loopRange?.[1] === endBar
                return (
                  <button
                    key={`sec-${startBar}-${endBar}`}
                    type="button"
                    className={`bar-pill ${isSectionActive ? 'active' : ''}`}
                    onClick={() => handleSectionPillClick(startBar, endBar)}
                  >
                    Bars {startBar}–{endBar}
                  </button>
                )
              })}
        </div>
        <PreVizMap stateRef={stateRef} onScrub={handleScrub} />
      </section>

      {/* Layer 2 & 3 Hero Stage: Architectural Telemetry Rails + 3D Guitar Neck + Fretboard Radar */}
      <section className={`stage-panel ${isExpandedStage ? 'expanded' : ''}`}>
        <div className="stage-topbar">
          <div className="stage-topbar-left">
            <span className="stage-track-title">{exercise.title}</span>
            {!zoneView && <span className="stage-chord-badge font-mono-tabular">{hud.currentChord}</span>}
            <span className="panel-meta font-mono-tabular">{hud.playheadText}</span>
            {loadedSong && (
              <span className="brand-badge">Stems · {loadedSong.method}</span>
            )}
          </div>
          <div className="stage-topbar-right">
            <button type="button" className="btn" onClick={() => setZoneView(v => !v)}>
              {zoneView ? 'Classic' : 'Fret zone'}
            </button>
            <button type="button" className={`btn btn-toggle ${focusMode ? 'active' : ''}`}
              aria-pressed={focusMode} onClick={() => setFocusMode(v => !v)}
              title="Toggle the practice maps and side meters">
              {focusMode ? 'Show tools' : 'Focus'}
            </button>
            {isExpandedStage && (
              <div className="stage-expanded-hud font-mono-tabular">
                <span>Score {hud.score.toLocaleString()}</span>
                <span>Streak {hud.streak} · {hud.multiplier}x</span>
                <span>{hud.starPowerActive ? 'STAR 2X!' : `Star ${Math.round(hud.starPowerPct)}%`}</span>
              </div>
            )}
            <button
              type="button"
              className={`btn stage-expand-btn ${isExpandedStage ? 'btn-toggle active' : ''}`}
              onClick={() => setIsExpandedStage((v) => !v)}
              aria-pressed={isExpandedStage}
              title={isExpandedStage ? 'Exit Immersive View (Esc)' : 'Expand Immersive Stage (F)'}
            >
              {isExpandedStage ? (
                <>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" />
                  </svg>
                  Exit full view
                </>
              ) : (
                <>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
                  </svg>
                  Full view
                </>
              )}
            </button>
          </div>
        </div>

        <div className="stage-summary">
          <span>{hud.techniqueLabel}</span>
          <span>{hud.accuracyPct}% accuracy</span>
          <span>{hud.streak} streak</span>
        </div>
        <div className="hero-stage">
          <LeftStageRail
            tempoBpm={tempoBpm}
            accuracyPct={hud.accuracyPct}
            currentChord={hud.currentChord}
            techniqueLabel={hud.techniqueLabel}
            isPlaying={isPlaying}
            signalLevelPct={hud.signalPct}
          />

          <div className="highway-canvas-host" data-tour="playing-arena">
            {zoneView ? <FretStage stateRef={stateRef} /> : <HighwayCanvas stateRef={stateRef} />}
          </div>

          <RightStageRail
            streak={hud.streak}
            accuracyPct={hud.accuracyPct}
            tempoBpm={tempoBpm}
            beatInBar={hud.beatInBarNum}
            exercise={exercise}
            activeTarget={hud.targetNote}
            onInspectNeckRadar={() => triggerContextualHint('neck_radar')}
          />
        </div>

        <div className="fretboard-strip-wrap">
          <div className="fretboard-strip-meta">
            <span>
              Scale: <strong>{exercise.groove.key} {exercise.groove.mode.replace('_', ' ')}</strong>
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>Triad Map</span>
              <button
                type="button"
                className="chip"
                onClick={() => setShowStringGutter((v) => !v)}
                title="Toggle left string labels"
              >
                {showStringGutter ? 'Hide Labels' : 'Show Labels'}
              </button>
            </div>
          </div>
          <FretboardRadar stateRef={stateRef} showStringGutter={showStringGutter} />
        </div>

        <div className="transport-bar" data-tour="performance-controls">
          <div className="transport-buttons">
            <button type="button" className="btn btn-primary" onClick={handleTogglePlay}>
              {isPlaying ? '⏸ Pause Groove' : '▶ Play Groove'}
            </button>
            <button
              type="button"
              className={`${spBtnClass} extra-control`}
              onMouseEnter={() => triggerContextualHint('star_power')}
              onClick={handleActivateStarPower}
            >
              ⚡ Star Power (Space)
            </button>
            <button
              type="button"
              className={`btn btn-toggle ${waitMode ? 'active' : ''}`}
              onClick={handleToggleWaitMode}
            >
              Wait Mode
            </button>
            <button
              type="button"
              className="btn extra-control"
              onClick={handleDemoHit}
              title="Simulate hitting current target note if no guitar is plugged in"
            >
              Simulate Hit
            </button>
          </div>

          <div className="tempo-box">
            <span>Tempo</span>
            <input
              type="range"
              min={50}
              max={140}
              value={tempoBpm}
              onChange={(e) => handleTempoChange(Number(e.target.value))}
            />
            <span className="tempo-val">{tempoBpm} BPM</span>
          </div>
        </div>
      </section>

      {/* First Launch Welcome, Guided Spotlight Tour & Contextual Hints */}
      {onboarding.phase === 'welcome' && (
        <WelcomeOverlay
          onStartSession={handleStartFirstSession}
          onExploreFreely={handleExploreFreely}
        />
      )}

      {onboarding.phase === 'tour' && (
        <GuidedTourSpotlight
          stepIndex={onboarding.tourStep}
          onNext={handleTourNext}
          onBack={handleTourBack}
          onSkip={handleExploreFreely}
          onStepAction={handleTourStepAction}
        />
      )}

      <ContextualHintToast hintId={activeHintId} onDismiss={handleDismissHint} />

      {scorecard && (
        <LessonScorecardModal
          lesson={scorecard.lesson}
          score={scorecard.score}
          hits={scorecard.hits}
          totalNotes={scorecard.totalNotes}
          accuracyPct={scorecard.accuracyPct}
          vibratoHits={scorecard.vibratoHits}
          tempoBpm={scorecard.tempoBpm}
          hasNextLesson={nextAcademyLesson !== null}
          onRetrySlower={() => {
            const slowerBpm = Math.max(50, scorecard.tempoBpm - 10)
            const lesson = scorecard.lesson
            setScorecard(null)
            handleStartAcademyLesson(lesson)
            handleTempoChange(slowerBpm)
          }}
          onReplaySame={() => {
            const bpm = scorecard.tempoBpm
            const lesson = scorecard.lesson
            setScorecard(null)
            handleStartAcademyLesson(lesson)
            handleTempoChange(bpm)
          }}
          onNextLesson={() => {
            if (!nextAcademyLesson) {
              setScorecard(null)
              return
            }
            const nextL = nextAcademyLesson
            setScorecard(null)
            handleStartAcademyLesson(nextL)
          }}
          onClose={() => setScorecard(null)}
        />
      )}
      </div>
    </div>
  )
}

export default App
