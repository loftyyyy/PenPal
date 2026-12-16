/* Small semantic chip. `tone` picks the colour; inactive chips render muted. */
const TONES = {
  confirmed: 'var(--color-lp-confirmed)',
  pending: 'var(--color-lp-pending)',
  false_positive: 'var(--color-lp-false)',
  retest: 'var(--color-lp-retest)',
  blocked: 'var(--color-lp-blocked)',
  accent: 'var(--color-lp-accent)',
}

export default function StatusChip({ tone = 'accent', active = true, icon: Icon, children }) {
  return (
    <span
      className={active ? 'lp-chip' : 'lp-chip lp-chip--off'}
      style={active ? { '--chip': TONES[tone] } : undefined}
    >
      {Icon && <Icon aria-hidden="true" className="size-3.5" />}
      {children}
    </span>
  )
}
