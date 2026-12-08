import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../context/AssessmentContext', () => ({
  useAssessments: vi.fn(),
}))
vi.mock('../services/penpalApi', () => ({
  penpalApi: { dashboard: vi.fn(), findings: vi.fn() },
}))

import { useAssessments } from '../context/AssessmentContext'
import { penpalApi } from '../services/penpalApi'
import Dashboard from './Dashboard'
import Findings from './Findings'

const assessment = { id: 7, name: 'LSRS' }

beforeEach(() => {
  vi.clearAllMocks()
  useAssessments.mockReturnValue({
    assessmentId: 7,
    selectedAssessment: assessment,
    assessments: [assessment],
    loading: false,
    selectAssessment: vi.fn(),
    refresh: vi.fn(),
  })
})

describe('assessment-scoped pages', () => {
  it('loads the dashboard from the assessment dashboard endpoint', async () => {
    penpalApi.dashboard.mockResolvedValue({
      data: {
        total_findings: 3,
        severity_confirmed: { critical: 0, high: 2, medium: 1, low: 0, info: 0 },
        status_counts: { pending: 1, confirmed: 2, false_positive: 0, needs_retest: 0 },
        scan_history: [],
        ai_coverage: { analyzed: 2, total: 3, coverage_percent: 66.7 },
        top_confirmed_findings: [],
        last_updated_at: '2026-11-29T00:00:00Z',
      },
    })

    render(<MemoryRouter><Dashboard /></MemoryRouter>)

    expect((await screen.findAllByText('LSRS')).length).toBeGreaterThan(0)
    expect(screen.getByText('3')).toBeInTheDocument()
    expect(penpalApi.dashboard).toHaveBeenCalledWith(7)
  })

  it('loads findings from the assessment findings endpoint and maps backend fields', async () => {
    penpalApi.findings.mockResolvedValue({
      data: {
        total: 1,
        page: 1,
        page_size: 15,
        items: [
          {
            id: 9,
            title: 'Missing CSP',
            category: 'security_configuration',
            source: 'zap',
            final_severity: null,
            ai_suggested_severity: 'medium',
            tool_severity: 'low',
            verification_status: 'pending',
            last_seen_at: '2026-11-29T00:00:00Z',
          },
        ],
      },
    })

    render(<MemoryRouter><Findings /></MemoryRouter>)

    const title = await screen.findByText('Missing CSP')
    expect(within(title.closest('tr')).getByText('Medium')).toBeInTheDocument()
    expect(penpalApi.findings).toHaveBeenCalledWith(7, expect.objectContaining({ page: 1, page_size: 15 }))
  })
})
