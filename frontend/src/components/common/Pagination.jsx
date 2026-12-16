import { ChevronLeft, ChevronRight } from 'lucide-react'
import { pageWindow } from '../../utils/pagination'

/**
 * Table footer: "11–20 of 42" on the left, page controls on the right.
 * One page only: just the count ("3 items"), no controls.
 */
export default function Pagination({ page, pageSize, total, onPageChange }) {
  if (!total) return null
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const from = (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)

  return (
    <nav aria-label="Pagination" className="ui-pagination">
      <span className="tabular">
        {pageCount > 1 ? `${from}–${to} of ${total}` : `${total} ${total === 1 ? 'item' : 'items'}`}
      </span>
      {pageCount > 1 && (
        <div className="ui-pagination-pages">
          <button
            type="button"
            aria-label="Previous page"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft aria-hidden="true" />
          </button>
          {pageWindow(page, pageCount).map((item, index) => (
            item === 'gap' ? (
              <span key={`gap-${index}`} className="ui-pagination-gap" aria-hidden="true">…</span>
            ) : (
              <button
                key={item}
                type="button"
                aria-label={`Page ${item}`}
                aria-current={item === page ? 'page' : undefined}
                onClick={() => item !== page && onPageChange(item)}
              >
                {item}
              </button>
            )
          ))}
          <button
            type="button"
            aria-label="Next page"
            disabled={page >= pageCount}
            onClick={() => onPageChange(page + 1)}
          >
            <ChevronRight aria-hidden="true" />
          </button>
        </div>
      )}
    </nav>
  )
}
