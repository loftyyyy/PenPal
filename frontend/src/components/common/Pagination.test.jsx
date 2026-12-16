import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import Pagination from './Pagination'
import { pageWindow } from '../../utils/pagination'

describe('pageWindow', () => {
  it('lists every page when there are seven or fewer', () => {
    expect(pageWindow(1, 3)).toEqual([1, 2, 3])
    expect(pageWindow(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  it('keeps the first, last and neighbouring pages with gaps between', () => {
    expect(pageWindow(1, 12)).toEqual([1, 2, 3, 4, 5, 'gap', 12])
    expect(pageWindow(6, 12)).toEqual([1, 'gap', 5, 6, 7, 'gap', 12])
    expect(pageWindow(12, 12)).toEqual([1, 'gap', 8, 9, 10, 11, 12])
  })
})

describe('Pagination', () => {
  it('renders nothing for an empty table', () => {
    const { container } = render(<Pagination page={1} pageSize={10} total={0} onPageChange={() => {}} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('shows the count but no controls when everything fits on one page', () => {
    render(<Pagination page={1} pageSize={10} total={3} onPageChange={() => {}} />)
    expect(screen.getByText('3 items')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('marks the current page and moves between pages', async () => {
    const user = userEvent.setup()
    const onPageChange = vi.fn()
    render(<Pagination page={2} pageSize={10} total={42} onPageChange={onPageChange} />)

    expect(screen.getByText('11–20 of 42')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page')

    await user.click(screen.getByRole('button', { name: 'Page 5' }))
    await user.click(screen.getByRole('button', { name: 'Next page' }))
    await user.click(screen.getByRole('button', { name: 'Previous page' }))
    await user.click(screen.getByRole('button', { name: 'Page 2' }))
    expect(onPageChange.mock.calls).toEqual([[5], [3], [1]])
  })
})
