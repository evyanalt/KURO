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

  it('returns a homework continuation cursor instead of failing after the page limit', async () => {
    const store = new InMemorySomtodayCredentialStore()
    await store.put({
      accountId: 'somtoday-account',
      accessToken: 'access',
      expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
      apiBaseUrl: 'https://api.somtoday.nl',
    })
    const homeworkRequests: string[] = []
    const otherHomeworkRequestCounts = new Map<string, number>()
    const fetchImpl = (async (input: RequestInfo | URL) => {
      const url = new URL(String(input))
      if (url.pathname === '/rest/v1/leerlingen') {
        return jsonResponse({ items: [{ links: [{ id: 42 }] }] }, 200,
          { 'Content-Range': 'items 0-0/1' })
      }
      if (url.pathname.endsWith('afspraaktoekenningen')) {
        const range = url.searchParams.get('items') ?? ''
        homeworkRequests.push(range)
        const start = Number(range.split('-')[0])
        return jsonResponse({
          items: [{
            links: [{ id: start + 10 }],
            onderwerp: `Assignment ${start}`,
            inleverDatumTijd: '2026-12-22T00:00:00',
          }],
        }, 200, { 'Content-Range': `items ${start}-${start}/3` })
      }
      if (url.pathname.endsWith('dagtoekenningen') || url.pathname.endsWith('weektoekenningen')) {
        otherHomeworkRequestCounts.set(
          url.pathname,
          (otherHomeworkRequestCounts.get(url.pathname) ?? 0) + 1,
        )
        return jsonResponse({ items: [] }, 200, { 'Content-Range': 'items 0-0/0' })
      }
      return jsonResponse({}, 404)
    }) as typeof fetch
    const auth = new SomtodayAuth(store, fetchImpl)
    const api = new SomtodayApiClient({
      credentialStore: store,
      auth,
      accountId: 'somtoday-account',
      fetchImpl,
      pageSize: 1,
      maxPages: 2,
    })

    const firstPage = await api.fetchHomework('2026-12-21', '2026-12-25')
    expect(firstPage.ok).toBe(true)
    if (!firstPage.ok) return
    expect(firstPage.data.snapshot.assignments).toHaveLength(2)
    expect(firstPage.data.snapshot.nextPage).toEqual({ appointmentOffset: 2 })

    const secondPage = await api.fetchHomework(
      '2026-12-21',
      '2026-12-25',
      firstPage.data.snapshot.nextPage,
    )
    expect(secondPage.ok).toBe(true)
    if (!secondPage.ok) return
    expect(secondPage.data.snapshot.assignments).toHaveLength(1)
    expect(secondPage.data.snapshot.nextPage).toBeUndefined()
    expect(homeworkRequests).toEqual(['0-0', '1-1', '2-2'])
    expect([...otherHomeworkRequestCounts.values()]).toEqual([1, 1])
  })

  it('loads all grade pages using the documented Range header and returns normalized grades', async () => {
    const store = new InMemorySomtodayCredentialStore()
    await store.put({
      accountId: 'somtoday-account',
      accessToken: 'access',
      expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
      apiBaseUrl: 'https://api.somtoday.nl',
    })
    const gradeRequests: string[] = []
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input))
      if (url.pathname === '/rest/v1/leerlingen') {
        return jsonResponse({ items: [{ links: [{ id: 42 }] }] }, 200,
          { 'Content-Range': 'items 0-0/1' })
      }
      if (url.pathname.endsWith('/resultaten/huidigVoorLeerling/42')) {
        gradeRequests.push(String(new Headers(init?.headers).get('Range')))
        expect(url.searchParams.get('items')).toBeNull()
        const secondPage = gradeRequests.length === 2
        return jsonResponse({
          items: secondPage
            ? [{
              links: [{ id: 102 }],
              resultaat: '8.2',
              datumInvoer: '2026-12-22T13:00:00+01:00',
              type: 'Toetskolom',
              vak: { naam: 'Nederlands' },
            }]
            : [
              {
                links: [{ id: 101 }],
                resultaat: '7.4',
                geldendResultaat: '7.8',
                datumInvoer: '2026-12-21T13:00:00+01:00',
                type: 'Toetskolom',
                vak: { naam: 'Nederlands' },
              },
              {
                links: [{ id: 100 }],
                resultaat: '8.0',
                datumInvoer: '2026-12-21T13:00:00+01:00',
                type: 'ToetssoortGemiddeldeKolom',
                vak: { naam: 'Nederlands' },
              },
            ],
        }, 200, {
          'Content-Range': secondPage ? 'items 2-2/3' : 'items 0-1/3',
        })
      }
      return jsonResponse({}, 404)
    }) as typeof fetch
    const auth = new SomtodayAuth(store, fetchImpl)
    const api = new SomtodayApiClient({
      credentialStore: store,
      auth,
      accountId: 'somtoday-account',
      fetchImpl,
      pageSize: 2,
    })

    const result = await api.fetchGrades()

    expect(gradeRequests).toEqual(['items=0-1', 'items=2-3'])
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.grades).toHaveLength(2)
    expect(result.data.grades.find((grade) => grade.providerId === '101')).toMatchObject({
      id: 'somtoday:somtoday-account:42:101',
      score: 7.8,
      maxScore: 10,
      source: 'somtoday',
    })
  })

  it('reports the failing grade endpoint on 404 without exposing the student ID', async () => {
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
      return jsonResponse({}, 404)
    }) as typeof fetch
    const auth = new SomtodayAuth(store, fetchImpl)
    const api = new SomtodayApiClient({
      credentialStore: store,
      auth,
      accountId: 'somtoday-account',
      fetchImpl,
    })

    const result = await api.fetchGrades()

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: 'NOT_FOUND',
        message: expect.stringContaining('/rest/v1/resultaten/huidigVoorLeerling/{studentId}'),
      },
    })
    if (!result.ok) expect(result.error.message).not.toContain('42')
  })

  it('retries grades with homework-style query pagination when Range pagination returns 404', async () => {
    const store = new InMemorySomtodayCredentialStore()
    await store.put({
      accountId: 'somtoday-account',
      accessToken: 'access',
      expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
      apiBaseUrl: 'https://api.somtoday.nl',
    })
    const gradeRequests: Array<{ range: string | null; items: string | null }> = []
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input))
      if (url.pathname === '/rest/v1/leerlingen') {
        return jsonResponse({ items: [{ links: [{ id: 42 }] }] }, 200,
          { 'Content-Range': 'items 0-0/1' })
      }
      if (url.pathname.endsWith('/resultaten/huidigVoorLeerling/42')) {
        const range = new Headers(init?.headers).get('Range')
        gradeRequests.push({ range, items: url.searchParams.get('items') })
        if (range) return jsonResponse({}, 404)
        return jsonResponse({
          items: [{
            links: [{ id: 101 }],
            resultaat: '7.8',
            datumInvoer: '2026-12-21T13:00:00+01:00',
            type: 'Toetskolom',
            vak: { naam: 'Nederlands' },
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
    })

    const result = await api.fetchGrades()

    expect(gradeRequests).toEqual([
      { range: 'items=0-99', items: null },
      { range: null, items: '0-99' },
    ])
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.data.grades).toHaveLength(1)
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
