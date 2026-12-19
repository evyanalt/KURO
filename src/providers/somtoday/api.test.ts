import { describe, expect, it } from 'vitest'
import { SomtodayAuth } from './auth'
import { SomtodayApiClient } from './api'
import { InMemorySomtodayCredentialStore } from './memoryCredentialStore'

function jsonResponse(body: unknown, status = 200, headers: HeadersInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  })
}

describe('Somtoday API client', () => {
  it('fetches paginated timetable appointments and creates empty days', async () => {
    const store = new InMemorySomtodayCredentialStore()
    await store.put({
      accountId: 'somtoday-account',
      accessToken: 'access',
      expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
      apiBaseUrl: 'https://api.somtoday.nl',
    })
    const fetchImpl = (async (input: RequestInfo | URL) => {
      const url = new URL(String(input))
      if (url.pathname === '/rest/v1/leerlingen') {
        return jsonResponse({
          items: [{ links: [{ id: 42 }] }],
        }, 200, { 'Content-Range': 'items 0-0/1' })
      }
      if (url.pathname === '/rest/v1/afspraken') {
        expect(url.searchParams.get('begindatum')).toBe('2026-12-21')
        expect(url.searchParams.getAll('additional')).toContain('vak')
        return jsonResponse({
          items: [{
            links: [{ id: 123 }],
            additionalObjects: { vak: { naam: 'Mathematics' } },
            locatie: 'C3.21',
            beginDatumTijd: '2026-12-21T10:30:00+01:00',
            eindDatumTijd: '2026-12-21T11:20:00+01:00',
            afspraakStatus: 'ACTIEF',
          }],
        }, 200, { 'Content-Range': 'items 0-0/1' })
      }
      return jsonResponse({}, 404)
    }) as typeof fetch
    const auth = new SomtodayAuth(store, fetchImpl)
    const api = new SomtodayApiClient({
      credentialStore: store,
      auth,
      accountId: 'somtoday-account',
      fetchImpl,
      timezone: 'Europe/Amsterdam',
    })

    const result = await api.fetchTimetable('2026-12-21', '2026-12-22')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data).toHaveLength(2)
    expect(result.data[0].lessons).toHaveLength(1)
    expect(result.data[1].lessons).toEqual([])
  })

  it('keeps homework independent and marks one failed endpoint partial', async () => {
    const store = new InMemorySomtodayCredentialStore()
    await store.put({
      accountId: 'somtoday-account',
      accessToken: 'access',
      expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
      apiBaseUrl: 'https://api.somtoday.nl',
    })
    const fetchImpl = (async (input: RequestInfo | URL) => {
      const url = new URL(String(input))
      if (url.pathname === '/rest/v1/leerlingen') {
        return jsonResponse({ items: [{ links: [{ id: 42 }] }] }, 200,
          { 'Content-Range': 'items 0-0/1' })
      }
      if (url.pathname.includes('dagtoekenningen')) {
        return jsonResponse({}, 500)
      }
      if (url.pathname.includes('afspraaktoekenningen')
        || url.pathname.includes('weektoekenningen')) {
        return jsonResponse({ items: [] }, 200,
          { 'Content-Range': 'items 0-0/0' })
      }
      return jsonResponse({}, 404)
    }) as typeof fetch
    const auth = new SomtodayAuth(store, fetchImpl)
    const api = new SomtodayApiClient({
      credentialStore: store,
      auth,
      accountId: 'somtoday-account',
      fetchImpl,
    })

    const result = await api.fetchHomework('2026-12-21', '2026-12-25')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.snapshot.completeness).toBe('partial')
    expect(result.data.warnings).toHaveLength(1)
  })

  it('returns unauthorized instead of fabricating timetable data', async () => {
    const store = new InMemorySomtodayCredentialStore()
    const auth = new SomtodayAuth(store)
    const api = new SomtodayApiClient({
      credentialStore: store,
      auth,
      accountId: 'somtoday-account',
    })
    const result = await api.fetchTimetable('2026-12-21', '2026-12-22')
    expect(result.ok).toBe(false)
  })
})
