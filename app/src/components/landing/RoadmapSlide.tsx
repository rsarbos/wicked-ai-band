import { useState } from 'react'
import { StringDivider } from './StringDivider'
import type { LaunchStudioPayload } from './landingData'

const WAITLIST_STORAGE_KEY = 'wicked_ai_band_gpu_waitlist_v1'

interface RoadmapSlideProps {
  onLaunchStudio: (payload: LaunchStudioPayload) => void
}

const DEMO_STEM_CHANNELS = [
  { name: 'Drums', color: 'var(--cyan)', muted: false, bars: [55, 92, 68, 84, 48, 96, 70, 88, 52, 90] },
  { name: 'Bass', color: 'var(--s5)', muted: false, bars: [78, 62, 85, 70, 90, 64, 80, 74, 86, 60] },
  { name: 'Harmony', color: 'var(--s3)', muted: false, bars: [64, 72, 58, 80, 66, 75, 62, 78, 60, 70] },
  { name: 'Lead Guitar', color: 'var(--s1)', muted: true, bars: [42, 68, 50, 76, 44, 60, 52, 70, 46, 58] },
] as const

export function RoadmapSlide({ onLaunchStudio }: RoadmapSlideProps) {
  const [waitlistEmail, setWaitlistEmail] = useState('')
  const [waitlistStatus, setWaitlistStatus] = useState<'idle' | 'error' | 'saved'>('idle')
  const [waitlistMessage, setWaitlistMessage] = useState('')

  const handleWaitlistSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = waitlistEmail.trim().toLowerCase()
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)
    if (!valid) {
      setWaitlistStatus('error')
      setWaitlistMessage('Enter a valid email address to reserve your Founders spot.')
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
      `Spot reserved for ${clean}. You will be first in line when Cloud GPU Stems & Founders Pass open.`,
    )
    setWaitlistEmail('')
  }

  return (
    <section
      aria-label="Coming Soon GPU Add-Ons"
      className="h-full min-h-[calc(100dvh-var(--landing-nav-h)-var(--landing-bar-h))] w-full shrink-0 overflow-y-auto bg-[var(--bg)]"
    >
      <div className="mx-auto flex min-h-full w-full max-w-[1240px] flex-col px-6 py-5 lg:py-6">
        <div className="my-auto grid w-full grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
          <div className="flex flex-col gap-5 lg:col-span-7">
            <div className="landing-eyebrow">
              05 · Cloud GPU Add-On · Founders Access
            </div>
            <h2 className="landing-h2">
              Drop an MP3. Mute the guitar.{' '}
              <span className="landing-ember-gradient">Take the solo.</span>
            </h2>
            <p className="max-w-xl text-base leading-relaxed text-[var(--muted)]">
              Studio is free today. Coming next: Cloud HTDemucs splits any record into clean
              stems and auto-synced riff loops.
            </p>

            {/* Animated 4-Stem Split Visual Demo */}
            <div className="landing-card rounded-2xl p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-tabular text-xs font-semibold uppercase tracking-wider text-[var(--cyan)]">
                  Any Song.mp3 → 4-Stem Split
                </span>
                <span className="font-mono-tabular text-xs text-[var(--muted)]">
                  HTDemucs Cloud Pipeline
                </span>
              </div>

              <StringDivider className="mb-4" />

              <div className="flex flex-col gap-3">
                {DEMO_STEM_CHANNELS.map((stem, stemIdx) => (
                  <div
                    key={stem.name}
                    className={`flex items-center justify-between gap-4 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 ${
                      stem.muted ? 'opacity-55' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-[130px]">
                      <span
                        className="font-mono-tabular text-xs font-semibold uppercase tracking-wider"
                        style={{ color: stem.color }}
                      >
                        {stem.name}
                      </span>
                    </div>

                    <div className="flex h-6 flex-1 items-end gap-1" aria-hidden="true">
                      {stem.bars.map((pct, barIdx) => (
                        <span
                          key={barIdx}
                          className={`${
                            stem.muted ? '' : 'demo-bar-eq'
                          } block flex-1 rounded-sm`}
                          style={{
                            height: stem.muted ? '25%' : `${pct}%`,
                            backgroundColor: stem.muted ? 'var(--border)' : stem.color,
                            animationDelay: `${(stemIdx * 120 + barIdx * 75) % 900}ms`,
                          }}
                        />
                      ))}
                    </div>

                    <span
                      className={`font-mono-tabular text-xs font-semibold shrink-0 ${
                        stem.muted ? 'text-[var(--s1)]' : 'text-[var(--muted)]'
                      }`}
                    >
                      {stem.muted ? 'MUTED' : 'LIVE'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="landing-card-accent lg:col-span-5 rounded-2xl p-6">
            <div className="landing-eyebrow">Founders Early Access</div>
            <h3 className="font-display mt-2 text-2xl font-bold text-[var(--text)]">
              Lock in priority stem access
            </h3>
            <p className="mt-1.5 text-sm text-[var(--muted)]">
              First in line when Cloud MP3 Separation &amp; Riff Loops launch.
            </p>

            <form onSubmit={handleWaitlistSubmit} className="mt-5 flex flex-col gap-3">
              <label
                className="text-xs font-semibold text-[var(--muted)]"
                htmlFor="waitlist-email"
              >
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
                className="landing-input rounded-lg px-3.5 py-2.5 text-sm"
              />
              <button
                type="submit"
                className="landing-btn-primary px-4 py-2.5 text-sm"
              >
                Reserve Founders Early Access
              </button>
            </form>

            {waitlistMessage && (
              <p
                role="status"
                className={`mt-3 text-xs font-medium ${
                  waitlistStatus === 'error' ? 'text-[var(--s1)]' : 'text-[var(--s4)]'
                }`}
              >
                {waitlistMessage}
              </p>
            )}

            <div className="mt-5 border-t border-[var(--border)] pt-4 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => onLaunchStudio({ startMode: 'tour' })}
                className="landing-btn-secondary px-3 py-1.5 text-xs"
              >
                60s Guided Tour →
              </button>
              <button
                type="button"
                onClick={() => onLaunchStudio({ startMode: 'free' })}
                className="landing-btn-ghost px-3 py-1.5 text-xs"
              >
                Play Studio Free
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
