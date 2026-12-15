import { Link } from 'react-router-dom'

/**
 * Row of headline figures: optional icon and label on the left, number on the right.
 *   <StatGrid items={[{ label: 'Hosts', value: 4, icon: Server, to: '/recon' }, …]} />
 * Items with `to` become links. `columns` sets the grid (Tailwind classes).
 */
export default function StatGrid({ items, columns = 'grid-cols-2 sm:grid-cols-4', className = '' }) {
  return (
    <dl className={`ui-stats ${columns} ${className}`.trim()}>
      {items.map(({ label, value, to, title, icon: Icon }) => {
        const content = (
          <>
            <dt>
              {Icon && <Icon aria-hidden="true" />}
              <span className="truncate">{label}</span>
            </dt>
            <dd>{value}</dd>
          </>
        )
        return to ? (
          <Link key={label} to={to} title={title} className="block hover:bg-surface-hover">{content}</Link>
        ) : (
          <div key={label} title={title}>{content}</div>
        )
      })}
    </dl>
  )
}
