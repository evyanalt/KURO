import { describe, expect, it } from 'vitest'
import { createSomtodayProvider } from './index'
import { InMemorySomtodayCredentialStore } from './memoryCredentialStore'

describe('Somtoday provider', () => {
  it('is disconnected until a verified platform credential store is supplied', async () => {
    const provider = createSomtodayProvider()
    expect(await provider.getConnectionState!()).toBe('disconnected')
    expect(await provider.getSchedule!('2026-12-21')).toMatchObject({ ok: false })
  })

  it('connect is blocked with a clear security limitation', async () => {
    const provider = createSomtodayProvider()
    await expect(provider.connect!()).rejects.toThrow('secure credential')
  })

  it('can fetch normalized timetable data when credentials are supplied by a secure platform', async () => {
    const store = new InMemorySomtodayCredentialStore()
    await store.put({
      accountId: 'somtoday-account',
      accessToken: 'access',
      expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
      apiBaseUrl: 'https://api.somtoday.nl',
      tenantUuid: 'tenant',
    })
    const fetchImpl = (async (input: RequestInfo | URL) => {
      const url = new URL(String(input))
      if (url.pathname === '/rest/v1/leerlingen') {
        return new Response(JSON.stringify({ items: [{ links: [{ id: 42 }] }] }), {
          status: 200,
          headers: { 'Content-Range': 'items 0-0/1' },
        })
      }
      if (url.pathname === '/rest/v1/afspraken') {
        return new Response(JSON.stringify({
          items: [{
            links: [{ id: 123 }],
            additionalObjects: { vak: { naam: 'Dutch' } },
            beginDatumTijd: '2026-12-21T09:20:00+01:00',
            eindDatumTijd: '2026-12-21T10:10:00+01:00',
            locatie: 'A1.08',
            afspraakStatus: 'ACTIEF',
          }],
        }), {
          status: 200,
          headers: { 'Content-Range': 'items 0-0/1' },
        })
      }
      return new Response('{}', { status: 404 })
    }) as typeof fetch
    const provider = createSomtodayProvider(store, fetchImpl)

    expect(await provider.getConnectionState!()).toBe('connected')
    const result = await provider.getScheduleRange!('2026-12-21', '2026-12-21')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data[0].lessons[0].subject).toBe('Dutch')
  })
})
