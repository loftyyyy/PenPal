import { Link } from 'react-router-dom'
import { FolderOpen } from 'lucide-react'

/* Centered message for empty lists, errors and missing context. */
export default function EmptyState({ icon: Icon, title, children, action, className = '' }) {
  return (
    <div className={`ui-empty ${className}`}>
      {Icon && <Icon aria-hidden="true" />}
      {title && <h2>{title}</h2>}
      {children && <div className="max-w-sm">{children}</div>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

/* Shown by assessment-scoped pages when no assessment is selected. */
export function NoAssessment() {
  return (
    <div className="ui-page">
      <div className="ui-card">
        <EmptyState
          icon={FolderOpen}
          title="No assessment selected"
          action={<Link to="/assessments" className="ui-button" data-variant="primary">Choose an assessment</Link>}
        >
          Pick an assessment from the sidebar, or create one, to see its data here.
        </EmptyState>
      </div>
    </div>
  )
}
