import { LogoMark } from './LogoMark'
import type { LaunchStudioPayload } from './landingData'
import { SLIDES } from './landingData'

interface LandingNavProps {
  activeSlide: number
  onSelectSlide: (index: number) => void
  onLaunchStudio: (payload: LaunchStudioPayload) => void
}

export function LandingNav({ activeSlide, onSelectSlide, onLaunchStudio }: LandingNavProps) {
  return (
    <header className="h-[var(--landing-nav-h)] shrink-0 border-b border-[var(--border)] bg-[color-mix(in_srgb,var(--bg)_90%,transparent)] backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1240px] items-center justify-between gap-3 px-4 sm:gap-8 sm:px-6">
        <button
          type="button"
          onClick={() => onSelectSlide(0)}
          className="flex items-center gap-2.5 font-display text-sm font-bold tracking-tight text-[var(--text)] whitespace-nowrap shrink-0 cursor-pointer sm:text-lg"
        >
          <LogoMark />
          <span>Wicked AI Band</span>
        </button>

        <nav
          className="hidden lg:flex items-center gap-6 text-sm font-medium"
          aria-label="Feature slides"
        >
          {SLIDES.map((slide, idx) => {
            const isCurrent = activeSlide === idx
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => onSelectSlide(idx)}
                className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isCurrent
                    ? 'border-[var(--ember)] text-[var(--text)] font-semibold'
                    : 'border-transparent text-[var(--muted)] hover:text-[var(--text)]'
                }`}
              >
                {slide.label}
              </button>
            )
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0 sm:gap-2.5">
          <button
            type="button"
            onClick={() => onLaunchStudio({ startMode: 'free' })}
            className="landing-btn-ghost px-2.5 py-1.5 text-[11px] sm:px-3.5 sm:py-2 sm:text-xs"
          >
            Launch Studio
          </button>
          <button
            type="button"
            onClick={() => onSelectSlide(SLIDES.length - 1)}
            className="landing-btn-primary px-2.5 py-1.5 text-[11px] sm:px-4 sm:py-2 sm:text-xs"
          >
            Get Founders Pass
          </button>
        </div>
      </div>
    </header>
  )
}
