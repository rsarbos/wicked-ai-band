// Ghost conversational intent parser (spec §6):
// Deterministic parser with optional LLM function-calling hook and dynamic generation fallback.
import type { GrooveMode, GrooveStyle, StemName } from '../types/music'
import type { DynamicExerciseRequest } from './exerciseGenerator'

export type GhostAction =
  | {
      type: 'load_preset'
      presetId: 'adorian' | 'gbass' | 'banchor' | 'elydian'
      tempoBpm?: number
      reply: string
    }
  | {
      type: 'generate_exercise'
      request: DynamicExerciseRequest
      reply: string
    }
  | {
      type: 'stem_control'
      updates: Array<{ stem: StemName; muted?: boolean; vol?: number }>
      reply: string
    }
  | {
      type: 'transport_control'
      waitMode?: boolean
      isPlaying?: boolean
      tempoBpm?: number
      loopRange?: [number, number] | null
      selectedBarFilter?: number
      starPower?: boolean
      reply: string
    }
  | {
      type: 'calibrate_silence'
      reply: string
    }

const ALL_STEMS: StemName[] = ['drums', 'bass', 'chords', 'lead']

function parseStemNames(text: string): StemName[] {
  const found: StemName[] = []
  if (/\bdrums?\b|\bkit\b|\bbeats?\b/.test(text)) found.push('drums')
  if (/\bbass\b/.test(text)) found.push('bass')
  if (/\bchords?\b|\bharmony\b|\bpads?\b/.test(text)) found.push('chords')
  if (/\blead\b|\bguide\b|\bguitar\b|\bmelody\b/.test(text)) found.push('lead')
  return found
}

function parseKey(text: string): string | null {
  // Match "in G", "in C#", "in Bb", or "E9", "Am7", "F# dorian"
  const inMatch = text.match(/\bin\s+([a-g][#b]?)\b/i)
  if (inMatch) return inMatch[1].toUpperCase()

  const modeKeyMatch = text.match(
    /\b([a-g][#b]?)\s*(?:m7|maj7|7|9|11|minor|major|dorian|mixolydian|lydian|pentatonic|blues)\b/i,
  )
  if (modeKeyMatch) return modeKeyMatch[1].toUpperCase()

  return null
}

function parseMode(text: string): GrooveMode {
  if (/lydian/.test(text)) return 'lydian'
  if (/dorian/.test(text)) return 'dorian'
  if (/mixolydian/.test(text)) return 'mixolydian'
  if (/blues/.test(text)) return 'blues'
  if (/minor\s*pentatonic|\bmin\s*pent/.test(text)) return 'minor_pentatonic'
  if (/major\s*pentatonic|\bmaj\s*pent/.test(text)) return 'major_pentatonic'
  if (/pentatonic/.test(text)) return 'minor_pentatonic'
  if (/bass\s+rhythm|bass\s+groove|9\b|7\b/.test(text)) return 'mixolydian'
  return 'dorian'
}

function parseStyle(text: string, mode: GrooveMode): GrooveStyle {
  if (/bass\s+rhythm|bass\s+groove|bassline/.test(text)) return 'bass_groove'
  if (/funk|funky|pocket/.test(text)) return 'funk_pocket'
  if (/blues|shuffle/.test(text)) return 'blues_shuffle'
  if (/ambient|drone|slow\s+pad|shimmer/.test(text)) return 'ambient_drone'
  if (mode === 'lydian') return 'ambient_drone'
  if (mode === 'mixolydian') return 'funk_pocket'
  if (mode === 'blues') return 'blues_shuffle'
  return 'rock_drive'
}

export function parseGhostIntent(rawPrompt: string, currentTempoBpm: number): GhostAction[] {
  const prompt = rawPrompt.trim()
  if (!prompt) return []
  const lower = prompt.toLowerCase()
  const actions: GhostAction[] = []

  // 1. Calibration command
  if (/calibrat|noise\s*floor|silence\s*floor/.test(lower)) {
    actions.push({
      type: 'calibrate_silence',
      reply: 'Running Casper 1-second silence floor calibration now.',
    })
  }

  // 2. Stem mixer control ("mute lead guitar", "unmute bass", "solo drums and bass", "boost bass")
  const hasStemVerb = /\b(mute|unmute|solo|boost|louder|quieter|lower|turn\s+up|turn\s+down)\b/.test(lower)
  const mentionedStems = parseStemNames(lower)
  if (hasStemVerb && mentionedStems.length > 0 && !/play\s+a\s+bass\s+rhythm/.test(lower)) {
    if (/\bsolo\b/.test(lower)) {
      const keep = new Set(mentionedStems)
      actions.push({
        type: 'stem_control',
        updates: ALL_STEMS.map((stem) => ({ stem, muted: !keep.has(stem) })),
        reply: `Soloed ${mentionedStems.join(' & ')} in Casper stem mixer.`,
      })
    } else if (/\bunmute\b/.test(lower)) {
      actions.push({
        type: 'stem_control',
        updates: mentionedStems.map((stem) => ({ stem, muted: false })),
        reply: `Unmuted ${mentionedStems.join(', ')}.`,
      })
    } else if (/\bmute\b/.test(lower)) {
      actions.push({
        type: 'stem_control',
        updates: mentionedStems.map((stem) => ({ stem, muted: true })),
        reply: `Muted ${mentionedStems.join(', ')}.`,
      })
    } else if (/boost|louder|turn\s+up/.test(lower)) {
      actions.push({
        type: 'stem_control',
        updates: mentionedStems.map((stem) => ({ stem, muted: false, vol: 1.0 })),
        reply: `Boosted ${mentionedStems.join(', ')} to 100%.`,
      })
    } else if (/quieter|lower|turn\s+down/.test(lower)) {
      actions.push({
        type: 'stem_control',
        updates: mentionedStems.map((stem) => ({ stem, vol: 0.35 })),
        reply: `Lowered ${mentionedStems.join(', ')} to 35%.`,
      })
    }
  }

  // 3. Transport / Loop / Wait Mode / Star Power commands
  const loopMatch = lower.match(/loop\s+bars?\s+(\d+)\s*(?:to|-|through)\s*(\d+)/)
  const singleBarMatch = lower.match(/loop\s+bar\s+(\d+)/)
  const clearLoop = /all\s+bars|clear\s+loop|unloop/.test(lower)
  const bpmMatch = lower.match(/(\d{2,3})\s*bpm/)
  const slowDownTo = lower.match(/(?:slow\s+down|speed\s+up|tempo|set\s+bpm)\s+(?:to\s+)?(\d{2,3})/)
  const explicitBpm = bpmMatch
    ? Math.max(50, Math.min(140, Number(bpmMatch[1])))
    : slowDownTo
      ? Math.max(50, Math.min(140, Number(slowDownTo[1])))
      : undefined

  const waitOn = /(?:turn\s+on|enable|activate)\s+wait\s*mode/.test(lower)
  const waitOff = /(?:turn\s+off|disable)\s+wait\s*mode/.test(lower)
  const playCmd = /^(?:ghost,?\s*)?(?:play|start|resume)(?:\s+groove)?$/i.test(lower)
  const pauseCmd = /\b(?:pause|stop)\b/.test(lower)
  const spCmd = /star\s*power|overdrive/.test(lower)

  const wantsGeneration =
    /give\s+me|play\s+a|groove|rhythm|lick|phrase|triad|switch|dorian|mixolydian|lydian|pentatonic|blues|in\s+[a-g]/i.test(
      lower,
    )

  if (loopMatch) {
    const start = Math.max(1, Math.min(4, Number(loopMatch[1])))
    const end = Math.max(start, Math.min(4, Number(loopMatch[2])))
    actions.push({
      type: 'transport_control',
      loopRange: [start, end],
      selectedBarFilter: start === end ? start : 0,
      reply: `Looping bars ${start} to ${end}.`,
    })
  } else if (singleBarMatch) {
    const bar = Math.max(1, Math.min(4, Number(singleBarMatch[1])))
    actions.push({
      type: 'transport_control',
      loopRange: [bar, bar],
      selectedBarFilter: bar,
      reply: `Isolating Bar ${bar} loop.`,
    })
  } else if (clearLoop) {
    actions.push({
      type: 'transport_control',
      loopRange: null,
      selectedBarFilter: 0,
      reply: 'Cleared bar loop — playing all bars.',
    })
  }

  if (waitOn || waitOff || playCmd || pauseCmd || spCmd || (explicitBpm !== undefined && !wantsGeneration)) {
    const parts: string[] = []
    if (waitOn) parts.push('Wait Mode enabled')
    if (waitOff) parts.push('Wait Mode disabled')
    if (playCmd) parts.push('Playback started')
    if (pauseCmd) parts.push('Playback paused')
    if (spCmd) parts.push('Star Power engaged')
    if (explicitBpm !== undefined && !wantsGeneration) parts.push(`Tempo set to ${explicitBpm} BPM`)

    actions.push({
      type: 'transport_control',
      ...(waitOn ? { waitMode: true } : {}),
      ...(waitOff ? { waitMode: false } : {}),
      ...(playCmd ? { isPlaying: true } : {}),
      ...(pauseCmd ? { isPlaying: false } : {}),
      ...(spCmd ? { starPower: true } : {}),
      ...(explicitBpm !== undefined && !wantsGeneration ? { tempoBpm: explicitBpm } : {}),
      reply: `${parts.join(' · ')}.`,
    })
  }

  // 4. Exercise Generation (or signature curriculum presets)
  if (wantsGeneration) {
    if (/(?:single[- ]anchor|ml121).*b\b|\bb\s+major.*minor.*switch/.test(lower)) {
      actions.push({
        type: 'load_preset',
        presetId: 'banchor',
        tempoBpm: explicitBpm,
        reply: `Loaded the B Single-Anchor Major ↔ Minor Pentatonic switch${explicitBpm ? ` at ${explicitBpm} BPM` : ''}. Watch the index-to-ring finger swap on bar 3.`,
      })
    } else if (/santana.*a\s+dorian|a\s+dorian\s+melodic\s+groove/.test(lower)) {
      actions.push({
        type: 'load_preset',
        presetId: 'adorian',
        tempoBpm: explicitBpm,
        reply: `Loaded A Dorian Melodic Groove${explicitBpm ? ` at ${explicitBpm} BPM` : ''}. Focus on the G-string fret 7 vibrato and B-string 5→7 slide.`,
      })
    } else {
      const parsedKey = parseKey(lower) ?? 'A'
      const mode = parseMode(lower)
      const style = parseStyle(lower, mode)
      const tempoBpm =
        explicitBpm ??
        (/slow/.test(lower)
          ? 65
          : /fast|upbeat/.test(lower)
            ? 112
            : style === 'bass_groove'
              ? 88
              : currentTempoBpm)

      const preferVibrato = /vibrato/.test(lower) ? true : undefined
      const preferBends = /bend/.test(lower) ? true : undefined
      const preferSlides = /slide/.test(lower) ? true : undefined
      const preferHopo = /hopo|hammer|pull|legato/.test(lower) ? true : undefined

      actions.push({
        type: 'generate_exercise',
        request: {
          key: parsedKey,
          mode,
          style,
          tempoBpm,
          preferVibrato,
          preferBends,
          preferSlides,
          preferHopo,
        },
        reply: `Generated a ${parsedKey} ${mode.replace('_', ' ')} ${style.replace('_', ' ')} at ${tempoBpm} BPM — Pre-Viz map, highway, backing synth, and Fretboard Radar updated.`,
      })
    }
  }

  if (actions.length === 0) {
    actions.push({
      type: 'generate_exercise',
      request: {
        key: 'A',
        mode: 'dorian',
        style: 'rock_drive',
        tempoBpm: explicitBpm ?? currentTempoBpm,
      },
      reply: `Generated a fresh A Dorian phrase at ${explicitBpm ?? currentTempoBpm} BPM. Try asking for any key/mode (e.g. "bass rhythm in G at 85 BPM"), stem mute/solo, or bar loops.`,
    })
  }

  return actions
}

export interface GhostLLMConfig {
  endpoint: string
  apiKey?: string
  model?: string
}

/**
 * Optional LLM function-calling hook (spec §6). Falls back deterministically to
 * parseGhostIntent() whenever no endpoint is configured or the request fails.
 */
export async function resolveGhostIntent(
  prompt: string,
  currentTempoBpm: number,
  llmConfig?: GhostLLMConfig,
): Promise<GhostAction[]> {
  if (!llmConfig?.endpoint) {
    return parseGhostIntent(prompt, currentTempoBpm)
  }

  try {
    const res = await fetch(llmConfig.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(llmConfig.apiKey ? { Authorization: `Bearer ${llmConfig.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: llmConfig.model ?? 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content:
              'You are Ghost, the Wicked AI Band musical director. Return JSON {"actions": [...]} matching GhostAction.',
          },
          { role: 'user', content: prompt },
        ],
        response_format: { type: 'json_object' },
      }),
    })
    if (!res.ok) return parseGhostIntent(prompt, currentTempoBpm)
    const data = (await res.json()) as {
      actions?: GhostAction[]
      choices?: Array<{ message?: { content?: string } }>
    }
    if (Array.isArray(data.actions) && data.actions.length > 0) {
      return data.actions
    }
    const content = data.choices?.[0]?.message?.content
    if (content) {
      const parsed = JSON.parse(content) as { actions?: GhostAction[] }
      if (Array.isArray(parsed.actions) && parsed.actions.length > 0) {
        return parsed.actions
      }
    }
  } catch {
    // Offline or CORS fallback
  }

  return parseGhostIntent(prompt, currentTempoBpm)
}
