import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../context/assessments', () => ({
  useAssessments: vi.fn(() => ({ selectedAssessment: { id: 7, name: 'LSRS' } })),
}))
vi.mock('../services/penpalApi', () => ({
  penpalApi: {
    finding: vi.fn(),
    evidence: vi.fn(),
    analyses: vi.fn(),
    verifyFinding: vi.fn(),
    analyzeFinding: vi.fn(),
    severityMatrix: vi.fn(),
  },
}))

import { penpalApi } from '../services/penpalApi'
import FindingDetail from './FindingDetail'

const finding = {
  id: 9,
  title: 'Missing CSP',
  category: 'security_configuration',
  source: 'zap',
  tool_severity: 'low',
  ai_suggested_severity: 'medium',
  final_severity: null,
  verification_status: 'pending',
  likelihood: null,
  impact: null,
  final_remediation: null,
  rejection_reason: null,
  affected_url: 'http://target:3000/',
  http_method: 'GET',
  parameter: null,
  scan_id: 3,
  first_seen_at: '2026-11-29T00:00:00Z',
  last_seen_at: '2026-11-29T00:00:00Z',
  description: 'CSP header missing.',
}

const interpretation = {
  id: 2,
  function: 'interpret',
  provider: 'mock',
  model: 'mock-1',
  latency_ms: 12,
  status: 'success',
  output: {
    plain_language_explanation: 'The CSP header is missing.',
    why_it_matters: 'Browser mitigations are weaker.',
    suggested_severity: 'medium',
    severity_rationale: 'Exploitation needs a content injection first.',
    likely_false_positive: false,
    confidence: 'high',
    owasp_category: 'A05',
    verification_hints: ['Check response headers'],
  },
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/findings/9']}>
      <Routes>
        <Route path="/findings/:id" element={<FindingDetail />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  penpalApi.finding.mockResolvedValue({ data: finding })
  penpalApi.evidence.mockResolvedValue({ data: [] })
  penpalApi.analyses.mockResolvedValue({ data: [] })
  penpalApi.severityMatrix.mockResolvedValue({
    data: {
      likelihood: { labels: { 1: 'rare', 2: 'unlikely', 3: 'possible', 4: 'likely', 5: 'almost certain' } },
      impact: { labels: { 1: 'negligible', 2: 'minor', 3: 'moderate', 4: 'major', 5: 'severe' } },
      thresholds: [
        { min_score: 1, max_score: 2, severity: 'info' },
        { min_score: 3, max_score: 5, severity: 'low' },
        { min_score: 6, max_score: 11, severity: 'medium' },
        { min_score: 12, max_score: 19, severity: 'high' },
        { min_score: 20, max_score: 25, severity: 'critical' },
      ],
    },
  })
})

describe('finding verification', () => {
  it('sends likelihood and impact to the verify endpoint', async () => {
    const user = userEvent.setup()
    penpalApi.verifyFinding.mockResolvedValue({
      data: {
        ...finding,
        verification_status: 'confirmed',
        likelihood: 4,
        impact: 5,
        final_severity: 'critical',
      },
    })
    renderPage()

    await screen.findByText('Missing CSP')
    await user.selectOptions(screen.getByLabelText('Likelihood'), '4')
    await user.selectOptions(screen.getByLabelText('Impact'), '5')
    await user.click(screen.getByRole('button', { name: 'Save verification' }))

    expect(penpalApi.verifyFinding).toHaveBeenCalledWith('9', {
      decision: 'confirmed',
      likelihood: 4,
      impact: 5,
      final_remediation: null,
      reason: null,
    })
  })

  it('requires a reason for false positives', async () => {
    const user = userEvent.setup()
    renderPage()

    await screen.findByText('Missing CSP')
    await user.selectOptions(screen.getByLabelText('Decision'), 'false_positive')
    const save = screen.getByRole('button', { name: 'Save verification' })
    expect(save).toBeDisabled()
    expect(
      screen.getByText('Enter at least 10 characters to save a false-positive decision.'),
    ).toBeInTheDocument()
  })

  it('saves a false positive decision and clears score fields', async () => {
    const user = userEvent.setup()
    penpalApi.finding.mockResolvedValue({
      data: {
        ...finding,
        verification_status: 'confirmed',
        likelihood: 4,
        impact: 5,
      },
    })
    penpalApi.verifyFinding.mockResolvedValue({
      data: {
        ...finding,
        verification_status: 'false_positive',
        likelihood: null,
        impact: null,
        final_remediation: null,
        rejection_reason: 'Static demo page, not a real issue.',
      },
    })
    renderPage()

    await screen.findByText('Missing CSP')
    await user.selectOptions(screen.getByLabelText('Decision'), 'false_positive')
    await user.type(
      screen.getByLabelText('Reason (required, 10+ chars)'),
      'Static demo page, not a real issue.',
    )
    const save = screen.getByRole('button', { name: 'Save verification' })
    expect(save).toBeEnabled()
    await user.click(save)

    expect(penpalApi.verifyFinding).toHaveBeenCalledWith('9', {
      decision: 'false_positive',
      likelihood: null,
      impact: null,
      final_remediation: null,
      reason: 'Static demo page, not a real issue.',
    })
    expect(await screen.findByText('Verification saved.')).toBeInTheDocument()
    expect(screen.getByLabelText('Likelihood')).toHaveValue('')
    expect(screen.getByLabelText('Impact')).toHaveValue('')
    expect(screen.queryByText(/Score 4 × 5/)).not.toBeInTheDocument()
  })

  it('shows AI output as readable sections with a JSON toggle', async () => {
    const user = userEvent.setup()
    penpalApi.analyses.mockResolvedValue({ data: [interpretation] })
    renderPage()

    await screen.findByText('Missing CSP')
    expect(screen.getByText('The CSP header is missing.')).toBeInTheDocument()
    expect(screen.getByText('Check response headers')).toBeInTheDocument()
    expect(screen.queryByText(/plain_language_explanation/)).not.toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'JSON' }))
    expect(screen.getByText(/plain_language_explanation/)).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Human view' }))
    expect(screen.getByText('The CSP header is missing.')).toBeInTheDocument()
  })

  it('labels AI advice as advisory and applies a clearly labelled estimate', async () => {
    const user = userEvent.setup()
    penpalApi.analyses.mockResolvedValue({ data: [interpretation] })
    renderPage()

    await screen.findByText('Missing CSP')
    expect(screen.getByText(/AI cannot currently suggest Likelihood or Impact/)).toBeInTheDocument()
    expect(screen.getByRole('option', { name: '4 — Likely' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Use 3 × 3 estimate' }))
    expect(screen.getByLabelText('Likelihood')).toHaveValue('3')
    expect(screen.getByLabelText('Impact')).toHaveValue('3')
    expect(screen.getByText(/not an AI prediction of/)).toBeInTheDocument()
  })

  it('forces a fresh analysis when analyzing again', async () => {
    const user = userEvent.setup()
    penpalApi.analyses.mockResolvedValue({ data: [interpretation] })
    penpalApi.analyzeFinding.mockResolvedValue({ data: {} })
    renderPage()

    await screen.findByText('Missing CSP')
    await user.click(screen.getByRole('button', { name: 'Analyze again' }))

    expect(penpalApi.analyzeFinding).toHaveBeenCalledWith('9', true)
  })

  it('centers the Analyze button in the empty AI analysis state', async () => {
    const user = userEvent.setup()
    penpalApi.analyzeFinding.mockResolvedValue({})
    renderPage()

    await screen.findByText('Missing CSP')
    expect(screen.getByText('No AI analysis yet')).toBeInTheDocument()
    // Only the centered empty-state button — no duplicate in the card header.
    expect(screen.getAllByRole('button', { name: 'Analyze' })).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: 'Analyze' }))
    expect(penpalApi.analyzeFinding).toHaveBeenCalledWith('9')
  })

  it('shows one interpretation and one remediation per AI analysis page', async () => {
    const user = userEvent.setup()
    const interpret = (n) => ({
      ...interpretation,
      id: n,
      output: {
        ...interpretation.output,
        plain_language_explanation: `Explanation text ${n}`,
      },
    })
    const remediate = (n) => ({
      id: n,
      function: 'remediate',
      provider: 'mock',
      model: 'mock-1',
      latency_ms: 5,
      status: 'success',
      output: { summary: `Remediation text ${n}`, steps: [`Step ${n}`], effort: 'low' },
    })
    // Newest first: three runs, each a remediate + interpret pair.
    penpalApi.analyses.mockResolvedValue({
      data: [remediate(6), interpret(5), remediate(4), interpret(3), remediate(2), interpret(1)],
    })
    renderPage()

    await screen.findByText('Missing CSP')
    // Labels are Interpretation / Remediation (not Explanation / Fix suggestion).
    expect(screen.getByText('Interpretation')).toBeInTheDocument()
    expect(screen.getByText('Remediation')).toBeInTheDocument()
    expect(screen.queryByText('Explanation')).not.toBeInTheDocument()
    expect(screen.queryByText('Fix suggestion')).not.toBeInTheDocument()
    // Page 1: exactly the newest run — one interpretation + one remediation.
    // (Remediation text 6 also appears in the "How to fix" glance card.)
    expect(screen.getByText('Explanation text 5')).toBeInTheDocument()
    expect(screen.getAllByText('Remediation text 6').length).toBeGreaterThan(0)
    expect(screen.queryByText('Explanation text 3')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByText(/1.1 of 3/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Next page' }))

    expect(screen.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByText(/2.2 of 3/)).toBeInTheDocument()
    expect(screen.getByText('Explanation text 3')).toBeInTheDocument()
    expect(screen.getByText('Remediation text 4')).toBeInTheDocument()
    expect(screen.queryByText('Explanation text 5')).not.toBeInTheDocument()
    expect(screen.queryByText('Explanation text 1')).not.toBeInTheDocument()
  })

  it('handles an analysis with no stored output', async () => {
    penpalApi.analyses.mockResolvedValue({
      data: [{ ...interpretation, id: 3, status: 'failed', output: null, error: 'provider timeout' }],
    })
    renderPage()

    await screen.findByText('Missing CSP')
    expect(screen.getByText('provider timeout')).toBeInTheDocument()
    expect(screen.getByText('No structured output was stored for this analysis.')).toBeInTheDocument()
  })
})
