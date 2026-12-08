import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../context/AssessmentContext', () => ({
  useAssessments: vi.fn(),
}))
vi.mock('../services/penpalApi', () => ({
  penpalApi: {
    getAssessment: vi.fn(),
    scope: vi.fn(),
    scans: vi.fn(),
    dashboard: vi.fn(),
    confirmAuthorization: vi.fn(),
    addScope: vi.fn(),
    deleteScope: vi.fn(),
    checkScope: vi.fn(),
    createScan: vi.fn(),
  },
}))

import { useAssessments } from '../context/AssessmentContext'
import { penpalApi } from '../services/penpalApi'
import AssessmentDetail from './AssessmentDetail'

const assessment = {
  id: 7,
  name: 'LSRS',
  target_name: 'LSRS',
  target_base_url: 'http://target:3000',
  authorization_confirmed: false,
  status: 'draft',
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/assessments/7']}>
      <Routes>
        <Route path="/assessments/:id" element={<AssessmentDetail />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  useAssessments.mockReturnValue({
    selectedAssessment: null,
    assessments: [assessment],
    loading: false,
    selectAssessment: vi.fn(),
    refresh: vi.fn(),
  })
  penpalApi.getAssessment.mockResolvedValue({ data: assessment })
  penpalApi.scope.mockResolvedValue({ data: [] })
  penpalApi.scans.mockResolvedValue({ data: { items: [] } })
  penpalApi.dashboard.mockResolvedValue({
    data: {
      total_findings: 0,
      status_counts: { confirmed: 0, pending: 0 },
      ai_coverage: { coverage_percent: 0 },
    },
  })
})

describe('assessment detail', () => {
  it('confirms authorization with the backend request body', async () => {
    const user = userEvent.setup()
    penpalApi.confirmAuthorization.mockResolvedValue({
      data: { ...assessment, authorization_confirmed: true, status: 'ready' },
    })
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Confirm authorization' }))

    expect(penpalApi.confirmAuthorization).toHaveBeenCalledWith('7')
    expect(await screen.findByText('Authorization confirmed.')).toBeInTheDocument()
  })

  it('uses the backend scope-check path with the expected payload', async () => {
    const user = userEvent.setup()
    const confirmed = { ...assessment, authorization_confirmed: true }
    penpalApi.getAssessment.mockResolvedValue({ data: confirmed })
    penpalApi.checkScope.mockResolvedValue({
      data: { allowed: true, reasons: [], resolved_ips: [] },
    })
    renderPage()

    const input = await screen.findByPlaceholderText('Dry-run a URL against scope')
    await user.type(input, 'http://target:3000/')
    await user.click(screen.getByRole('button', { name: 'Check' }))

    expect(penpalApi.checkScope).toHaveBeenCalledWith('7', {
      target: 'http://target:3000/',
      tool: 'http_checks',
      ports: [],
    })
    expect(await screen.findByText('Allowed')).toBeInTheDocument()
  })

  it('shows actionable scope rejection guidance', async () => {
    const user = userEvent.setup()
    const confirmed = { ...assessment, authorization_confirmed: true }
    penpalApi.getAssessment.mockResolvedValue({ data: confirmed })
    penpalApi.checkScope.mockResolvedValue({
      data: {
        allowed: false,
        reasons: ['target does not match any in-scope rule (default deny)'],
        guidance: ['Add an in-scope entry covering the scan target.'],
        expected_scope: ['host (example.com)', 'url_prefix (https://example.com/)'],
      },
    })
    renderPage()

    const input = await screen.findByPlaceholderText('Dry-run a URL against scope')
    await user.type(input, 'http://target:3000/')
    await user.click(screen.getByRole('button', { name: 'Check' }))

    expect(await screen.findByText('Blocked')).toBeInTheDocument()
    expect(
      screen.getByText('Add an in-scope entry covering the scan target.'),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Expected scope: host (example.com) or url_prefix (https://example.com/)',
      ),
    ).toBeInTheDocument()
  })
})
