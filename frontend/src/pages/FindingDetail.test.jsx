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

  it('paginates earlier AI analyses below the latest run', async () => {
    const user = userEvent.setup()
    const make = (n) => ({
      ...interpretation,
      id: n,
      output: {
        ...interpretation.output,
        plain_language_explanation: `Interpretation ${n}`,
      },
    })
    // Newest first (ids 6..1, all interpret for brevity): id 6 is the latest
    // run; ids 5..1 are earlier analyses paginated two per page.
    penpalApi.analyses.mockResolvedValue({
      data: [make(6), make(5), make(4), make(3), make(2), make(1)],
    })
    renderPage()

    await screen.findByText('Missing CSP')
    expect(screen.getByText('Interpretation 6')).toBeInTheDocument()
    expect(screen.getByText('Earlier analyses')).toBeInTheDocument()
    expect(screen.getByText('Interpretation 5')).toBeInTheDocument()
    expect(screen.getByText('Interpretation 4')).toBeInTheDocument()
    expect(screen.queryByText('Interpretation 3')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByText(/1.2 of 5/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Next page' }))

    expect(screen.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByText(/3.4 of 5/)).toBeInTheDocument()
    expect(screen.getByText('Interpretation 3')).toBeInTheDocument()
    expect(screen.getByText('Interpretation 2')).toBeInTheDocument()
    expect(screen.queryByText('Interpretation 5')).not.toBeInTheDocument()
    // Latest run stays pinned above the paginated earlier analyses.
    expect(screen.getByText('Interpretation 6')).toBeInTheDocument()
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
