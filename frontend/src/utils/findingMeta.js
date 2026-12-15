import {
  ArrowDownCircle, CircleAlert, CircleCheck, CircleX, Clock, Info, OctagonAlert, RotateCcw, TriangleAlert,
} from 'lucide-react'

/* Icon, label and colour for each severity and verification status. */

export const SEVERITY_META = {
  critical: { label: 'Critical', icon: OctagonAlert },
  high: { label: 'High', icon: TriangleAlert },
  medium: { label: 'Medium', icon: CircleAlert },
  low: { label: 'Low', icon: ArrowDownCircle },
  info: { label: 'Info', icon: Info },
}

export const STATUS_META = {
  pending: { label: 'Pending', color: 'var(--color-info)', icon: Clock },
  confirmed: { label: 'Confirmed', color: 'var(--color-success)', icon: CircleCheck },
  false_positive: { label: 'False positive', color: 'var(--color-text-muted)', icon: CircleX },
  needs_retest: { label: 'Needs retest', color: 'var(--color-warning)', icon: RotateCcw },
}

/** Where an unverified severity came from, for SeverityLabel's `source`. */
export function severitySource(finding) {
  if (finding.final_severity) return null
  if (finding.ai_suggested_severity) return 'AI'
  if (finding.tool_severity) return 'tool'
  return null
}
