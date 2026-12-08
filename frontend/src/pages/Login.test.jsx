import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AuthProvider } from '../context/AuthContext'
import Login from './Login'

describe('login page', () => {
  it('renders the PenPal logo and credential fields', () => {
    const markup = renderToStaticMarkup(
      <MemoryRouter>
        <AuthProvider>
          <Login />
        </AuthProvider>
      </MemoryRouter>,
    )

    expect(markup).toContain('src="/logo.png"')
    expect(markup).toContain('type="email"')
    expect(markup).toContain('type="password"')
  })
})
