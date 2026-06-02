import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../context/AuthContext', () => ({
  useAuth: vi.fn(),
}))

import { useAuth } from '../../context/AuthContext'
import { ProtectedRoute } from '../ProtectedRoute'

function renderProtected(authState, roles) {
  useAuth.mockReturnValue(authState)

  return render(
    <MemoryRouter initialEntries={['/private']}>
      <Routes>
        <Route
          path="/private"
          element={(
            <ProtectedRoute roles={roles}>
              <p>Private page</p>
            </ProtectedRoute>
          )}
        />
        <Route path="/login" element={<p>Login page</p>} />
        <Route path="/" element={<p>Home page</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('ProtectedRoute', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows an initialization state while auth is hydrating', () => {
    renderProtected({ isInitializing: true, isAuthenticated: false, user: null })

    expect(screen.getByText(/Chargement/)).toBeInTheDocument()
  })

  it('redirects anonymous users to login', () => {
    renderProtected({ isInitializing: false, isAuthenticated: false, user: null })

    expect(screen.getByText('Login page')).toBeInTheDocument()
  })

  it('redirects authenticated users without required role to home', () => {
    renderProtected({
      isInitializing: false,
      isAuthenticated: true,
      user: { roles: ['ROLE_USER'] },
    }, ['ROLE_ADMIN'])

    expect(screen.getByText('Home page')).toBeInTheDocument()
  })

  it('renders children for authenticated users with matching role', () => {
    renderProtected({
      isInitializing: false,
      isAuthenticated: true,
      user: { roles: ['ROLE_ADMIN'] },
    }, ['ROLE_ADMIN'])

    expect(screen.getByText('Private page')).toBeInTheDocument()
  })
})
