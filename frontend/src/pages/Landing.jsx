import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  ArrowRight,
  Cookie,
  Fingerprint,
  Globe,
  KeyRound,
  Network,
  Radar,
  ServerCog,
  ShieldCheck,
  Terminal,
  TextCursorInput,
} from 'lucide-react'
import { useAuth } from '../context/auth'
import SectionHeader from '../components/landing/SectionHeader'
import StepRow from '../components/landing/StepRow'
import FeatureRow from '../components/landing/FeatureRow'
import { useReveal } from '../components/landing/useReveal'
import {
  AuditPreview,
  HeroPreview,
  ReportsPreview,
  ScopePreview,
  VerifyPreview,
} from '../components/landing/Previews'

const YEAR = new Date().getFullYear()

/* Public page shown before sign-in. Accounts are issued by an administrator,
   so the only action is Sign in. */

const TOOLS = [
  [Network, 'Nmap', 'Hosts, open ports and services'],
  [Globe, 'dig · whois', 'DNS and domain records'],
  [Fingerprint, 'WhatWeb', 'Technology fingerprinting'],
  [Radar, 'OWASP ZAP', 'Spider, passive scan, low-intensity active scan'],
  [Terminal, 'curl', 'Login, session, header and access checks per role'],
]

const CATEGORIES = [
  [KeyRound, 'Authentication', ['Lockout', 'Failed logins', 'Password reset']],
  [ShieldCheck, 'Access control', ['Roles', 'IDOR']],
  [TextCursorInput, 'Input validation', ['SQLi', 'XSS']],
  [Cookie, 'Session management', ['Cookie flags', 'Timeout', 'Logout']],
  [ServerCog, 'Configuration', ['Headers', 'CORS', 'Error pages', 'TLS']],
]

function scrollToId(event, id) {
  const el = document.getElementById(id)
  if (!el) return
  event.preventDefault()
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' })
}

function SignIn({ signedIn, size = 'md' }) {
  const sizing = size === 'lg' ? 'h-11 px-5 text-[15px]' : 'h-9 px-3.5 text-sm'
  return (
    <Link
      to={signedIn ? '/' : '/login'}
      className={`group inline-flex items-center gap-2 rounded-lg bg-lp-text font-medium text-lp-bg transition-colors duration-200 hover:bg-white ${sizing}`}
    >
      {signedIn ? 'Open dashboard' : 'Sign in'}
      <ArrowRight aria-hidden="true" className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
    </Link>
  )
}

function Logo() {
  return (
    <span className="flex items-center gap-1 text-[15px] font-semibold text-lp-text">
      <img src="/logo.png" alt="" width="36" height="36" className="-my-2 object-contain" />
      penpal
    </span>
  )
}

export default function Landing() {
  const { status } = useAuth()
  const signedIn = status === 'authenticated'
  const { hash } = useLocation()
  const rootRef = useRef(null)
  const [scrolled, setScrolled] = useState(false)

  useReveal(rootRef)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Router links like /welcome#how-it-works do not scroll on their own.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [hash])

  return (
    <div ref={rootRef} className="lp">
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md transition-colors duration-200 ${
          scrolled ? 'border-lp-border bg-lp-bg/80' : 'border-transparent bg-lp-bg/40'
        }`}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link to="/welcome" aria-label="PenPal home">
            <Logo />
          </Link>
          <nav aria-label="Main" className="flex items-center gap-6">
            <a
              href="#how-it-works"
              onClick={(e) => scrollToId(e, 'how-it-works')}
              className="hidden text-sm text-lp-muted transition-colors hover:text-lp-text sm:inline"
            >
              How it works
            </a>
            <a
              href="#coverage"
              onClick={(e) => scrollToId(e, 'coverage')}
              className="hidden text-sm text-lp-muted transition-colors hover:text-lp-text sm:inline"
            >
              Coverage
            </a>
          </nav>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section aria-labelledby="hero-title" className="lp-hero relative">
          <div className="relative mx-auto max-w-6xl px-6 pt-24 text-center md:pt-32">
            <h1
              id="hero-title"
              data-reveal
              style={{ '--d': '0ms' }}
              className="mx-auto max-w-4xl text-5xl font-semibold leading-[1.05] tracking-tight text-lp-text md:text-7xl"
            >
              Web security assessments,
              <br />
              <span className="text-lp-accent">verified by a person.</span>
            </h1>
            <p
              data-reveal
              style={{ '--d': '140ms' }}
              className="mx-auto mt-6 max-w-[60ch] text-base text-lp-muted md:text-lg"
            >
              PenPal runs Nmap, OWASP ZAP and scripted checks against an application you are authorized to
              test, turns the output into findings with evidence, and uses AI to explain them. Only findings
              an assessor confirms reach the report.
            </p>
            <div
              data-reveal
              style={{ '--d': '210ms' }}
              className="mt-8 flex flex-wrap items-center justify-center gap-3"
            >
              <SignIn signedIn={signedIn} size="lg" />
              <a
                href="#how-it-works"
                onClick={(e) => scrollToId(e, 'how-it-works')}
                className="inline-flex h-11 items-center rounded-lg border border-lp-border-strong px-5 text-[15px] font-medium text-lp-text transition-colors duration-200 hover:bg-lp-surface-2"
              >
                See how it works
              </a>
            </div>
            <div data-reveal style={{ '--d': '280ms' }} className="relative isolate z-10 mt-16 -mb-16 md:mt-20 md:-mb-24">
              <div aria-hidden="true" className="lp-preview-glow" />
              <HeroPreview />
            </div>
          </div>
        </section>

        {/* How it works */}
        <section
          id="how-it-works"
          aria-labelledby="how-title"
          className="border-t border-lp-border pb-24 pt-40 md:pb-32 md:pt-56"
        >
          <div className="mx-auto max-w-6xl px-6">
            <SectionHeader
              id="how-title"
              eyebrow="How it works"
              title="From scope to report, with a person in charge"
              intro="Four steps per assessment. Each one is enforced by the platform, not left to habit."
            />
            <ol className="lp-timeline mt-16 space-y-20 md:mt-20 md:space-y-28">
              <StepRow index={1} title="Scope first" visual={<ScopePreview />}>
                Each assessment records the target, its owner and the signed authorization. You list the hosts
                and paths that may be tested, and the scope guard refuses everything else, scans included.
              </StepRow>
              <StepRow index={2} title="AI suggests, the assessor decides" visual={<VerifyPreview />} reverse>
                The AI explains each finding and proposes a severity and a fix. The assessor sees tool, AI and
                final severity side by side and marks it confirmed, false positive or needs retest.
              </StepRow>
              <StepRow index={3} title="Reports hold confirmed findings only" visual={<ReportsPreview />}>
                PDF and HTML reports cover scope, method, tools, confirmed findings with their evidence, and
                remediation. AI suggestions nobody reviewed stay out.
              </StepRow>
              <StepRow index={4} title="Everything is logged" visual={<AuditPreview />} reverse>
                Scans, AI requests, verification changes and blocked requests are recorded with who did them
                and when.
              </StepRow>
            </ol>
          </div>
        </section>

        {/* Tools and coverage */}
        <section id="coverage" aria-labelledby="coverage-title" className="border-t border-lp-border py-24 md:py-32">
          <div className="mx-auto max-w-6xl px-6">
            <SectionHeader
              id="coverage-title"
              eyebrow="Coverage"
              title="Tools and coverage"
              intro="Established tools, run inside the scope at low intensity. Raw output is kept as evidence."
            />
            <div className="mt-12 grid gap-6 md:mt-16 md:grid-cols-2">
              <div data-reveal className="lp-card rounded-2xl p-3">
                <h3 className="px-3 pb-2 pt-3 text-base font-semibold text-lp-text">Tools</h3>
                <ul>
                  {TOOLS.map(([icon, name, desc]) => (
                    <FeatureRow key={name} icon={icon} name={name}>
                      {desc}
                    </FeatureRow>
                  ))}
                </ul>
              </div>
              <div data-reveal style={{ '--d': '80ms' }} className="lp-card rounded-2xl p-3">
                <h3 className="px-3 pb-2 pt-3 text-base font-semibold text-lp-text">Test categories</h3>
                <ul>
                  {CATEGORIES.map(([icon, name, tags]) => (
                    <FeatureRow key={name} icon={icon} name={name}>
                      <span className="flex flex-wrap gap-1.5 pt-0.5">
                        {tags.map((t) => (
                          <span key={t} className="lp-tag">
                            {t}
                          </span>
                        ))}
                      </span>
                    </FeatureRow>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Closing call to action */}
        <section aria-labelledby="cta-title" className="lp-cta relative border-t border-lp-border py-24 md:py-32">
          <div data-reveal className="relative mx-auto max-w-6xl px-6 text-center">
            <h2 id="cta-title" className="text-3xl font-semibold tracking-tight text-lp-text md:text-4xl">
              Ready to review findings?
            </h2>
            <div className="mt-8 flex justify-center">
              <SignIn signedIn={signedIn} size="lg" />
            </div>
            <p className="mt-4 text-sm text-lp-muted">Accounts are issued by an administrator.</p>
          </div>
        </section>
      </main>

      <footer className="border-t border-lp-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 pb-24 pt-8 text-sm text-lp-faint md:pb-12">
          <span className="flex items-center gap-3">
            <Logo />
          </span>
          <span>For authorized targets only · {YEAR}</span>
        </div>
      </footer>
    </div>
  )
}
