import { useState } from 'react'
import type { AcademyLesson, AcademyLevel, AcademyProgressMap } from '../academy/curriculum'
import { ACADEMY_LESSONS, ACADEMY_TRACKS } from '../academy/curriculum'

interface AcademyIndexProps {
  activeLessonId: string | null
  progress: AcademyProgressMap
  onStartLesson: (lesson: AcademyLesson) => void
  onClose?: () => void
  onInspectLesson?: () => void
}

const LEVELS: Array<'All' | AcademyLevel> = ['All', 'Beginner', 'Intermediate', 'Pro']

export function AcademyIndex({
  activeLessonId,
  progress,
  onStartLesson,
  onClose,
  onInspectLesson,
}: AcademyIndexProps) {
  const [selectedLevel, setSelectedLevel] = useState<'All' | AcademyLevel>('All')

  const completedCount = ACADEMY_LESSONS.filter((l) => progress[l.id]?.completed).length
  const totalLessons = ACADEMY_LESSONS.length
  const visibleTracks = ACADEMY_TRACKS.filter(
    (t) => selectedLevel === 'All' || t.level === selectedLevel,
  )

  return (
    <section className="panel" aria-label="Wicked AI Band Academy Index" data-tour="academy-index">
      <div className="panel-header" style={{ marginBottom: '12px' }}>
        <div>
          <div className="panel-title" style={{ fontSize: '1rem' }}>
            Academy Index — Learn Guitar by Playing
          </div>
          <div className="panel-meta">
            Pick any track below to load the 3D highway, Fretboard Radar, and Ghost backing groove in 1 click
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span className="brand-badge">
            {completedCount} / {totalLessons} Mastered
          </span>
          {LEVELS.map((lvl) => (
            <button
              key={lvl}
              type="button"
              className={`bar-pill ${selectedLevel === lvl ? 'active' : ''}`}
              onClick={() => setSelectedLevel(lvl)}
              style={{ padding: '4px 11px', fontSize: '0.75rem' }}
            >
              {lvl}
            </button>
          ))}
          {onClose && (
            <button type="button" className="chip" onClick={onClose}>
              Collapse
            </button>
          )}
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: '12px',
        }}
      >
        {visibleTracks.map((track) => {
          const trackLessons = ACADEMY_LESSONS.filter((l) => l.trackId === track.id)
          const trackMastered = trackLessons.filter((l) => progress[l.id]?.completed).length

          return (
            <div
              key={track.id}
              style={{
                background: '#ffffff',
                border: '1px solid rgba(15, 23, 42, 0.1)',
                borderTop: `3px solid ${track.accentColor}`,
                borderRadius: '12px',
                padding: '12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '6px' }}>
                <div>
                  <div style={{ fontSize: '0.86rem', fontWeight: 700, color: '#0f172a' }}>
                    {track.title}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '2px' }}>
                    {track.subtitle}
                  </div>
                </div>
                <span
                  style={{
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    padding: '2px 7px',
                    borderRadius: '999px',
                    background: 'rgba(15, 23, 42, 0.05)',
                    color: '#334155',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {trackMastered}/{trackLessons.length}
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '2px' }}>
                {trackLessons.map((lesson) => {
                  const stat = progress[lesson.id]
                  const isActive = activeLessonId === lesson.id
                  return (
                    <div
                      key={lesson.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        padding: '8px 10px',
                        borderRadius: '9px',
                        background: isActive ? 'rgba(37, 99, 235, 0.08)' : '#f8fafc',
                        border: isActive
                          ? '1px solid rgba(37, 99, 235, 0.45)'
                          : '1px solid rgba(15, 23, 42, 0.08)',
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: '0.79rem',
                            fontWeight: 600,
                            color: '#0f172a',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '5px',
                            flexWrap: 'wrap',
                          }}
                        >
                          <span style={{ color: track.accentColor }}>{lesson.number}</span>
                          <span>{lesson.title}</span>
                          {stat?.completed && (
                            <span
                              style={{
                                fontSize: '0.66rem',
                                fontWeight: 700,
                                color: '#059669',
                                background: 'rgba(5, 150, 105, 0.12)',
                                padding: '1px 6px',
                                borderRadius: '999px',
                              }}
                            >
                              ✓ {stat.bestAccuracy}%
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '2px' }}>
                          {lesson.exercise.groove.tempoBpm} BPM · {lesson.focusTags.join(' · ')}
                          {stat && !stat.completed && stat.bestScore > 0
                            ? ` · Best ${stat.bestScore.toLocaleString()}`
                            : ''}
                        </div>
                      </div>

                      <button
                        type="button"
                        className={`btn ${isActive ? 'btn-toggle active' : 'btn-primary'}`}
                        style={{ padding: '5px 11px', fontSize: '0.74rem', flexShrink: 0 }}
                        onMouseEnter={onInspectLesson}
                        onClick={() => onStartLesson(lesson)}
                      >
                        {isActive ? 'Playing' : 'Play →'}
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
