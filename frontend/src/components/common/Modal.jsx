import { useEffect, useId } from 'react'
import { X } from 'lucide-react'

const SIZE_CLASS = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
}

const TONE_ACCENT = {
  default: 'var(--color-primary)',
  danger: 'var(--color-danger)',
  warning: 'var(--color-warning)',
  success: 'var(--color-success)',
  info: 'var(--color-info)',
}

export default function Modal({
  open = true,
  onClose,
  title,
  eyebrow,
  icon,
  tone = 'default',
  size = 'md',
  showCloseButton = true,
  showToneAccent = false,
  footer,
  children,
}) {
  const titleId = useId()

  useEffect(() => {
    if (!open) return undefined
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose?.()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) return null

  const accent = TONE_ACCENT[tone] ?? TONE_ACCENT.default
  const widthClass = SIZE_CLASS[size] ?? SIZE_CLASS.md

  return (
    <div
      className="ui-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
    >
      <div
        className="absolute inset-0 bg-[#020612]/80 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`ui-modal ui-page relative z-10 flex max-h-[90vh] w-full flex-col overflow-hidden ${widthClass}`}
        style={showToneAccent ? { borderTopColor: accent } : undefined}
      >
        <div className="ui-modal-header flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2.5">
            {icon && (
              <div className={`ui-modal-icon ui-modal-icon--${tone}`}>
                {icon}
              </div>
            )}
            <div className="min-w-0">
              {eyebrow && (
                <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                  {eyebrow}
                </div>
              )}
              {title && (
                <h2 id={titleId} className="text-section-title font-semibold leading-snug text-text-primary">
                  {title}
                </h2>
              )}
            </div>
          </div>
          {showCloseButton && onClose && (
            <button
              type="button"
              onClick={onClose}
              data-variant="ghost"
              aria-label="Close modal"
              className="ui-modal-close shrink-0"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="ui-modal-body flex-1 overflow-y-auto">
          {children}
        </div>

        {footer && (
          <div className="ui-modal-footer flex flex-wrap items-center justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}
