import { useEffect, useRef, useState } from 'react'

export interface ChatMessage {
  id: string
  role: 'ghost' | 'user'
  text: string
}

interface GhostConsoleProps {
  messages: ChatMessage[]
  onSubmitPrompt: (prompt: string) => void
  inputRef: React.RefObject<HTMLInputElement | null>
}

interface SpeechRecognitionAlternativeLike {
  transcript: string
}

interface SpeechRecognitionResultLike {
  isFinal: boolean
  0: SpeechRecognitionAlternativeLike
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>
}

interface SpeechRecognitionLike {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike

function getSpeechRecognition(): SpeechRecognitionConstructor | null {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor
    webkitSpeechRecognition?: SpeechRecognitionConstructor
  }
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null
}

const PROMPT_CHIPS = [
  {
    label: '“Ghost, play a bass rhythm in G at 85 BPM”',
    prompt: 'Ghost, play a bass rhythm in G at 85 BPM',
  },
  {
    label: '“B Major/Minor anchor switch”',
    prompt: 'Single-anchor B Major to Minor pentatonic switch',
  },
  {
    label: '“E Lydian vibrato lead”',
    prompt: 'E Lydian bright melodic phrasing with long vibrato',
  },
  {
    label: '“Solo drums and bass”',
    prompt: 'solo drums and bass',
  },
  {
    label: '“Loop bars 1 to 2”',
    prompt: 'loop bars 1 to 2',
  },
]

export function GhostConsole({ messages, onSubmitPrompt, inputRef }: GhostConsoleProps) {
  const [draft, setDraft] = useState('')
  const [isListening, setIsListening] = useState(false)
  const [voiceSupported] = useState(() => typeof window !== 'undefined' && getSpeechRecognition() !== null)
  const logRef = useRef<HTMLDivElement>(null)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight
    }
  }, [messages])

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop()
      } catch {
        // ignore cleanup errors
      }
    }
  }, [])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = draft.trim()
    if (!trimmed) return
    onSubmitPrompt(trimmed)
    setDraft('')
  }

  const toggleVoice = () => {
    if (isListening) {
      try {
        recognitionRef.current?.stop()
      } catch {
        // ignore
      }
      setIsListening(false)
      return
    }

    const Recognition = getSpeechRecognition()
    if (!Recognition) return

    const rec = new Recognition()
    rec.lang = 'en-US'
    rec.interimResults = false
    rec.continuous = false
    rec.onresult = (ev) => {
      const last = ev.results[ev.results.length - 1]
      const transcript = last?.[0]?.transcript?.trim()
      if (transcript) {
        onSubmitPrompt(transcript)
      }
    }
    rec.onerror = () => setIsListening(false)
    rec.onend = () => setIsListening(false)

    recognitionRef.current = rec
    try {
      rec.start()
      setIsListening(true)
    } catch {
      setIsListening(false)
    }
  }

  return (
    <section className="panel" data-tour="ghost-console">
      <div className="panel-header">
        <div className="panel-title">Ghost &amp; Casper — Conversational Band Director</div>
        <div className="panel-meta">Say or type any groove, key, stem command, or loop</div>
      </div>

      <div className="chat-log" ref={logRef}>
        {messages.map((m) => (
          <div key={m.id} className={`msg ${m.role}`}>
            {m.role === 'ghost' ? (
              <>
                <strong>Ghost:</strong> {m.text}
              </>
            ) : (
              m.text
            )}
          </div>
        ))}
      </div>

      <div className="prompt-chips">
        {PROMPT_CHIPS.map((chip) => (
          <button
            key={chip.prompt}
            type="button"
            className="chip"
            onClick={() => onSubmitPrompt(chip.prompt)}
          >
            {chip.label}
          </button>
        ))}
      </div>

      <form className="chat-input-row" onSubmit={handleSubmit}>
        <input
          ref={inputRef}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="e.g. Ghost, play a bass rhythm in G at 85 BPM..."
        />
        {voiceSupported && (
          <button
            type="button"
            className={`btn btn-toggle ${isListening ? 'active' : ''}`}
            onClick={toggleVoice}
            title="Speak a command to Ghost (Web Speech API)"
          >
            {isListening ? 'Listening...' : 'Voice'}
          </button>
        )}
        <button type="submit" className="btn btn-primary">
          Send
        </button>
      </form>
    </section>
  )
}
