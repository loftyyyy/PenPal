import { useMemo, useState } from 'react'

/**
 * Client-side paging for an in-memory list. Pages are 1-based.
 * `resetKey` sends the user back to page 1 when filters or search change.
 */
export default function usePaged(items, pageSize = 10, resetKey = '') {
  const [page, setPage] = useState(1)
  const [pageFor, setPageFor] = useState(resetKey)
  // Reset during render when the key changes (no effect, no extra paint).
  if (pageFor !== resetKey) {
    setPageFor(resetKey)
    setPage(1)
  }

  const total = items.length
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const current = Math.min(page, pageCount)
  const pageItems = useMemo(
    () => items.slice((current - 1) * pageSize, current * pageSize),
    [items, current, pageSize],
  )

  return { page: current, setPage, pageItems, pageSize, total, pageCount }
}
