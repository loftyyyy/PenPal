import { ChevronLeft, ChevronRight } from 'lucide-react'

/** "1–10 of 42" with previous/next buttons. Hidden when everything fits on one page. */
export default function Pagination({ page, pageSize, total, onPageChange }) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  if (total <= pageSize) return null

  const from = (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)

  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-between gap-3 border-t border-border px-4 py-2.5 text-[12px] text-text-muted"
    >
      <span className="tabular">{from}–{to} of {total}</span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          className="ui-icon-button"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft aria-hidden="true" />
        </button>
        <span className="tabular px-1">Page {page} of {pageCount}</span>
        <button
          type="button"
          className="ui-icon-button"
          aria-label="Next page"
          disabled={page >= pageCount}
          onClick={() => onPageChange(page + 1)}
        >
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
    </nav>
  )
}
