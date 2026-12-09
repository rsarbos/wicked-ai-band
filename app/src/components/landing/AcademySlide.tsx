import { useState } from 'react'
import { ACADEMY_LESSONS } from '../../academy/curriculum'
import type { AcademyPillarId, ExtendedAcademyModule } from '../../academy/extendedModules'
import {
  ACADEMY_PILLARS,
  EXTENDED_ACADEMY_MODULES,
  buildExtendedModuleLesson,
  getExtendedModulesByPillar,
} from '../../academy/extendedModules'
import { StringDivider } from './StringDivider'
import type { LaunchStudioPayload } from './landingData'

interface AcademySlideProps {
  masteredCount: number
  onLaunchStudio: (payload: LaunchStudioPayload) => void
}

const TUNER_STRINGS = [
  { label: 'E', color: 'var(--s6)', delay: '0ms' },
  { label: 'A', color: 'var(--s5)', delay: '140ms' },
  { label: 'D', color: 'var(--s4)', delay: '280ms' },
  { label: 'G', color: 'var(--s3)', delay: '420ms' },
  { label: 'B', color: 'var(--s2)', delay: '560ms' },
  { label: 'e', color: 'var(--s1)', delay: '700ms' },
] as const

const ALL_STRING_NUMS = [6, 5, 4, 3, 2, 1] as const

export function AcademySlide({ masteredCount, onLaunchStudio }: AcademySlideProps) {
  const [selectedPillar, setSelectedPillar] = useState<AcademyPillarId>('triads')

  const activePillar =
    ACADEMY_PILLARS.find((p) => p.id === selectedPillar) ?? ACADEMY_PILLARS[0]
  const visibleModules = getExtendedModulesByPillar(selectedPillar)

  const handlePlayModule = (mod: ExtendedAcademyModule) => {
    const lesson = buildExtendedModuleLesson(mod)
    onLaunchStudio({
      startMode: 'free',
      exercise: lesson.exercise,
      backing: lesson.backing,
    })
  }

  return (
    <section
      aria-label="Guitar Academy Curriculum"
      className="h-full min-h-[calc(100dvh-var(--landing-nav-h)-var(--landing-bar-h))] w-full shrink-0 overflow-y-auto bg-[var(--bg)]"
    >
      <div className="mx-auto flex min-h-full w-full max-w-[1240px] flex-col px-6 py-5 lg:py-6">
        <div className="my-auto grid w-full grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          <div className="flex flex-col gap-4 lg:col-span-5">
            <div className="landing-eyebrow">
              04 · {ACADEMY_PILLARS.length} Pillars · {EXTENDED_ACADEMY_MODULES.length} Modules
            </div>
            <h2 className="landing-h2">
              Master the neck.{' '}
              <span className="landing-ember-gradient">Every triad, scale &amp; mode.</span>
            </h2>
            <p className="max-w-md text-base leading-relaxed text-[var(--muted)]">
              Pentatonics, inversions, CAGED, and modal soloing—playable straight on the 3D
              highway.
            </p>

            {/* Mission 001 Animated 6-String Spotlight */}
            <div className="landing-card-accent rounded-2xl p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tabular text-xs font-semibold uppercase tracking-wider text-[var(--ember-soft)]">
                  Mission 001 · Day-One Check
                </span>
                <span className="font-mono-tabular text-xs text-[var(--muted)]">60s</span>
              </div>

              <div className="my-3 grid grid-cols-6 gap-2" aria-hidden="true">
                {TUNER_STRINGS.map((str) => (
                  <div
                    key={str.label}
                    className="flex flex-col items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] py-1.5"
                  >
                    <span
                      className="demo-string-node block h-4 w-1.5 rounded-full"
                      style={{
                        backgroundColor: str.color,
                        animationDelay: str.delay,
                      }}
                    />
                    <span className="font-mono-tabular text-[11px] font-bold text-[var(--text)]">
                      {str.label}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onLaunchStudio({ startMode: 'mission001' })}
                  className="landing-btn-primary flex-1 px-4 py-2 text-xs"
                >
                  Run 60s String Check →
                </button>
                <button
                  type="button"
                  onClick={() => onLaunchStudio({ startMode: 'academy' })}
                  className="landing-btn-ghost px-3.5 py-2 text-xs"
                >
                  Academy ({masteredCount}/{ACADEMY_LESSONS.length})
                </button>
              </div>
            </div>
          </div>

          {/* Right: Interactive 6-Pillar Researched Academy Module Explorer */}
          <div className="lg:col-span-7">
            <div className="landing-card rounded-2xl p-5">
              <div
                className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-1.5"
                role="tablist"
                aria-label="Academy curriculum pillars"
              >
                {ACADEMY_PILLARS.map((pillar) => {
                  const active = pillar.id === selectedPillar
                  return (
                    <button
                      key={pillar.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedPillar(pillar.id)}
                      className={`flex-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[var(--ember)] text-[var(--bg)]'
                          : 'text-[var(--muted)] hover:text-[var(--text)]'
                      }`}
                    >
                      {pillar.label}
                    </button>
                  )
                })}
              </div>

              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--text)]">
                  {activePillar.headline}
                </span>
                <span className="font-mono-tabular text-xs text-[var(--cyan)]">
                  {visibleModules.length} Playable Modules
                </span>
              </div>

              <StringDivider className="my-3.5" />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {visibleModules.map((mod) => (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => handlePlayModule(mod)}
                    className="group flex flex-col justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 text-left transition-colors hover:border-[var(--ember)] cursor-pointer"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="font-mono-tabular text-xs font-bold text-[var(--cyan)]">
                        {mod.code} · {mod.level}
                      </span>
                      <div className="flex items-center gap-1" aria-hidden="true">
                        {ALL_STRING_NUMS.map((sNum) => {
                          const active = mod.activeStrings.includes(sNum)
                          return (
                            <span
                              key={sNum}
                              className="block h-2 w-2 rounded-full"
                              style={{
                                backgroundColor: active ? `var(--s${sNum})` : 'var(--border)',
                              }}
                            />
                          )
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="font-display text-sm font-bold text-[var(--text)] group-hover:text-[var(--ember-soft)] transition-colors">
                        {mod.title}
                      </div>
                      <div className="font-mono-tabular mt-1 text-xs text-[var(--muted)]">
                        {mod.neckZone} · {mod.request.tempoBpm} BPM
                      </div>
                    </div>

                    <div className="flex w-full items-center justify-between border-t border-[var(--border)] pt-2.5 text-xs">
                      <span className="text-[var(--muted)]">
                        {mod.focusTags.slice(0, 2).join(' · ')}
                      </span>
                      <span className="font-mono-tabular font-semibold text-[var(--ember-soft)] group-hover:text-[var(--text)] whitespace-nowrap">
                        Play →
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
