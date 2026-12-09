import { useState } from 'react'
import type { AcademyLesson, AcademyLevel, AcademyProgressMap } from '../academy/curriculum'
import { ACADEMY_LESSONS, ACADEMY_TRACKS } from '../academy/curriculum'
import type { AcademyPillarId } from '../academy/extendedModules'
import {
  ACADEMY_PILLARS,
  EXTENDED_ACADEMY_MODULES,
  buildExtendedModuleLesson,
  getExtendedModulesByPillar,
} from '../academy/extendedModules'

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
  const [catalogMode, setCatalogMode] = useState<'core' | 'extended'>('core')
  const [selectedLevel, setSelectedLevel] = useState<'All' | AcademyLevel>('All')
  const [selectedPillar, setSelectedPillar] = useState<AcademyPillarId>('triads')

  const completedCount = ACADEMY_LESSONS.filter((l) => progress[l.id]?.completed).length
  const totalLessons = ACADEMY_LESSONS.length
  const visibleTracks = ACADEMY_TRACKS.filter(
    (t) => selectedLevel === 'All' || t.level === selectedLevel,
  )
  const visibleExtendedModules = getExtendedModulesByPillar(selectedPillar).filter(
    (m) => selectedLevel === 'All' || m.level === selectedLevel,
  )

  return (
    <section className="panel" aria-label="Wicked AI Band Academy Index" data-tour="academy-index">
      <div className="panel-header" style={{ marginBottom: '12px' }}>
        <div>
          <div className="panel-title" style={{ fontSize: '1rem' }}>
            Academy Index — Learn Guitar by Playing
          </div>
          <div className="panel-meta">
            Pick any core track or extended theory module to load the 3D highway, Fretboard Radar, and backing groove
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span className="brand-badge">
            {completedCount} / {totalLessons} Mastered
          </span>
          <button
            type="button"
            className={`bar-pill ${catalogMode === 'core' ? 'active' : ''}`}
            onClick={() => setCatalogMode('core')}
            style={{ padding: '4px 11px', fontSize: '0.75rem' }}
          >
            Core Tracks ({totalLessons})
          </button>
          <button
            type="button"
            className={`bar-pill ${catalogMode === 'extended' ? 'active' : ''}`}
            onClick={() => setCatalogMode('extended')}
            style={{ padding: '4px 11px', fontSize: '0.75rem' }}
          >
            Extended Modules ({EXTENDED_ACADEMY_MODULES.length})
          </button>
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

      {catalogMode === 'core' ? (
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
                  background: '#141724',
                  border: '1px solid rgba(148, 163, 184, 0.16)',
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
                    <div style={{ fontSize: '0.86rem', fontWeight: 700, color: '#f4f4f8' }}>
                      {track.title}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: '#9a9ab0', marginTop: '2px' }}>
                      {track.subtitle}
                    </div>
                  </div>
                  <span
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      padding: '2px 7px',
                      borderRadius: '999px',
                      background: 'rgba(148, 163, 184, 0.12)',
                      color: '#cbd5e1',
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
                          background: isActive ? 'rgba(34, 211, 238, 0.12)' : '#0b0e17',
                          border: isActive
                            ? '1px solid rgba(34, 211, 238, 0.5)'
                            : '1px solid rgba(148, 163, 184, 0.12)',
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: '0.79rem',
                              fontWeight: 600,
                              color: '#f4f4f8',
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
                                  color: '#34d399',
                                  background: 'rgba(16, 185, 129, 0.16)',
                                  padding: '1px 6px',
                                  borderRadius: '999px',
                                }}
                              >
                                ✓ {stat.bestAccuracy}%
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '0.7rem', color: '#9a9ab0', marginTop: '2px' }}>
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
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {ACADEMY_PILLARS.map((pillar) => (
              <button
                key={pillar.id}
                type="button"
                className={`bar-pill ${selectedPillar === pillar.id ? 'active' : ''}`}
                onClick={() => setSelectedPillar(pillar.id)}
                style={{ padding: '4px 11px', fontSize: '0.75rem' }}
              >
                {pillar.label}
              </button>
            ))}
          </div>

          {visibleExtendedModules.length === 0 ? (
            <div
              style={{
                background: '#0b0e17',
                border: '1px solid rgba(148, 163, 184, 0.14)',
                borderRadius: '10px',
                padding: '16px',
                fontSize: '0.8rem',
                color: '#a6adbf',
              }}
            >
              No {selectedLevel} modules in this pillar yet—switch Level filter to{' '}
              <strong>All</strong> to view all {ACADEMY_PILLARS.find((p) => p.id === selectedPillar)?.label} modules.
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: '10px',
              }}
            >
              {visibleExtendedModules.map((mod) => {
                const stat = progress[mod.id]
                const isActive = activeLessonId === mod.id
                return (
                  <div
                    key={mod.id}
                    style={{
                      background: '#141724',
                      border: isActive
                        ? '1px solid rgba(34, 211, 238, 0.55)'
                        : '1px solid rgba(148, 163, 184, 0.16)',
                      borderRadius: '12px',
                      padding: '12px',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: '10px',
                    }}
                  >
                    <div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '6px',
                        }}
                      >
                        <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#22d3ee' }}>
                          {mod.code} · {mod.level}
                        </span>
                        <span style={{ fontSize: '0.7rem', color: '#9a9ab0' }}>
                          {mod.request.tempoBpm} BPM
                        </span>
                      </div>
                      <div style={{ fontSize: '0.86rem', fontWeight: 700, color: '#f4f4f8', marginTop: '4px' }}>
                        {mod.title}
                      </div>
                      <div style={{ fontSize: '0.73rem', color: '#a6adbf', marginTop: '2px' }}>
                        {mod.neckZone} · {mod.focusTags.join(' · ')}
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.7rem', color: '#34d399', fontWeight: 600 }}>
                        {stat?.completed ? `✓ ${stat.bestAccuracy}%` : ''}
                      </span>
                      <button
                        type="button"
                        className={`btn ${isActive ? 'btn-toggle active' : 'btn-primary'}`}
                        style={{ padding: '5px 11px', fontSize: '0.74rem' }}
                        onMouseEnter={onInspectLesson}
                        onClick={() => onStartLesson(buildExtendedModuleLesson(mod))}
                      >
                        {isActive ? 'Playing' : 'Play →'}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
