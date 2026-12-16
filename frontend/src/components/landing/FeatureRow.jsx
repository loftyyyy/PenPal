/* Icon, mono name and a description or tag chips, with a hover lift. */
export default function FeatureRow({ icon: Icon, name, children }) {
  return (
    <li className="flex gap-4 rounded-xl border border-transparent p-3 transition-colors duration-200 hover:border-lp-border-strong hover:bg-lp-surface-2">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-lp-accent-soft text-lp-accent">
        <Icon aria-hidden="true" className="size-4" />
      </span>
      <div className="min-w-0 pt-0.5">
        <p className="font-geist-mono text-sm text-lp-text">{name}</p>
        <div className="mt-1 text-sm text-lp-muted">{children}</div>
      </div>
    </li>
  )
}
