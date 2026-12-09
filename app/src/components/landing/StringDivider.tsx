const STRING_COLORS = [
  'var(--s1)',
  'var(--s2)',
  'var(--s3)',
  'var(--s4)',
  'var(--s5)',
  'var(--s6)',
] as const

interface StringDividerProps {
  className?: string
}

export function StringDivider({ className = '' }: StringDividerProps) {
  return (
    <div
      aria-hidden="true"
      className={`flex w-full flex-col gap-[2px] ${className}`.trim()}
    >
      {STRING_COLORS.map((color, idx) => (
        <span
          key={idx}
          className="block h-[2px] w-full rounded-full"
          style={{ backgroundColor: color }}
        />
      ))}
    </div>
  )
}
