import { labelize } from '../../utils/findings'
import { SEVERITY_META, STATUS_META } from '../../utils/findingMeta'

/* One look for severity and verification status everywhere: Lucide icon + word,
   both in the status colour (via .ui-dot / --dot). */

/**
 * Severity label. `unverified` marks a rating that no assessor has confirmed yet
 * (`source` says where it came from, e.g. "AI" or "tool"); it is shown as a quiet
 * second line instead of the colour, so it can't be mistaken for a final rating.
 */
export function SeverityLabel({ severity, unverified = false, source, prefix, className = '' }) {
  if (!severity) return <span className={`text-text-muted ${className}`.trim()}>Unrated</span>
  const meta = SEVERITY_META[severity]
  const Icon = meta?.icon
  const text = `${prefix ?? ''}${meta?.label ?? labelize(severity)}`
  if (unverified) {
    return (
      <span className={`inline-flex flex-col items-center leading-tight ${className}`.trim()}
        title={`Not verified by an assessor${source ? ` (${source} rating)` : ''}`}>
        <span className="ui-dot whitespace-nowrap text-text-secondary">
          {Icon && <Icon aria-hidden="true" />}{text}
        </span>
        <span className="mt-0.5 text-badge text-text-muted">Unverified{source ? ` · ${source}` : ''}</span>
      </span>
    )
  }
  return (
    <span className={`ui-dot whitespace-nowrap ${className}`.trim()} style={{ '--dot': `var(--color-severity-${severity})` }}>
      {Icon && <Icon aria-hidden="true" />}{text}
    </span>
  )
}

/** Verification status label: icon + word in the status colour. */
export function StatusLabel({ status, className = '' }) {
  const meta = STATUS_META[status]
  const Icon = meta?.icon
  return (
    <span className={`ui-dot whitespace-nowrap ${className}`.trim()} style={meta ? { '--dot': meta.color } : undefined}>
      {Icon && <Icon aria-hidden="true" />}
      {meta?.label ?? labelize(status)}
    </span>
  )
}

