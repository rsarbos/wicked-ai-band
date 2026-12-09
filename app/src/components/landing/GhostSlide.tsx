import type { BackingData, Exercise } from '../../types/music'
import { STRINGS, stringIdx } from '../../types/music'
import { StringDivider } from './StringDivider'
import type { LaunchStudioPayload } from './landingData'
import { GHOST_DEMO_PROMPTS } from './landingData'

interface GhostSlideProps {
  ghostPrompt: string
  ghostReply: string
  previewExercise: Exercise
  previewBacking: BackingData
  onGhostPromptChange: (value: string) => void
  onRunGhostDemo: (prompt: string) => void
  onSelectSlide: (index: number) => void
  onLaunchStudio: (payload: LaunchStudioPayload) => void
}

const BEAT_PULSE_BARS = [
  { delay: '0ms', color: 'var(--ember)' },
  { delay: '220ms', color: 'var(--ember-soft)' },
  { delay: '440ms', color: 'var(--cyan)' },
  { delay: '660ms', color: 'var(--ember)' },
] as const

export function GhostSlide({
  ghostPrompt,
  ghostReply,
  previewExercise,
  previewBacking,
  onGhostPromptChange,
  onRunGhostDemo,
  onSelectSlide,
  onLaunchStudio,
}: GhostSlideProps) {
  return (
    <section
      aria-label="Ghost AI Band Director"
      className="h-full min-h-[calc(100dvh-var(--landing-nav-h)-var(--landing-bar-h))] w-full shrink-0 overflow-y-auto bg-[var(--bg)]"
    >
      <div className="mx-auto flex min-h-full w-full max-w-[1240px] flex-col px-6 py-5 lg:py-6">
        <div className="my-auto grid w-full grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
          <div className="flex flex-col gap-4 lg:col-span-5">
            <div className="landing-eyebrow">
              03 · Ghost AI Director
            </div>
            <h2 className="landing-h2">
              Tell the band{' '}
              <span className="landing-ember-gradient">what to play.</span>
            </h2>
            <p className="text-base leading-relaxed text-[var(--muted)]">
              Any key, groove, or tempo—typed or spoken. Your backing chart builds live.
            </p>

            <div className="flex flex-wrap gap-2 pt-1">
              {GHOST_DEMO_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => {
                    onGhostPromptChange(prompt)
                    onRunGhostDemo(prompt)
                  }}
                  className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-left text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--ember)] hover:text-[var(--text)] cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                onRunGhostDemo(ghostPrompt)
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={ghostPrompt}
                onChange={(e) => onGhostPromptChange(e.target.value)}
                placeholder='e.g. "Blues shuffle in A at 75 BPM"'
                aria-label="Ghost band director prompt"
                className="landing-input flex-1 rounded-lg px-3.5 py-2.5 text-sm"
              />
              <button
                type="submit"
                className="landing-btn-secondary px-4 py-2.5 text-sm"
              >
                Compose
              </button>
            </form>

            <div className="landing-card rounded-xl p-3.5">
              <p className="text-xs leading-relaxed text-[var(--text)]">{ghostReply}</p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                <button
                  type="button"
                  onClick={() => onSelectSlide(0)}
                  className="landing-btn-ghost px-3 py-1.5 text-xs"
                >
                  ← Preview on 3D Highway
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onLaunchStudio({
                      startMode: 'free',
                      exercise: previewExercise,
                      backing: previewBacking,
                    })
                  }
                  className="landing-btn-primary px-4 py-2 text-xs"
                >
                  Open Groove in Studio →
                </button>
              </div>
            </div>
          </div>

          {/* Interactive Live Groove Matrix + Animated Beat Visualizer */}
          <div className="lg:col-span-7">
            <div className="landing-card rounded-2xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="font-display text-lg font-bold text-[var(--text)]">
                    {previewExercise.title}
                  </div>
                  <div className="font-mono-tabular text-xs text-[var(--muted)]">
                    {previewExercise.groove.key}{' '}
                    {previewExercise.groove.mode.replace('_', ' ')} ·{' '}
                    {previewExercise.groove.tempoBpm} BPM ·{' '}
                    {previewExercise.groove.chordProgression.join(' · ')}
                  </div>
                </div>

                {/* Live Beat Pulse Bars */}
                <div className="flex h-7 items-end gap-1.5" aria-hidden="true">
                  {BEAT_PULSE_BARS.map((bar, idx) => (
                    <span
                      key={idx}
                      className="demo-bar-eq block h-6 w-1.5 rounded-full"
                      style={{
                        backgroundColor: bar.color,
                        animationDelay: bar.delay,
                      }}
                    />
                  ))}
                </div>
              </div>

              <StringDivider className="mt-4" />

              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {previewExercise.notes.slice(0, 8).map((note) => (
                  <div
                    key={note.id}
                    className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-3"
                    style={{
                      borderTopColor: `var(--s${note.string})`,
                      borderTopWidth: '3px',
                    }}
                  >
                    <div className="font-mono-tabular text-xs text-[var(--muted)]">
                      B{note.bar} · {STRINGS[stringIdx(note.string)].short}
                    </div>
                    <div className="font-mono-tabular mt-1 text-base font-bold text-[var(--text)]">
                      {note.noteName} · F{note.fret}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4 font-mono-tabular text-xs text-[var(--muted)]">
                <span>Wait Mode · Freezes missed notes</span>
                <span aria-hidden="true">·</span>
                <span>4-Stem Synth · Mute lead to solo</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
