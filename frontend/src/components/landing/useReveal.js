import { useEffect } from 'react'

/* Fades [data-reveal] elements in as they scroll into view, once.
   Content is visible by default: elements are only hidden after this hook has
   an observer running and marks the root data-animate="ready". New
   [data-reveal] nodes added later (e.g. hot reload) are picked up too.
   Under prefers-reduced-motion nothing is armed, so nothing is hidden. */
export function useReveal(rootRef) {
  useEffect(() => {
    const root = rootRef.current
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (!root || reduce || !('IntersectionObserver' in window)) return undefined

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          entry.target.classList.add('is-visible')
          io.unobserve(entry.target)
        })
      },
      { threshold: 0.1, rootMargin: '0px 0px -10% 0px' },
    )
    const watch = (scope) =>
      scope.querySelectorAll?.('[data-reveal]:not(.is-visible)').forEach((el) => io.observe(el))

    watch(root)
    const mo = new MutationObserver((records) =>
      records.forEach((r) =>
        r.addedNodes.forEach((n) => {
          if (n.nodeType !== 1) return
          if (n.matches('[data-reveal]:not(.is-visible)')) io.observe(n)
          watch(n)
        }),
      ),
    )
    mo.observe(root, { childList: true, subtree: true })
    root.dataset.animate = 'ready'

    return () => {
      io.disconnect()
      mo.disconnect()
      delete root.dataset.animate
    }
  }, [rootRef])
}
