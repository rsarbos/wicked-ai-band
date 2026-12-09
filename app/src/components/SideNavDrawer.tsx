import { useEffect } from 'react'
import type { ReactNode } from 'react'

export type SideNavTab = 'academy' | 'ghost' | 'audio' | 'stems' | 'studio' | null

interface SideNavDrawerProps {
  activeTab: SideNavTab
  onSelectTab: (tab: SideNavTab) => void
  masteredCount: number
  totalLessons: number
  isAudioConnected: boolean
  hasLoadedSong: boolean
  score: number
  streak: number
  multiplier: number
  starPowerPct: number
  starPowerActive: boolean
  pitchText: string
  exerciseTitle: string
  exerciseSubtitle: string
  onStartTour: () => void
  onStartMission001: () => void
  onGoHome?: () => void
  mission001Completed: boolean
  children: ReactNode
}

const TAB_META: Array<{ id: Exclude<SideNavTab, null>; label: string; title: string }> = [
  { id: 'academy', label: 'Academy', title: 'Academy Index & Tracks' },
  { id: 'ghost', label: 'Ghost', title: 'Ghost Conversational Director' },
  { id: 'audio', label: 'Input', title: 'Audio Input & Chromatic Tuner' },
  { id: 'stems', label: 'Stems', title: 'Casper Stem Isolator & Song Drop' },
  { id: 'studio', label: 'Studio', title: 'Score, Star Power & Guided Tour' },
]

function NavIcon({ id }: { id: Exclude<SideNavTab, null> }) {
  if (id === 'academy') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    )
  }
  if (id === 'ghost') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    )
  }
  if (id === 'audio') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
        <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
        <line x1="12" y1="19" x2="12" y2="23" />
      </svg>
    )
  }
  if (id === 'stems') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
        <line x1="4" y1="21" x2="4" y2="14" />
        <line x1="4" y1="10" x2="4" y2="3" />
        <line x1="12" y1="21" x2="12" y2="12" />
        <line x1="12" y1="8" x2="12" y2="3" />
        <line x1="20" y1="21" x2="20" y2="16" />
        <line x1="20" y1="12" x2="20" y2="3" />
        <circle cx="4" cy="12" r="2" />
        <circle cx="12" cy="10" r="2" />
        <circle cx="20" cy="14" r="2" />
      </svg>
    )
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7v.5" />
      <circle cx="12" cy="17" r="0.6" fill="currentColor" />
    </svg>
  )
}

export function SideNavDrawer({
  activeTab,
  onSelectTab,
  masteredCount,
  totalLessons,
  isAudioConnected,
  hasLoadedSong,
  score,
  streak,
  multiplier,
  starPowerPct,
  starPowerActive,
  pitchText,
  exerciseTitle,
  exerciseSubtitle,
  onStartTour,
  onStartMission001,
  onGoHome,
  mission001Completed,
  children,
}: SideNavDrawerProps) {
  useEffect(() => {
    if (!activeTab) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSelectTab(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activeTab, onSelectTab])

  const activeMeta = TAB_META.find((t) => t.id === activeTab)

  return (
    <>
      {/* Slim Non-Blocking Left Navigation Rail */}
      <nav className="side-nav-rail" aria-label="Studio Options Navigation">
        <button
          type="button"
          className="side-nav-brand"
          onClick={() => onSelectTab(activeTab ? null : 'academy')}
          title={activeTab ? 'Collapse panel' : 'Expand studio menu'}
        >
          <span>W</span>
        </button>

        <div className="side-nav-items">
          {TAB_META.map((item) => {
            const isActive = activeTab === item.id
            const showGreenDot = item.id === 'audio' && isAudioConnected
            const showBlueDot =
              (item.id === 'stems' && hasLoadedSong) ||
              (item.id === 'academy' && masteredCount > 0)

            return (
              <button
                key={item.id}
                type="button"
                className={`side-nav-btn ${isActive ? 'active' : ''}`}
                onClick={() => onSelectTab(isActive ? null : item.id)}
                title={item.title}
                aria-expanded={isActive}
              >
                <NavIcon id={item.id} />
                <span className="side-nav-label">{item.label}</span>
                {(showGreenDot || showBlueDot) && (
                  <span
                    className="side-nav-dot"
                    style={{ background: showGreenDot ? '#10b981' : '#22d3ee' }}
                  />
                )}
              </button>
            )
          })}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'center' }}>
          <button
            type="button"
            className="side-nav-btn"
            onClick={onStartTour}
            title="Guided Tour"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
            <span className="side-nav-label">Tour</span>
          </button>
          {onGoHome && (
            <button
              type="button"
              className="side-nav-btn"
              onClick={onGoHome}
              title="Back to Landing Overview"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path d="M3 10.5L12 3l9 7.5" />
                <path d="M5 9.5V21h14V9.5" />
              </svg>
              <span className="side-nav-label">Home</span>
            </button>
          )}
        </div>
      </nav>

      {/* Expandable Side Drawer */}
      {activeTab && (
        <aside className="side-nav-drawer" aria-label={activeMeta?.title ?? 'Studio Panel'}>
          <div className="side-drawer-header">
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#22d3ee', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                {exerciseTitle}
              </div>
              <div style={{ fontSize: '0.98rem', fontWeight: 700, color: '#f4f4f8' }}>
                {activeMeta?.title}
              </div>
            </div>
            <button
              type="button"
              className="chip"
              onClick={() => onSelectTab(null)}
              aria-label="Close side drawer"
            >
              ✕ Close
            </button>
          </div>

          <div className="side-drawer-body">
            {activeTab === 'studio' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div className="panel" style={{ padding: '12px 14px' }}>
                  <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#f4f4f8' }}>
                    {exerciseTitle}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: '#9a9ab0', marginTop: '3px' }}>
                    {exerciseSubtitle}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
                  <div className="hud-card">
                    <div className="label">Score</div>
                    <div className="value">{score.toLocaleString()}</div>
                  </div>
                  <div className="hud-card">
                    <div className="label">Combo</div>
                    <div className="value">
                      {streak} · {multiplier}x
                    </div>
                  </div>
                  <div className="hud-card">
                    <div className="label">Star Power</div>
                    <div className="value">
                      {starPowerActive ? 'ACTIVE 2X!' : `${Math.round(starPowerPct)}%`}
                    </div>
                    <div className="sp-bar-wrap">
                      <div
                        className="sp-bar-fill"
                        style={{
                          width: `${starPowerPct}%`,
                          background: starPowerActive ? '#22d3ee' : '#10b981',
                        }}
                      />
                    </div>
                  </div>
                  <div className="hud-card">
                    <div className="label">Pitch / Vibrato</div>
                    <div className="value" style={{ fontSize: '0.86rem' }}>
                      {pitchText}
                    </div>
                  </div>
                </div>

                <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div className="panel-title">Onboarding &amp; First-Play Missions</div>
                  <button type="button" className="btn btn-primary" onClick={onStartMission001}>
                    Mission 001 — Meet Your Guitar {mission001Completed ? '✓' : ''}
                  </button>
                  <button type="button" className="btn" onClick={onStartTour}>
                    Replay 8-Step Guided Tour
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => onSelectTab('academy')}
                  >
                    Open Academy Index ({masteredCount}/{totalLessons} Mastered)
                  </button>
                </div>

                <div className="panel" style={{ fontSize: '0.79rem', color: '#a6adbf', lineHeight: 1.5 }}>
                  <div className="panel-title" style={{ marginBottom: '4px' }}>
                    Quick Studio Tips
                  </div>
                  1. Open <strong>Input</strong> to select your USB amp (Mooer SD10i, Katana, Scarlett) or mic and calibrate silence.
                  <br />
                  2. Open <strong>Ghost</strong> to ask for any key, mode, BPM, or stem mix by text or voice.
                  <br />
                  3. Open <strong>Stems</strong> to drop an MP3/WAV and isolate Drums, Bass, Harmony, or Lead.
                </div>
              </div>
            ) : (
              children
            )}
          </div>
        </aside>
      )}
    </>
  )
}
