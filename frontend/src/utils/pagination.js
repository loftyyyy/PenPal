/**
 * Page numbers with a window around the current page, e.g. 1 … 4 5 6 … 12.
 * Returns numbers and 'gap' markers; at most 7 slots.
 */
export function pageWindow(page, pageCount) {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, i) => i + 1)
  if (page <= 4) return [1, 2, 3, 4, 5, 'gap', pageCount]
  if (page >= pageCount - 3) return [1, 'gap', ...Array.from({ length: 5 }, (_, i) => pageCount - 4 + i)]
  return [1, 'gap', page - 1, page, page + 1, 'gap', pageCount]
}
