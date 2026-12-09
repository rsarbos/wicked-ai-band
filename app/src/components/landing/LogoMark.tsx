const LOGO_STRINGS = [
  { x: 2, y: 6, height: 12, color: 'var(--s1)', delay: '0s', duration: '1.65s' },
  { x: 6.5, y: 2, height: 20, color: 'var(--s2)', delay: '0.18s', duration: '1.9s' },
  { x: 11, y: 4.5, height: 15, color: 'var(--s3)', delay: '0.35s', duration: '1.75s' },
  { x: 15.5, y: 1, height: 22, color: 'var(--s4)', delay: '0.1s', duration: '2.05s' },
  { x: 20, y: 5, height: 14, color: 'var(--s5)', delay: '0.28s', duration: '1.8s' },
  { x: 24.5, y: 3, height: 18, color: 'var(--s6)', delay: '0.42s', duration: '1.7s' },
] as const

export function LogoMark() {
  return (
    <svg
      width="28"
      height="24"
      viewBox="0 0 28 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {LOGO_STRINGS.map((str, idx) => (
        <rect
          key={idx}
          x={str.x}
          y={str.y}
          width="2.2"
          height={str.height}
          rx="1.1"
          fill={str.color}
          className="landing-logo-string"
          style={{
            animationDelay: str.delay,
            animationDuration: str.duration,
          }}
        />
      ))}
    </svg>
  )
}
