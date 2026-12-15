/**
 * Shared surfaces used across pages.
 *
 *   <Card title="Scope" description="…" icon={Shield} count={3} actions={<button/>}>
 *     …children (lists, tables) sit flush under the header…
 *   </Card>
 *
 *   <Card title="Details" padded>…children get the standard body padding…</Card>
 *
 *   <Panel title="Severity">…a single padded block with an optional heading…</Panel>
 */

export function CardHeader({ title, description, icon: Icon, count, actions, headingId }) {
  return (
    <div className="ui-card-header">
      <div className="min-w-0">
        <h2 id={headingId} className="ui-section-heading flex items-center gap-2">
          {Icon && <Icon className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />}
          {title}
        </h2>
        {description && <p className="ui-caption">{description}</p>}
      </div>
      {(actions || count != null) && (
        <div className="flex shrink-0 items-center gap-2">
          {count != null && <span className="tabular text-[12px] text-text-muted">{count}</span>}
          {actions}
        </div>
      )}
    </div>
  )
}

export default function Card({
  title,
  description,
  icon,
  count,
  actions,
  headingId,
  padded = false,
  as: Tag = 'section',
  className = '',
  bodyClassName = '',
  children,
  ...rest
}) {
  const hasHeader = title || description || actions
  return (
    <Tag className={`ui-card ${className}`.trim()} {...rest}>
      {hasHeader && (
        <CardHeader title={title} description={description} icon={icon} count={count} actions={actions} headingId={headingId} />
      )}
      {padded ? <div className={`ui-card-body ${bodyClassName}`.trim()}>{children}</div> : children}
    </Tag>
  )
}

export function Panel({ title, hint, actions, as: Tag = 'section', className = '', style, children, ...rest }) {
  return (
    <Tag className={`ui-panel ${className}`.trim()} style={style} {...rest}>
      {(title || actions) && (
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="ui-section-heading">{title}</h2>}
            {hint && <p className="ui-caption">{hint}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </Tag>
  )
}
