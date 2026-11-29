import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../context/AssessmentContext', () => ({
  useAssessments: vi.fn(() => ({ selectedAssessment: { id: 7, name: 'LSRS' } })),
}))
vi.mock('../services/penpalApi', () => ({
  penpalApi: {
    finding: vi.fn(),
    evidence: vi.fn(),
    analyses: vi.fn(),
    verifyFinding: vi.fn(),
    analyzeFinding: vi.fn(),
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
})
