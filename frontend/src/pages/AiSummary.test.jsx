import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../context/assessments', () => ({
  useAssessments: vi.fn(),
}))
vi.mock('../services/penpalApi', () => ({
  penpalApi: {
    aiStatus: vi.fn(),
    dashboard: vi.fn(),
    summary: vi.fn(),
    findings: vi.fn(),
    getScan: vi.fn(),
    analyses: vi.fn(),
    analyzeFinding: vi.fn(),
    bulkAnalyze: vi.fn(),
    generateSummary: vi.fn(),
    editSummary: vi.fn(),
    approveSummary: vi.fn(),
  },
}))

import { useAssessments } from '../context/assessments'
import { penpalApi } from '../services/penpalApi'
import AiSummary from './AiSummary'

const finding = {
  id: 21,
  title: 'SQL injection in search',
  category: 'injection',
  source: 'zap',
  verification_status: 'pending',
  tool_severity: 'high',
  ai_suggested_severity: null,
  has_interpretation: true,
  has_remediation: true,
  latest_analyzed_at: '2026-12-01T00:00:00Z',
  scan_id: 4,
  affected_url: 'http://target:3000/search?q=test',
}
const secondFinding = {
  ...finding,
  id: 22,
  title: 'Missing security header',
  has_interpretation: false,
  has_remediation: false,
  latest_analyzed_at: null,
  scan_id: null,
  affected_url: 'http://target:3000/',
}
const confirmedFinding = {
  ...finding,
  id: 23,
  title: 'Confirmed SQL injection',
  verification_status: 'confirmed',
  final_severity: 'critical',
  description: 'Untrusted search input can expose database records.',
}
const secondConfirmedFinding = {
  ...confirmedFinding,
  id: 24,
  title: 'Session cookie missing HttpOnly',
  final_severity: 'high',
  description: 'Injected scripts may read the session cookie.',
}

const analyses = [
  {
    id: 1,
    function: 'interpret',
    provider: 'mock',
    model: 'mock-v1',
    latency_ms: 10,
    status: 'success',
    output: {
      plain_language_explanation: 'Untrusted input may reach a database query.',
      why_it_matters: 'An attacker may read or alter data.',
      suggested_severity: 'high',
      severity_rationale: 'The result could expose application data.',
      confidence: 'medium',
      likely_false_positive: false,
      verification_hints: ['Review the search query handling.'],
    },
  },
  {
    id: 2,
    function: 'remediate',
    provider: 'mock',
    model: 'mock-v1',
    latency_ms: 10,
    status: 'success',
    output: {
      summary: 'Use parameterized queries.',
      steps: ['Bind the search input as a query parameter.'],
      effort: 'low',
      references: [],
    },
  },
]

beforeEach(() => {
  vi.clearAllMocks()
  useAssessments.mockReturnValue({
    assessmentId: 7,
    selectedAssessment: { name: 'Local assessment' },
    loading: false,
  })
  penpalApi.aiStatus.mockResolvedValue({ data: { total_findings: 1 } })
  penpalApi.dashboard.mockResolvedValue({
    data: {
      status_counts: { confirmed: 0, pending: 0, false_positive: 0, needs_retest: 0 },
    },
  })
  penpalApi.summary.mockResolvedValue({ data: { latest: null, history: [] } })
  penpalApi.findings.mockResolvedValue({ data: { items: [finding, secondFinding], total: 2 } })
  penpalApi.getScan.mockResolvedValue({
    data: { id: 4, tool: 'zap', profile: 'baseline', target: 'http://target:3000/' },
  })
  penpalApi.analyses.mockResolvedValue({ data: [] })
  penpalApi.analyzeFinding.mockResolvedValue({ data: { analyses } })
})

describe('AI summary finding analysis', () => {
  it('starts in the no-draft state when a saved summary exists from an earlier session', async () => {
    penpalApi.dashboard.mockResolvedValue({
      data: { status_counts: { confirmed: 5, pending: 1, false_positive: 1, needs_retest: 1 } },
    })
    penpalApi.summary.mockResolvedValue({
      data: {
        latest: {
          id: 44,
          status: 'approved',
          provider: 'openai_compat',
          model: 'test-model',
          text: 'Previously approved summary.',
          output: {
            executive_summary: 'Previously approved summary.',
            key_risks: ['Previously saved risk.'],
          },
          overall_risk: 'high',
        },
        history: [],
      },
    })
    render(
      <MemoryRouter>
        <AiSummary />
      </MemoryRouter>,
    )

    const summarySection = await screen.findByRole('region', { name: 'Assessment summary' })
    expect(within(summarySection).getByText('No draft yet')).toBeInTheDocument()
    expect(within(summarySection).getAllByRole('button', { name: 'Generate draft' })).toHaveLength(1)
    expect(within(summarySection).queryByRole('button', { name: 'Regenerate' })).not.toBeInTheDocument()
    expect(within(summarySection).queryByDisplayValue('Previously approved summary.'))
      .not.toBeInTheDocument()
  })

  it('groups draft generation and summary text in one section', async () => {
    render(
      <MemoryRouter>
        <AiSummary />
      </MemoryRouter>,
    )

    const summarySection = await screen.findByRole('region', { name: 'Assessment summary' })
    expect(within(summarySection).getByText('No draft yet')).toBeInTheDocument()
    expect(within(summarySection).getAllByRole('button', { name: 'Generate draft' })
      .every((button) => button.disabled)).toBe(true)
    expect(within(summarySection).getByText('0 confirmed · included')).toBeInTheDocument()
    expect(within(summarySection).getByText('0 pending · excluded')).toBeInTheDocument()
    expect(within(summarySection).getByText('0 false positive · excluded')).toBeInTheDocument()
    expect(within(summarySection).getByText('0 needs retest · excluded')).toBeInTheDocument()
    expect(within(summarySection).getByText(/Generate an AI-assisted executive summary and key risks from the 0 confirmed findings/i)).toBeInTheDocument()
    expect(within(summarySection).getAllByRole('button', { name: 'Generate draft' })).toHaveLength(1)
  })

  it('allows summary generation when confirmed findings exist', async () => {
    const user = userEvent.setup()
    const generatedSummary = {
      id: 8,
      status: 'draft',
      provider: 'openai_compat',
      model: 'test-model',
      text: 'Two confirmed findings expose input handling and session weaknesses.',
      output: {
        executive_summary: 'Two confirmed findings expose input handling and session weaknesses.',
        key_risks: [
          'Unvalidated input could affect application data.',
          'Weak session settings could expose user accounts.',
        ],
        limitations_note: 'AI-generated draft; assessor review required.',
      },
      overall_risk: 'high',
      edited_text: null,
    }
    penpalApi.dashboard.mockResolvedValue({
      data: {
        status_counts: { confirmed: 2, pending: 1, false_positive: 1, needs_retest: 1 },
      },
    })
    penpalApi.findings.mockResolvedValue({
      data: { items: [confirmedFinding, secondConfirmedFinding, finding], total: 3 },
    })
    penpalApi.generateSummary.mockResolvedValue({ data: generatedSummary })
    render(
      <MemoryRouter>
        <AiSummary />
      </MemoryRouter>,
    )

    const summarySection = await screen.findByRole('region', { name: 'Assessment summary' })
    expect(within(summarySection).getByText('2 confirmed · included')).toBeInTheDocument()
    expect(within(summarySection).getByText('1 pending · excluded')).toBeInTheDocument()
    expect(within(summarySection).getByText((_, element) => (
      element?.tagName === 'P'
      && element.textContent.includes('Generate an AI-assisted executive summary and key risks from the 2 confirmed findings.')
    ))).toBeInTheDocument()
    await user.click(within(summarySection).getByRole('button', { name: 'Generate draft' }))
    expect(penpalApi.generateSummary).toHaveBeenCalledWith(7)
    const expectedText = [
      generatedSummary.output.executive_summary,
      '',
      'Key risks',
      '- Unvalidated input could affect application data.',
      '- Weak session settings could expose user accounts.',
    ].join('\n')
    const textarea = await screen.findByRole('textbox', { name: 'Executive summary and key risks' })
    expect(textarea).toHaveValue(expectedText)
    expect(within(summarySection).getByText('Overall risk: High')).toBeInTheDocument()
    expect(within(summarySection).getByText('AI-generated draft based on 2 confirmed findings. Review and edit before approving.')).toBeInTheDocument()

    await user.clear(textarea)
    const editedText = 'Reviewed executive summary with no risk-list section.'
    await user.type(textarea, editedText)
    expect(within(summarySection).getByText('Unsaved edits · save before approving')).toBeInTheDocument()
    expect(within(summarySection).getByRole('button', { name: 'Save edits' })).toBeEnabled()

    penpalApi.editSummary.mockResolvedValue({
      data: { ...generatedSummary, text: editedText, edited_text: editedText },
    })
    penpalApi.approveSummary.mockResolvedValue({
      data: { ...generatedSummary, status: 'approved', text: editedText, edited_text: editedText },
    })
    await user.click(within(summarySection).getByRole('button', { name: 'Approve summary' }))
    expect(penpalApi.editSummary).toHaveBeenCalledWith(8, editedText)
    expect(penpalApi.approveSummary).toHaveBeenCalledWith(8)
    const approvedTextarea = await screen.findByRole('textbox', { name: 'Executive summary and key risks' })
    expect(approvedTextarea).toBeDisabled()
    expect(approvedTextarea).toHaveValue(editedText)
    const regenerateButton = within(summarySection).getByRole('button', { name: 'Regenerate' })
    expect(regenerateButton).toBeEnabled()

    const regeneratedSummary = {
      ...generatedSummary,
      id: 9,
      status: 'draft',
      text: 'Regenerated summary from the same confirmed findings.',
      output: {
        executive_summary: 'Regenerated summary from the same confirmed findings.',
        key_risks: ['Regenerated risk.'],
      },
    }
    penpalApi.generateSummary.mockResolvedValueOnce({ data: regeneratedSummary })
    await user.click(regenerateButton)
    const regeneratedTextarea = await screen.findByRole('textbox', { name: 'Executive summary and key risks' })
    expect(regeneratedTextarea).toBeEnabled()
    expect(regeneratedTextarea).toHaveValue(
      'Regenerated summary from the same confirmed findings.\n\nKey risks\n- Regenerated risk.',
    )
    expect(within(summarySection).getByText(/draft · openai_compat\/test-model/)).toBeInTheDocument()
  })

  it('badges already-analyzed findings in the list before selection', async () => {
    render(
      <MemoryRouter>
        <AiSummary />
      </MemoryRouter>,
    )

    const analyzedButton = await screen.findByRole('button', { name: /SQL injection in search/ })
    expect(within(analyzedButton).getByText('Analyzed')).toBeInTheDocument()
    const unanalyzedButton = screen.getByRole('button', { name: /Missing security header/ })
    expect(within(unanalyzedButton).queryByText('Analyzed')).not.toBeInTheDocument()
    expect(penpalApi.analyses).not.toHaveBeenCalled()
  })

  it('does not analyze on load or selection, then caches results by finding', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <AiSummary />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Finding analysis' })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /SQL injection in search/ })).toBeInTheDocument()
    expect(screen.queryByLabelText('Selected finding analysis')).not.toBeInTheDocument()
    expect(penpalApi.analyses).not.toHaveBeenCalled()
    expect(penpalApi.analyzeFinding).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: /SQL injection in search/ }))
    const panel = await screen.findByLabelText('Selected finding analysis')
    expect(within(panel).getByRole('heading', { name: finding.title })).toBeInTheDocument()
    expect(within(panel).getByText('Zap')).toBeInTheDocument()
    expect(within(panel).getByText('Category')).toBeInTheDocument()
    expect(within(panel).getByText('http://target:3000/search?q=test')).toBeInTheDocument()
    expect(within(panel).getByRole('link', { name: 'Review evidence and verify finding' }))
      .toHaveAttribute('href', '/findings/21')
    expect(within(panel).getByText('AI interpretation and remediation are generated on demand.')).toBeInTheDocument()
    expect(within(panel).getByRole('button', { name: 'Analyze finding' })).toBeInTheDocument()
    expect(penpalApi.analyses).not.toHaveBeenCalled()
    expect(penpalApi.analyzeFinding).not.toHaveBeenCalled()

    await user.click(within(panel).getByRole('button', { name: 'Analyze finding' }))

    expect(penpalApi.analyzeFinding).toHaveBeenCalledWith(finding.id)
    expect(await screen.findByText('Untrusted input may reach a database query.')).toBeInTheDocument()
    await user.click(within(panel).getByRole('tab', { name: 'JSON' }))
    expect(within(panel).getByText(/plain_language_explanation/)).toBeInTheDocument()
    await user.click(within(panel).getByRole('tab', { name: 'Human view' }))
    await user.click(within(panel).getByRole('button', { name: /Remediation/ }))
    expect(screen.getByText('Use parameterized queries.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Missing security header/ }))
    await user.click(screen.getByRole('button', { name: /SQL injection in search/ }))
    expect(await screen.findByText('Untrusted input may reach a database query.')).toBeInTheDocument()
    expect(penpalApi.analyzeFinding).toHaveBeenCalledTimes(1)
    expect(penpalApi.analyses).not.toHaveBeenCalled()

    expect(screen.getByRole('button', { name: 'Re-analyze' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Refresh results' }))
    const refreshedPanel = screen.getByLabelText('Selected finding analysis')
    expect(within(refreshedPanel).getByRole('button', { name: 'Analyze finding' })).toBeInTheDocument()
  })

  it('forces fresh analysis when re-analyzing a finding', async () => {
    const user = userEvent.setup()
    penpalApi.analyzeFinding.mockResolvedValue({ data: { analyses } })
    render(
      <MemoryRouter>
        <AiSummary />
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: /SQL injection in search/ }))
    const panel = await screen.findByLabelText('Selected finding analysis')
    await user.click(within(panel).getByRole('button', { name: 'Analyze finding' }))
    expect(await screen.findByText('Untrusted input may reach a database query.')).toBeInTheDocument()
    expect(penpalApi.analyzeFinding).toHaveBeenCalledWith(finding.id)

    await user.click(screen.getByRole('button', { name: 'Re-analyze' }))
    expect(penpalApi.analyzeFinding).toHaveBeenLastCalledWith(finding.id, true)
  })

  it('shows an error and retries the selected finding analysis', async () => {
    const user = userEvent.setup()
    penpalApi.analyzeFinding
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ data: { analyses } })
    render(
      <MemoryRouter>
        <AiSummary />
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: /SQL injection in search/ }))
    const panel = await screen.findByLabelText('Selected finding analysis')
    await user.click(within(panel).getByRole('button', { name: 'Analyze finding' }))
    expect(await within(panel).findByRole('alert')).toHaveTextContent('Cannot reach the PenPal API')

    await user.click(within(panel).getByRole('button', { name: 'Retry analysis' }))
    expect(await screen.findByText('Untrusted input may reach a database query.')).toBeInTheDocument()
    expect(penpalApi.analyzeFinding).toHaveBeenCalledTimes(2)
  })

  it('asks before regenerating over unsaved summary edits', async () => {
    const user = userEvent.setup()
    const firstDraft = {
      id: 8,
      status: 'draft',
      provider: 'openai_compat',
      model: 'test-model',
      text: 'First generated summary.',
      output: { executive_summary: 'First generated summary.', key_risks: ['First risk.'] },
      overall_risk: 'medium',
    }
    const secondDraft = {
      ...firstDraft,
      id: 9,
      text: 'Second generated summary.',
      output: { executive_summary: 'Second generated summary.', key_risks: ['Second risk.'] },
    }
    penpalApi.dashboard.mockResolvedValue({
      data: { status_counts: { confirmed: 1, pending: 0, false_positive: 0, needs_retest: 0 } },
    })
    penpalApi.generateSummary
      .mockResolvedValueOnce({ data: firstDraft })
      .mockResolvedValueOnce({ data: secondDraft })
    render(
      <MemoryRouter>
        <AiSummary />
      </MemoryRouter>,
    )

    const summarySection = await screen.findByRole('region', { name: 'Assessment summary' })
    await user.click(within(summarySection).getByRole('button', { name: 'Generate draft' }))
    const textarea = await screen.findByRole('textbox', { name: 'Executive summary and key risks' })
    await user.type(textarea, ' Unsaved edit')
    await user.click(within(summarySection).getByRole('button', { name: 'Regenerate' }))

    expect(await within(summarySection).findByText('Regenerating will replace your unsaved edits.'))
      .toBeInTheDocument()
    expect(penpalApi.generateSummary).toHaveBeenCalledTimes(1)
    await user.click(within(summarySection).getByRole('button', { name: 'Keep editing' }))
    expect(textarea.value).toContain('Unsaved edit')

    await user.click(within(summarySection).getByRole('button', { name: 'Regenerate' }))
    await user.click(within(summarySection).getByRole('button', { name: 'Discard and regenerate' }))
    expect(await screen.findByDisplayValue(/Second generated summary/)).toBeInTheDocument()
    expect(penpalApi.generateSummary).toHaveBeenCalledTimes(2)
  })

  it('moves through findings with arrow keys and closes the panel with Escape', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <AiSummary />
      </MemoryRouter>,
    )

    await screen.findByRole('button', { name: /SQL injection in search/ })
    await user.keyboard('{ArrowUp}')
    expect(await screen.findByRole('heading', { name: secondFinding.title })).toBeInTheDocument()
    await user.keyboard('{ArrowDown}')
    expect(await screen.findByRole('heading', { name: finding.title })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByLabelText('Selected finding analysis')).not.toBeInTheDocument()
    expect(penpalApi.analyzeFinding).not.toHaveBeenCalled()
  })
})
