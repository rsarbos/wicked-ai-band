import type { Exercise, NoteEvent } from '../types/music'
import { STRINGS, stringIdx } from '../types/music'

interface LeftStageRailProps {
  tempoBpm: number
  accuracyPct: number
  currentChord: string
  techniqueLabel: string
  isPlaying: boolean
  signalLevelPct: number
}

interface RightStageRailProps {
  streak: number
  accuracyPct: number
  tempoBpm: number
  beatInBar: number
  exercise: Exercise
  activeTarget: NoteEvent | null
  onInspectNeckRadar?: () => void
}

function SegmentedBar({ filledCount, total = 20, accent = false }: { filledCount: number; total?: number; accent?: boolean }) {
  return (
    <div className="seg-meter" aria-hidden="true">
      {Array.from({ length: total }, (_, idx) => (
        <span
          key={idx}
          className={`seg-bar ${idx < filledCount ? (accent ? 'accent' : 'filled') : ''}`}
        />
      ))}
    </div>
  )
}

export function LeftStageRail({
  tempoBpm,
  accuracyPct,
  currentChord,
  techniqueLabel,
  isPlaying,
  signalLevelPct,
}: LeftStageRailProps) {
  const tempoFilled = Math.max(2, Math.min(20, Math.round(((tempoBpm - 40) / 110) * 20)))
  const signalFilled = Math.max(1, Math.min(18, Math.round((signalLevelPct / 100) * 18)))

  return (
    <aside className="stage-rail">
      <div className="rail-top-badge">
        <svg width="20" height="22" viewBox="0 0 24 26" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M8 23h8l-2-19h-4L8 23z" />
          <path d="M12 19l5-10" strokeLinecap="round" />
          <circle cx="15" cy="13" r="1.4" fill="currentColor" />
        </svg>
        <span>4/4</span>
        <svg width="28" height="16" viewBox="0 0 28 16" fill="none" stroke={isPlaying ? '#22d3ee' : '#7f879e'} strokeWidth="1.4">
          <path d="M1 8h4l2-5 3 10 3-12 3 14 3-9 2 4h6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>

      <div style={{ display: 'flex', gap: '10px', alignItems: 'stretch' }}>
        {/* Vertical segmented level meter */}
        <div
          style={{
            width: '8px',
            display: 'flex',
            flexDirection: 'column-reverse',
            gap: '2px',
            padding: '2px 0',
          }}
          title="Live input & groove activity level"
        >
          {Array.from({ length: 18 }, (_, i) => (
            <span
              key={i}
              style={{
                flex: 1,
                borderRadius: '1px',
                background: i < signalFilled ? '#22d3ee' : 'rgba(148, 163, 184, 0.14)',
              }}
            />
          ))}
        </div>

        <div className="rail-metric-block" style={{ flex: 1 }}>
          <div>
            <div className="rail-label">Tempo: {tempoBpm} BPM</div>
            <SegmentedBar filledCount={tempoFilled} />
          </div>

          <div>
            <div className="rail-label">Accuracy</div>
            <div className="rail-value large">{accuracyPct}%</div>
          </div>

          <div>
            <div className="rail-label">Current Chord · {currentChord}</div>
            <div className="rail-value">Technique:</div>
            <div style={{ fontSize: '0.96rem', color: '#a6adbf', fontWeight: 400 }}>
              {techniqueLabel}
            </div>
          </div>
        </div>
      </div>
    </aside>
  )
}

function articulationSymbol(n: NoteEvent | null): string {
  if (!n) return '(∿)'
  if (n.articulation === 'bend') return '↗'
  if (n.articulation === 'slide') return '╱'
  if (n.articulation === 'hopo') return '⌒'
  if (n.vibratoExpected) return '(∿)'
  return '•'
}

export function RightStageRail({
  streak,
  accuracyPct,
  tempoBpm,
  beatInBar,
  activeTarget,
  onInspectNeckRadar,
}: RightStageRailProps) {
  const pulseBars = Math.max(2, Math.round((beatInBar / 4) * 20))
  const baseFret = activeTarget && activeTarget.fret > 0 ? Math.max(1, activeTarget.fret - 1) : 1
  const activeStringIdx = activeTarget ? stringIdx(activeTarget.string) : 2
  const glyph = articulationSymbol(activeTarget)

  return (
    <aside className="stage-rail">
      <div style={{ textAlign: 'right' }}>
        <div style={{ fontSize: '0.92rem', fontWeight: 600, color: '#f4f4f8' }}>Streak: {streak}</div>
        <div style={{ fontSize: '0.92rem', fontWeight: 500, color: '#a6adbf' }}>
          Success: {accuracyPct}%
        </div>
        <div style={{ marginTop: '8px', textAlign: 'left' }}>
          <div className="rail-label">Metronome: {Math.round(tempoBpm / 8)}</div>
          <SegmentedBar filledCount={pulseBars} accent />
        </div>
      </div>

      {/* Enlarged E A D G B e Articulation & Position Map */}
      <div
        className="mini-neck-card"
        data-tour="neck-radar"
        onMouseEnter={onInspectNeckRadar}
        onClick={onInspectNeckRadar}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '8px',
            fontSize: '0.7rem',
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            color: '#9a9ab0',
          }}
        >
          <span>2D Neck Radar</span>
          <span style={{ color: '#22d3ee' }}>
            {activeTarget ? `${activeTarget.noteName} · F${activeTarget.fret}` : 'Ready'}
          </span>
        </div>

        <div className="mini-neck-header">
          <span />
          {STRINGS.map((s) => (
            <span key={s.num}>{s.short}</span>
          ))}
          <span />
        </div>

        {[0, 1, 2, 3, 4].map((offset) => {
          const fretNum = baseFret + offset
          const isTargetRow = activeTarget ? activeTarget.fret === fretNum : offset === 2
          return (
            <div
              key={offset}
              className="mini-neck-row"
              style={
                isTargetRow
                  ? {
                      background: 'rgba(34, 211, 238, 0.1)',
                      borderRadius: '6px',
                    }
                  : undefined
              }
            >
              <span
                style={{
                  color: isTargetRow ? '#f4f4f8' : '#7f879e',
                  fontSize: '0.74rem',
                  fontWeight: isTargetRow ? 700 : 500,
                }}
              >
                Fret {fretNum}
              </span>
              <div className="mini-neck-fret-bar">
                {STRINGS.map((s, sIdx) => {
                  const isActiveCell = isTargetRow && sIdx === activeStringIdx
                  return (
                    <span
                      key={s.num}
                      style={{
                        width: isActiveCell ? '14px' : '2px',
                        height: isActiveCell ? '14px' : '34px',
                        borderRadius: isActiveCell ? '999px' : '0',
                        background: isActiveCell ? s.color : 'rgba(148, 163, 184, 0.25)',
                        border: isActiveCell ? '2px solid #f4f4f8' : 'none',
                        boxShadow: isActiveCell ? `0 0 12px ${s.color}` : 'none',
                        outline: isActiveCell ? '1.5px dashed rgba(34, 211, 238, 0.65)' : 'none',
                        outlineOffset: isActiveCell ? '3px' : '0',
                        zIndex: isActiveCell ? 2 : 1,
                      }}
                    />
                  )
                })}
              </div>
              <span
                style={{
                  textAlign: 'right',
                  fontSize: '0.78rem',
                  color: isTargetRow ? '#f4f4f8' : '#7f879e',
                  fontWeight: isTargetRow ? 700 : 500,
                }}
              >
                {offset + 1} {isTargetRow ? glyph : offset % 2 === 0 ? '↗' : '(∿)'}
              </span>
            </div>
          )
        })}

        <div className="mini-neck-header" style={{ marginTop: '6px', marginBottom: 0 }}>
          <span />
          {STRINGS.map((s) => (
            <span key={s.num}>{s.short}</span>
          ))}
          <span />
        </div>
      </div>
    </aside>
  )
}
