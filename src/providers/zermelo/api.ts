import type { ScheduleDay } from '../../models/schedule'
import type { ProviderError, ProviderResult } from '../types'
import {
  normalizeZermeloPortal,
  parseZermeloUser,
  parseZermeloWeek,
  zermeloWeekKey,
} from './parser'
import type {
  ZermeloCredentials,
  ZermeloCredentialStore,
  ZermeloUserType,
} from './types'
import { ZERMELO_ACCOUNT_ID } from './types'

export interface ZermeloApiOptions {
  credentialStore: ZermeloCredentialStore
  fetchImpl?: typeof fetch
  timezone?: string
  maxRangeDays?: number
}

export interface ZermeloConnectResult extends ZermeloCredentials {}

function providerError(
  code: ProviderError['code'],
  message: string,
  status?: number,
): ProviderError {
  return { code, message, providerStatus: status }
}

export class ZermeloApiClient {
  private readonly credentialStore: ZermeloCredentialStore
  private readonly fetchImpl: typeof fetch
  private readonly timezone: string
  private readonly maxRangeDays: number

  constructor(options: ZermeloApiOptions) {
    this.credentialStore = options.credentialStore
    this.fetchImpl = options.fetchImpl ?? fetch
    this.timezone = options.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone
    this.maxRangeDays = options.maxRangeDays ?? 31
  }

  async connect(portalValue: string, linkingCode: string): Promise<ProviderResult<ZermeloConnectResult>> {
    const portal = normalizeZermeloPortal(portalValue)
    if (!portal) {
      return { ok: false, error: providerError('INVALID_RESPONSE', 'Enter a valid Zermelo portal name.') }
    }
    const code = linkingCode.replace(/\s/g, '')
    if (!code || code.length > 512) {
      return { ok: false, error: providerError('INVALID_RESPONSE', 'Enter a valid Zermelo linking code.') }
    }

    const tokenUrl = new URL(`https://${portal}.zportal.nl/api/v3/oauth/token`)
    tokenUrl.searchParams.set('grant_type', 'authorization_code')
    tokenUrl.searchParams.set('code', code)
    let response: Response
    try {
      response = await this.fetchImpl(tokenUrl.toString(), {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      })
    } catch {
      return { ok: false, error: providerError('NETWORK', 'Unable to reach the Zermelo portal.') }
    }
    if (!response.ok) return { ok: false, error: providerError('UNAUTHORIZED', 'The Zermelo linking code was rejected.', response.status) }

    const tokenResponse = await safeJson(response)
    if (!isRecord(tokenResponse) || typeof tokenResponse.access_token !== 'string'
      || tokenResponse.access_token.length === 0) {
      return { ok: false, error: providerError('INVALID_RESPONSE', 'Zermelo returned an invalid token response.') }
    }

    const credentials: ZermeloCredentials = {
      portal,
      accessToken: tokenResponse.access_token,
      accountId: ZERMELO_ACCOUNT_ID,
      userType: 'student',
    }
    const user = await this.fetchUser(credentials)
    if (!user.ok) return user
    credentials.userType = user.data.userType
    credentials.displayName = user.data.displayName
    await this.credentialStore.put(credentials)
    return { ok: true, data: credentials }
  }

  async fetchTimetable(
    startDate: string,
    endDate: string,
  ): Promise<ProviderResult<ScheduleDay[]>> {
    const range = enumerateDateRange(startDate, endDate, this.maxRangeDays)
    if (!range) return { ok: false, error: providerError('INVALID_RESPONSE', 'Invalid or oversized timetable date range.') }
    const credentials = await this.credentialStore.get()
    if (!credentials) return { ok: false, error: providerError('UNAUTHORIZED', 'Zermelo is not connected.') }

    const weeks = [...new Set(range.map(zermeloWeekKey))]
    if (weeks.some((week) => !week)) {
      return { ok: false, error: providerError('INVALID_RESPONSE', 'Invalid timetable week.') }
    }
    const days = new Map<string, ScheduleDay>()
    for (const date of range) {
      days.set(date, { date, lessons: [], providerId: 'zermelo' })
    }

    for (const week of weeks as string[]) {
      const url = new URL(`https://${credentials.portal}.zportal.nl/api/v3/liveschedule`)
      url.searchParams.set(credentials.userType, '~me')
      url.searchParams.set('week', week)
      let response: Response
      try {
        response = await this.fetchImpl(url.toString(), {
          headers: { Accept: 'application/json', Authorization: `Bearer ${credentials.accessToken}` },
        })
      } catch {
        return { ok: false, error: providerError('NETWORK', 'Unable to reach the Zermelo timetable service.') }
      }
      if (response.status === 401) {
        return { ok: false, error: providerError('UNAUTHORIZED', 'Zermelo access expired. Reconnect your account.', 401) }
      }
      if (response.status === 429) {
        return {
          ok: false,
          error: providerError('RATE_LIMITED', 'Zermelo rate limit reached.', 429),
        }
      }
      if (!response.ok) {
        return { ok: false, error: providerError('UNAVAILABLE', `Zermelo timetable request failed (HTTP ${response.status}).`, response.status) }
      }

      const parsed = parseZermeloWeek(await safeJson(response), startDate, endDate, credentials.accountId, this.timezone)
      if (!parsed) return { ok: false, error: providerError('INVALID_RESPONSE', 'Zermelo returned an unrecognized timetable response.') }
      for (const day of parsed) {
        const target = days.get(day.date)
        if (target) target.lessons.push(...day.lessons)
      }
    }

    return { ok: true, data: [...days.values()] }
  }

  async getUserType(): Promise<ProviderResult<ZermeloUserType>> {
    const credentials = await this.credentialStore.get()
    if (!credentials) return { ok: false, error: providerError('UNAUTHORIZED', 'Zermelo is not connected.') }
    const result = await this.fetchUser(credentials)
    return result.ok ? { ok: true, data: result.data.userType } : result
  }

  async disconnect(): Promise<void> {
    await this.credentialStore.clear()
  }

  private async fetchUser(
    credentials: ZermeloCredentials,
  ): Promise<ProviderResult<{ userType: ZermeloUserType; displayName?: string }>> {
    const url = new URL(`https://${credentials.portal}.zportal.nl/api/v3/users/~me`)
    url.searchParams.set('fields', 'code,isEmployee')
    let response: Response
    try {
      response = await this.fetchImpl(url.toString(), {
        headers: { Accept: 'application/json', Authorization: `Bearer ${credentials.accessToken}` },
      })
    } catch {
      return { ok: false, error: providerError('NETWORK', 'Unable to verify the Zermelo account.') }
    }
    if (!response.ok) {
      return { ok: false, error: providerError('UNAUTHORIZED', 'Zermelo could not verify the linked account.', response.status) }
    }
    const user = parseZermeloUser(await safeJson(response))
    return user
      ? { ok: true, data: user }
      : { ok: false, error: providerError('INVALID_RESPONSE', 'Zermelo returned an invalid user response.') }
  }
}

function enumerateDateRange(
  startDate: string,
  endDate: string,
  maxRangeDays: number,
): string[] | undefined {
  const start = parseDate(startDate)
  const end = parseDate(endDate)
  if (!start || !end || end < start) return undefined
  const length = Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1
  if (length > maxRangeDays) return undefined
  const range: string[] = []
  for (let offset = 0; offset < length; offset += 1) {
    const date = new Date(start)
    date.setUTCDate(start.getUTCDate() + offset)
    range.push(date.toISOString().slice(0, 10))
  }
  return range
}

function parseDate(value: string): Date | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
    ? date
    : undefined
}

async function safeJson(response: Response): Promise<unknown> {
  try {
    return await response.json() as unknown
  } catch {
    return undefined
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
