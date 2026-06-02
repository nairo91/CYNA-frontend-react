import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiGet, apiPost, onUnauthorized, setAuthTokenProvider } from '../http'

function jsonResponse(payload, init = {}) {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { 'content-type': 'application/ld+json' },
    ...init,
  })
}

describe('apiRequest HTTP wrapper', () => {
  beforeEach(() => {
    setAuthTokenProvider(() => null)
    global.fetch = vi.fn()
  })

  it('serializes JSON-LD compatible requests and injects the JWT token', async () => {
    setAuthTokenProvider(() => 'jwt-token')
    fetch.mockResolvedValueOnce(jsonResponse({ ok: true }))

    await expect(apiPost('/api/private', { name: 'CYNA' })).resolves.toEqual({ ok: true })

    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/private'),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ name: 'CYNA' }),
        headers: expect.objectContaining({
          Accept: 'application/ld+json, application/json;q=0.9',
          Authorization: 'Bearer jwt-token',
          'Content-Type': 'application/json',
        }),
      }),
    )
  })

  it('does not attach Authorization when authenticated is false', async () => {
    setAuthTokenProvider(() => 'jwt-token')
    fetch.mockResolvedValueOnce(jsonResponse({ public: true }))

    await apiGet('/api/saas_services', { authenticated: false })

    expect(fetch.mock.calls[0][1].headers).not.toHaveProperty('Authorization')
  })

  it('notifies unauthorized listeners and throws explicit API errors on 401', async () => {
    const listener = vi.fn()
    const unsubscribe = onUnauthorized(listener)
    fetch.mockResolvedValueOnce(jsonResponse({ message: 'JWT invalide.' }, { status: 401 }))

    await expect(apiGet('/api/orders')).rejects.toMatchObject({
      status: 401,
      message: 'JWT invalide.',
    })

    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe()
  })

  it('uses Hydra descriptions for API Platform negative responses', async () => {
    fetch.mockResolvedValueOnce(jsonResponse({ 'hydra:description': 'Format JSON-LD corrompu.' }, { status: 400 }))

    await expect(apiPost('/api/users', '{bad-json', { contentType: 'application/ld+json' }))
      .rejects
      .toMatchObject({
        status: 400,
        message: 'Format JSON-LD corrompu.',
      })
  })
})
