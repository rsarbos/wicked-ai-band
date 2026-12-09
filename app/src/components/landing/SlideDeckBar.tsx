import { SLIDES } from './landingData'

interface SlideDeckBarProps {
  activeSlide: number
  onSelectSlide: (index: number) => void
}

export function SlideDeckBar({ activeSlide, onSelectSlide }: SlideDeckBarProps) {
  return (
    <footer className="h-[var(--landing-bar-h)] shrink-0 border-t border-[var(--border)] bg-[var(--surface)]">
      <div className="mx-auto flex h-full max-w-[1240px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-3 text-xs text-[var(--muted)]">
          <span className="font-mono-tabular font-semibold text-[var(--cyan)]">
            {SLIDES[activeSlide].num} / 0{SLIDES.length}
          </span>
          <span className="hidden sm:inline text-[var(--border)]" aria-hidden="true">
            ·
          </span>
          <span className="hidden sm:inline font-medium text-[var(--text)]">
            {SLIDES[activeSlide].title}
          </span>
        </div>

        {/* Clickable Slide Stepper */}
        <div className="flex items-center gap-1.5" role="tablist" aria-label="Feature screens">
          {SLIDES.map((slide, idx) => {
            const active = activeSlide === idx
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectSlide(idx)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[var(--ember)] text-[var(--bg)] font-semibold'
                    : 'text-[var(--muted)] hover:bg-[var(--bg)] hover:text-[var(--text)]'
                }`}
              >
                <span className="font-mono-tabular">{slide.num}</span>
                <span className="hidden lg:inline"> · {slide.label}</span>
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onSelectSlide(activeSlide - 1)}
            disabled={activeSlide === 0}
            aria-label="Previous feature screen"
            className="landing-btn-ghost px-2.5 py-1 text-xs"
          >
            ← Prev
          </button>
          <button
            type="button"
            onClick={() => onSelectSlide(activeSlide + 1)}
            disabled={activeSlide === SLIDES.length - 1}
            aria-label="Next feature screen"
            className="landing-btn-ghost px-2.5 py-1 text-xs"
          >
            Next →
          </button>
        </div>
      </div>
    </footer>
  )
}
