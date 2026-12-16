/* Eyebrow, title and one-line intro at the top of a section. */
export default function SectionHeader({ id, eyebrow, title, intro, center = false }) {
  return (
    <div data-reveal className={center ? 'mx-auto max-w-3xl text-center' : 'max-w-3xl'}>
      <p className="font-geist-mono text-xs uppercase tracking-[0.2em] text-lp-accent">{eyebrow}</p>
      <h2 id={id} className="mt-4 text-balance text-3xl font-semibold tracking-tight text-lp-text md:text-4xl">
        {title}
      </h2>
      {intro && <p className="mt-4 text-base text-lp-muted md:text-lg">{intro}</p>}
    </div>
  )
}
