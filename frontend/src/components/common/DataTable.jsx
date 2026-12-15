/**
 * Bordered table wrapper used by list pages. Pass <thead>/<tbody> as children
 * and an optional footer (usually <Pagination />) shown under the table.
 */
export default function DataTable({ children, footer, className = '', tableClassName = '' }) {
  return (
    <div className={`ui-table-container ${className}`.trim()}>
      <div className="overflow-x-auto">
        <table className={`ui-table ${tableClassName}`.trim()}>{children}</table>
      </div>
      {footer}
    </div>
  )
}
