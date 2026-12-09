import { StringDivider } from './StringDivider'
import type { LaunchStudioPayload } from './landingData'
import { COMPARISON_ROWS } from './landingData'

interface ComparisonSlideProps {
  onLaunchStudio: (payload: LaunchStudioPayload) => void
}

export function ComparisonSlide({ onLaunchStudio }: ComparisonSlideProps) {
  return (
    <section
      aria-label="Wicked AI Band vs Rocksmith+"
      className="h-full min-h-[calc(100dvh-var(--landing-nav-h)-var(--landing-bar-h))] w-full shrink-0 overflow-y-auto bg-[var(--bg)]"
    >
      <div className="mx-auto flex min-h-full w-full max-w-[1240px] flex-col px-6 py-5 lg:py-6">
        <div className="my-auto grid w-full grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
          <div className="flex flex-col gap-5 lg:col-span-5">
            <div className="landing-eyebrow">
              02 · No Cable · No 20 GB Wait
            </div>
            <h2 className="landing-h2">
              No $30 cable. No 20 GB download.{' '}
              <span className="landing-ember-gradient">Just play.</span>
            </h2>
            <p className="max-w-md text-base leading-relaxed text-[var(--muted)]">
              Open one browser tab, plug into any amp or laptop mic, and step onto the stage.
              Your band never cancels.
            </p>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => onLaunchStudio({ startMode: 'mission001' })}
                className="landing-btn-primary px-6 py-3 text-sm"
              >
                Test Your Guitar Free
              </button>
            </div>

            <StringDivider />
          </div>

          <div className="lg:col-span-7">
            <div className="landing-card rounded-2xl p-6">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
                <span className="font-mono-tabular text-xs font-semibold uppercase tracking-wider text-[var(--ember-soft)]">
                  Wicked AI Band
                </span>
                <span className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--muted)]">
                  vs Legacy Guitar Apps
                </span>
              </div>

              <div className="flex flex-col gap-5">
                {COMPARISON_ROWS.map((row, idx) => (
                  <div key={row.dimension} className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[var(--text)]">
                        {row.dimension}
                      </span>
                      <div className="flex items-center gap-3 font-mono-tabular text-xs">
                        <span className="font-semibold text-[var(--text)]">{row.wicked}</span>
                        <span className="text-[var(--muted)]">/ {row.rocksmith}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-12 items-center gap-2">
                      <div className="col-span-8 h-2 overflow-hidden rounded-full bg-[var(--bg)]">
                        <div
                          className="demo-speed-fill h-full rounded-full"
                          style={{
                            width: `${row.wickedPct}%`,
                            backgroundColor: 'var(--ember)',
                            animationDelay: `${idx * 180}ms`,
                          }}
                        />
                      </div>
                      <div className="col-span-4 h-2 overflow-hidden rounded-full bg-[var(--bg)]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${row.rocksmithPct}%`,
                            backgroundColor: 'var(--border)',
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
