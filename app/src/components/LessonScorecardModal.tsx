import type { AcademyLesson } from '../academy/curriculum'

interface LessonScorecardModalProps {
  lesson: AcademyLesson
  score: number
  hits: number
  totalNotes: number
  accuracyPct: number
  vibratoHits: number
  tempoBpm: number
  hasNextLesson: boolean
  onRetrySlower: () => void
  onReplaySame: () => void
  onNextLesson: () => void
  onClose: () => void
}

export function LessonScorecardModal({
  lesson,
  score,
  hits,
  totalNotes,
  accuracyPct,
  vibratoHits,
  tempoBpm,
  hasNextLesson,
  onRetrySlower,
  onReplaySame,
  onNextLesson,
  onClose,
}: LessonScorecardModalProps) {
  const passed = accuracyPct >= 75

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Lesson Scorecard"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 62,
        background: 'rgba(4, 7, 15, 0.72)',
        backdropFilter: 'blur(6px)',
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
          background: '#141724',
          border: '1px solid rgba(34, 211, 238, 0.28)',
          borderRadius: '18px',
          padding: '24px',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.65)',
          color: '#f4f4f8',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
          <div>
            <div
              style={{
                fontSize: '0.74rem',
                fontWeight: 700,
                color: passed ? '#34d399' : '#22d3ee',
              }}
            >
              {passed ? 'Lesson Mastered (75%+)' : 'Phrase Complete — Keep Building Consistency'}
            </div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: '4px' }}>
              {lesson.number} · {lesson.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#9a9ab0',
              fontSize: '0.8rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Close
          </button>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '10px',
            marginTop: '16px',
            marginBottom: '16px',
          }}
        >
          <div className="hud-card">
            <div className="label">Accuracy</div>
            <div className="value">{accuracyPct}%</div>
          </div>
          <div className="hud-card">
            <div className="label">Notes Hit</div>
            <div className="value">
              {hits}/{totalNotes}
            </div>
          </div>
          <div className="hud-card">
            <div className="label">Score</div>
            <div className="value">{score.toLocaleString()}</div>
          </div>
        </div>

        <div
          style={{
            background: '#0b0e17',
            border: '1px solid rgba(148, 163, 184, 0.16)',
            borderRadius: '12px',
            padding: '12px 14px',
            fontSize: '0.82rem',
            color: '#a6adbf',
            marginBottom: '18px',
          }}
        >
          <strong style={{ color: '#f4f4f8' }}>Ghost Tip:</strong> {lesson.coachingTip}
          <div className="font-mono-tabular" style={{ marginTop: '6px', fontSize: '0.75rem', color: '#7f879e' }}>
            Tempo: {tempoBpm} BPM · Vibrato bonuses: {vibratoHits}
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'flex-end' }}>
          {tempoBpm > 50 && (
            <button type="button" className="btn" onClick={onRetrySlower}>
              Retry at {Math.max(50, tempoBpm - 10)} BPM
            </button>
          )}
          <button type="button" className="btn" onClick={onReplaySame}>
            Replay ({tempoBpm} BPM)
          </button>
          {hasNextLesson && (
            <button type="button" className="btn btn-primary" onClick={onNextLesson}>
              Next Lesson →
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
