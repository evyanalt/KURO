import { describe, expect, it } from 'vitest'
import type { ZermeloCredentials, ZermeloCredentialStore } from './types'
import { ZermeloApiClient } from './api'

class MemoryCredentials implements ZermeloCredentialStore {
  value?: ZermeloCredentials

  async get(portal?: string) {
    return this.value && (!portal || portal === this.value.portal) ? this.value : undefined
  }

  async put(credentials: ZermeloCredentials) {
    this.value = credentials
  }

  async clear(portal?: string) {
    if (!portal || portal === this.value?.portal) this.value = undefined
  }
}

describe('Zermelo API client', () => {
  it('exchanges a linking code server-side and verifies the user before saving credentials', async () => {
    const calls: Array<{ url: string; method: string; authorization?: string }> = []
    const store = new MemoryCredentials()
    const api = new ZermeloApiClient({
      credentialStore: store,
      fetchImpl: async (input, init) => {
        const url = String(input)
        const authorization = new Headers(init?.headers).get('Authorization') ?? undefined
        calls.push({ url, method: init?.method ?? 'GET', authorization })
        if (url.includes('/oauth/token')) {
          return new Response(JSON.stringify({ access_token: 'fixture-access-token' }), { status: 200 })
        }
        return new Response(JSON.stringify({
          response: { status: 200, data: [{ code: 'leerling-1', isEmployee: false }] },
        }), { status: 200 })
      },
    })

    const result = await api.connect('noord-college', 'ABCD-1234')

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data).toMatchObject({
      portal: 'noord-college',
      accountId: 'zermelo-account',
      userType: 'student',
      displayName: 'leerling-1',
    })
    expect(calls[0].method).toBe('POST')
    expect(new URL(calls[0].url).searchParams.get('code')).toBe('ABCD-1234')
    expect(calls[1].authorization).toBe('Bearer fixture-access-token')
    expect((await store.get())?.accessToken).toBe('fixture-access-token')
  })

  it('fetches each requested week with a bearer token and returns normalized empty days', async () => {
    const start = Date.UTC(2027, 0, 4) / 1000
    const store = new MemoryCredentials()
    await store.put({
      portal: 'noord-college',
      accessToken: 'secret-token',
      accountId: 'zermelo-account',
      userType: 'student',
    })
    const requests: Array<{ url: URL; authorization?: string }> = []
    const api = new ZermeloApiClient({
      credentialStore: store,
      timezone: 'Europe/Amsterdam',
      fetchImpl: async (input, init) => {
        requests.push({
          url: new URL(String(input)),
          authorization: new Headers(init?.headers).get('Authorization') ?? undefined,
        })
        return new Response(JSON.stringify({
          response: {
            status: 200,
            data: [{
              appointments: [{
                id: 77,
                version: 2,
                start,
                end: start + 3600,
                subjects: [{ name: 'Wiskunde' }],
                cancelled: false,
              }],
            }],
          },
        }), { status: 200 })
      },
    })

    const result = await api.fetchTimetable('2027-01-04', '2027-01-10')

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data).toHaveLength(7)
    expect(result.data[0].lessons[0].subject).toBe('Wiskunde')
    expect(result.data.slice(1).every((day) => day.lessons.length === 0)).toBe(true)
    expect(requests).toHaveLength(1)
    expect(requests[0].url.searchParams.get('student')).toBe('~me')
    expect(requests[0].url.searchParams.get('week')).toBe('202701')
    expect(requests[0].authorization).toBe('Bearer secret-token')
    expect(JSON.stringify(result)).not.toContain('secret-token')
  })

  it('rejects invalid date ranges and maps revoked tokens to re-link errors', async () => {
    const store = new MemoryCredentials()
    await store.put({
      portal: 'noord-college',
      accessToken: 'secret-token',
      accountId: 'zermelo-account',
      userType: 'teacher',
    })
    const api = new ZermeloApiClient({
      credentialStore: store,
      fetchImpl: async () => new Response('', { status: 401 }),
    })

    const invalid = await api.fetchTimetable('2027-02-02', '2027-01-01')
    const unauthorized = await api.fetchTimetable('2027-01-04', '2027-01-04')

    expect(invalid.ok).toBe(false)
    expect(unauthorized.ok).toBe(false)
    if (!invalid.ok) expect(invalid.error.code).toBe('INVALID_RESPONSE')
    if (!unauthorized.ok) expect(unauthorized.error.code).toBe('UNAUTHORIZED')
  })
})
