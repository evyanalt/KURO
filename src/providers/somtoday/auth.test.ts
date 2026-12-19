import { describe, expect, it } from 'vitest'
import {
  buildAuthorizationUrl,
  createOAuthRequest,
  createPkceChallenge,
  createRandomVerifier,
  validateCallback,
  validateSomtodayApiBase,
} from './auth'
import { InMemorySomtodayCredentialStore } from './memoryCredentialStore'
import { SomtodayAuth } from './auth'

describe('Somtoday OAuth helpers', () => {
  it('creates an S256 PKCE challenge and secure state', async () => {
    const verifier = createRandomVerifier(64)
    expect(verifier).toHaveLength(64)
    expect(verifier).not.toMatch(/[^A-Za-z0-9\-._~]/)
    await expect(createPkceChallenge(verifier)).resolves.toBeTypeOf('string')

    const request = await createOAuthRequest(
      'tenant-uuid',
      'somtoday://nl.topicus.somtoday.leerling/oauth/callback',
      1_000,
    )
    expect(request.expiresAt).toBe(301_000)
    expect(request.state).not.toBe('')

    const authorizationUrl = new URL(buildAuthorizationUrl(request))
    expect(authorizationUrl.searchParams.get('code_challenge_method')).toBe('S256')
    expect(authorizationUrl.searchParams.get('tenant_uuid')).toBe('tenant-uuid')
  })

  it('validates callback issuer, state and exact callback shape', async () => {
    const request = await createOAuthRequest('tenant-uuid', undefined, 1_000)
    const callback =
      `somtoday://nl.topicus.somtoday.leerling/oauth/callback`
      + `?code=authorization-code&state=${encodeURIComponent(request.state)}&iss=https%3A%2F%2Fsomtoday.nl`

    expect(validateCallback(callback, request, 2_000)).toEqual({
      code: 'authorization-code',
    })
    expect(() =>
      validateCallback(
        `somtoday://example.invalid/callback?code=x&state=${request.state}`,
        request,
        2_000,
      ),
    ).toThrow('Unregistered Somtoday callback URI')
  })

  it('rejects expired login attempts and mismatched state', async () => {
    const request = await createOAuthRequest('tenant-uuid', undefined, 1_000)
    const callback =
      `somtoday://nl.topicus.somtoday.leerling/oauth/callback`
      + `?code=authorization-code&state=${request.state}`
    expect(() => validateCallback(callback, request, 301_001)).toThrow('expired')
    expect(() =>
      validateCallback(callback.replace(request.state, 'wrong-state'), request, 2_000),
    ).toThrow('state validation')
  })

  it('validates only allowed HTTPS Somtoday API hosts', () => {
    expect(validateSomtodayApiBase('https://api.somtoday.nl'))
      .toBe('https://api.somtoday.nl')
    expect(() => validateSomtodayApiBase('http://api.somtoday.nl'))
      .toThrow('Invalid Somtoday API base URL')
    expect(() => validateSomtodayApiBase('https://example.com'))
      .toThrow('Invalid Somtoday API base URL')
  })

  it('refreshes and rotates a credential through mocked HTTP', async () => {
    const store = new InMemorySomtodayCredentialStore()
    await store.put({
      accountId: 'somtoday-account',
      accessToken: 'expired-access',
      refreshToken: 'old-refresh',
      expiresAt: new Date(Date.now() - 60_000).toISOString(),
      apiBaseUrl: 'https://api.somtoday.nl',
      tenantUuid: 'tenant-uuid',
    })
    let lastBody = ''
    const fetchImpl = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      lastBody = String(init?.body)
      return new Response(JSON.stringify({
        access_token: 'new-access',
        refresh_token: 'new-refresh',
        somtoday_api_url: 'https://api.somtoday.nl',
        expires_in: 3600,
      }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }) as typeof fetch
    const auth = new SomtodayAuth(store, fetchImpl)

    const credentials = await auth.refresh('somtoday-account')
    expect(credentials.accessToken).toBe('new-access')
    expect(credentials.refreshToken).toBe('new-refresh')
    expect(lastBody).toContain('grant_type=refresh_token')
    expect(lastBody).toContain('refresh_token=old-refresh')
  })

  it('clears credentials and reports expired on 401 refresh', async () => {
    const store = new InMemorySomtodayCredentialStore()
    await store.put({
      accountId: 'somtoday-account',
      accessToken: 'expired-access',
      refreshToken: 'expired-refresh',
      expiresAt: new Date(Date.now() - 60_000).toISOString(),
      apiBaseUrl: 'https://api.somtoday.nl',
    })
    const fetchImpl = (async () =>
      new Response('{}', { status: 401 })
    ) as typeof fetch
    const auth = new SomtodayAuth(store, fetchImpl)

    await expect(auth.refresh('somtoday-account')).rejects.toThrow('session expired')
    expect(await store.get('somtoday-account')).toBeUndefined()
  })
})
