/* One "How it works" step: 5 columns of text, 7 of visual, sides alternate. */
export default function StepRow({ index, title, children, visual, reverse = false }) {
  return (
    <li data-reveal className="relative grid items-start gap-8 md:grid-cols-12 md:gap-12">
      <span aria-hidden="true" className="lp-step-dot" />
      <div className={`md:col-span-5 md:pt-2 ${reverse ? 'md:order-2' : ''}`}>
        <p className="font-geist-mono text-sm text-lp-accent">{String(index).padStart(2, '0')}</p>
        <h3 className="mt-3 text-2xl font-semibold tracking-tight text-lp-text">{title}</h3>
        <p className="mt-3 text-base leading-relaxed text-lp-muted">{children}</p>
      </div>
      <div className="min-w-0 md:col-span-7">{visual}</div>
    </li>
  )
}
