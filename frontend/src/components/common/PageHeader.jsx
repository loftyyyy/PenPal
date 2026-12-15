import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'

/*
  Standard page header.
  crumbs: [{ label, to? }] rendered above the title.
  description: one short line under the title.
  actions: buttons aligned to the right.
*/
export default function PageHeader({ title, description, crumbs, actions, children }) {
  return (
    <header>
      {crumbs?.length > 0 && (
        <nav aria-label="Breadcrumb" className="ui-breadcrumb">
          {crumbs.map((c, i) => (
            <Fragment key={i}>
              {i > 0 && <ChevronRight className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />}
              {c.to ? <Link to={c.to}>{c.label}</Link> : <span className="text-text-secondary">{c.label}</span>}
            </Fragment>
          ))}
        </nav>
      )}
      <div className="ui-page-header">
        <div className="min-w-0">
          <h1 className="truncate">{title}</h1>
          {description && <p>{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </header>
  )
}
