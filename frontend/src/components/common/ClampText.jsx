import { useLayoutEffect, useRef, useState } from 'react'

/**
 * Long text cut to a few lines, with "Show more" only when it actually overflows.
 *   <ClampText lines={3}>{finding.description}</ClampText>
 */
export default function ClampText({ children, lines = 3, className = '' }) {
  const ref = useRef(null)
  const [open, setOpen] = useState(false)
  const [overflows, setOverflows] = useState(false)

  useLayoutEffect(() => {
    const el = ref.current
    if (el && !open) setOverflows(el.scrollHeight > el.clientHeight + 1)
  }, [children, open])

  if (!children) return null
  return (
    <div className={className}>
      <p
        ref={ref}
        className="whitespace-pre-line"
        style={open ? undefined : { display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: lines, overflow: 'hidden' }}
      >
        {children}
      </p>
      {(overflows || open) && (
        <button type="button" className="ui-text-button mt-1" onClick={() => setOpen((v) => !v)}>
          {open ? 'Show less' : 'Show more'}
        </button>
      )}
    </div>
  )
}
