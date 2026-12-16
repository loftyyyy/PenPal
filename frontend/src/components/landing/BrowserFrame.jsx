/* Window chrome around a product preview: three dots and a mono path. */
export default function BrowserFrame({ title, children, className = '' }) {
  return (
    <div className={`lp-card overflow-hidden rounded-xl ${className}`}>
      <div className="flex h-10 items-center gap-3 border-b border-lp-border px-4">
        <span className="flex gap-1.5" aria-hidden="true">
          <span className="size-2.5 rounded-full bg-lp-border-strong" />
          <span className="size-2.5 rounded-full bg-lp-border-strong" />
          <span className="size-2.5 rounded-full bg-lp-border-strong" />
        </span>
        <span className="truncate font-geist-mono text-xs text-lp-faint">{title}</span>
      </div>
      {children}
    </div>
  )
}
