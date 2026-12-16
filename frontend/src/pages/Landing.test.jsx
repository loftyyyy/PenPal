import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AuthProvider } from '../context/AuthContext'
import Landing from './Landing'

describe('landing page', () => {
  const markup = renderToStaticMarkup(
    <MemoryRouter>
      <AuthProvider>
        <Landing />
      </AuthProvider>
    </MemoryRouter>,
  )

  it('introduces the system and its sections', () => {
    expect(markup).toContain('verified by a person.')
    expect(markup).toContain('id="how-it-works"')
    expect(markup).toContain('Tools and coverage')
  })

  it('offers sign-in and no sign-up', () => {
    expect(markup).toContain('href="/login"')
    expect(markup).not.toMatch(/sign up|get started/i)
  })
})
