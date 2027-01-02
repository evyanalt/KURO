import type { HomeworkSnapshot } from '../../models/homework'
import type { GradeSnapshot } from '../../models/schoolwork'
import type { ScheduleDay, TimetableSnapshot } from '../../models/schedule'
import { TimetableCache } from '../cache'
import type {
  ConnectionState,
  ProviderError,
  ProviderErrorCode,
  ProviderResult,
  ScheduleProvider,
} from '../types'

export interface SomtodayWebStatus {
  connected: boolean
  canConnect: boolean
  schoolName?: string
  providerId: 'somtoday'
}

export async function getSomtodayHomeworkPage(
  startDate: string,
  endDate: string,
  cursor: NonNullable<HomeworkSnapshot['nextPage']>,
): Promise<ProviderResult<HomeworkSnapshot>> {
  const params = new URLSearchParams({ startDate, endDate })
  for (const [key, value] of Object.entries(cursor)) {
    if (value !== undefined) params.set(key, String(value))
  }
  return requestProviderResult<HomeworkSnapshot>(`/api/somtoday/homework?${params}`)
}

const capabilities: ScheduleProvider['capabilities'] = {
  homework: true,
  lessonDetails: true,
  liveSchedule: true,
  timetableRange: true,
  cancellation: true,
  replacement: true,
  versions: true,
  grades: true,
}

export async function getSomtodayWebStatus(): Promise<SomtodayWebStatus> {
  const response = await fetch('/api/somtoday/status', {
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) throw new Error('KURO could not check the Somtoday connection.')
  const value: unknown = await readResponseJson(response)
  if (!isRecord(value) || typeof value.connected !== 'boolean'
    || typeof value.canConnect !== 'boolean') {
    throw new Error('KURO received an invalid Somtoday connection status.')
  }
  return {
    connected: value.connected,
    canConnect: value.canConnect,
    schoolName: typeof value.schoolName === 'string' ? value.schoolName : undefined,
    providerId: 'somtoday',
  }
}

export async function startSomtodayWebConnect(
  tenantUuid: string,
  schoolName: string,
): Promise<{ authorizationUrl: string }> {
  const response = await fetch('/api/somtoday/start', {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ tenantUuid, schoolName }),
  })
  const value: unknown = await readResponseJson(response)
  if (!response.ok) {
    throw new Error(messageFromError(value) ?? 'Somtoday sign-in could not be started.')
  }
  if (!isRecord(value) || typeof value.authorizationUrl !== 'string') {
    throw new Error('KURO received an invalid Somtoday sign-in response.')
  }
  const authorizationUrl = new URL(value.authorizationUrl)
  if (authorizationUrl.origin !== 'https://inloggen.somtoday.nl') {
    throw new Error('Somtoday returned an unexpected sign-in destination.')
  }
  return { authorizationUrl: authorizationUrl.toString() }
}

async function requestProviderResult<T>(
  path: string,
  init?: RequestInit,
): Promise<ProviderResult<T>> {
  let response: Response
  try {
    response = await fetch(path, {
      ...init,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...init?.headers,
      },
    })
  } catch {
    return {
      ok: false,
      error: { code: 'NETWORK', message: 'The KURO Somtoday service could not be reached.' },
    }
  }

  const value = await readResponseJson(response)
  if (isProviderResult<T>(value)) return value
  return {
    ok: false,
    error: {
      code: response.status === 401 ? 'UNAUTHORIZED' : 'UNAVAILABLE',
      message: messageFromError(value) ?? 'Somtoday data could not be loaded.',
      providerStatus: response.status,
    },
  }
}

export const webSomtodayProvider: ScheduleProvider = {
  id: 'somtoday',
  capabilities,
  async getSchedule(date): Promise<ProviderResult<ScheduleDay>> {
    const result = await this.getScheduleRange?.(date, date)
    if (!result?.ok) {
      return {
        ok: false,
        error: result?.error ?? { code: 'UNAVAILABLE', message: 'Somtoday timetable is unavailable.' },
      }
    }
    const day = result.data.find((item) => item.date === date)
    return day
      ? { ok: true, data: day }
      : { ok: false, error: { code: 'INVALID_RESPONSE', message: 'Somtoday returned no day for this date.' } }
  },
  getScheduleRange(startDate, endDate) {
    const params = new URLSearchParams({ startDate, endDate })
    return requestProviderResult<ScheduleDay[]>(`/api/somtoday/timetable?${params}`)
  },
  getHomeworkRange(startDate, endDate) {
    const params = new URLSearchParams({ startDate, endDate })
    return requestProviderResult<HomeworkSnapshot>(`/api/somtoday/homework?${params}`)
  },
  getGrades() {
    return requestProviderResult<GradeSnapshot>('/api/somtoday/grades')
  },
  async getConnectionState(): Promise<ConnectionState> {
    try {
      return (await getSomtodayWebStatus()).connected ? 'connected' : 'disconnected'
    } catch {
      return 'unavailable'
    }
  },
  async disconnect() {
    const response = await fetch('/api/somtoday/disconnect', {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    })
    if (!response.ok) throw new Error('Somtoday could not be securely disconnected.')
    new TimetableCache().clearAccount('somtoday', 'somtoday-account')
  },
  async refresh(startDate, endDate) {
    const response = await fetch('/api/somtoday/refresh', {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ startDate, endDate }),
    })
    const value: unknown = await readResponseJson(response)
    if (!response.ok) throw new Error(messageFromError(value) ?? 'Somtoday refresh failed.')
    if (!isRecord(value)
      || !isProviderResult<ScheduleDay[]>(value.timetable)
      || !isProviderResult<HomeworkSnapshot>(value.homework)) {
      throw new Error('KURO received an invalid Somtoday refresh response.')
    }
    const errors: string[] = []
    const cache = new TimetableCache()
    if (value.timetable.ok) {
      const fetchedAt = new Date().toISOString()
      const days = value.timetable.data.map((day) => ({
        ...day,
        freshness: 'fresh' as const,
        lastSuccessfulUpdate: fetchedAt,
        providerId: 'somtoday' as const,
      }))
      const snapshot: TimetableSnapshot = {
        modelSchemaVersion: 1,
        snapshotId: `somtoday-somtoday-account-${startDate}-${endDate}-${fetchedAt}`,
        providerId: 'somtoday',
        accountId: 'somtoday-account',
        startDate,
        endDate,
        fetchedAt,
        revision: `${startDate}-${endDate}-${JSON.stringify(days)}`,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        completeness: days.some((day) => day.partial) ? 'partial' : 'full',
        warnings: days.flatMap((day) => day.warnings ?? []),
        days,
      }
      cache.writeDay(snapshot)
    } else {
      errors.push(value.timetable.error.message)
    }

    if (value.homework.ok) {
      cache.writeHomework(value.homework.data)
    } else {
      errors.push(value.homework.error.message)
    }
    if (errors.length > 0) throw new Error(errors.join(' '))
  },
}

function isProviderResult<T>(value: unknown): value is ProviderResult<T> {
  if (!isRecord(value)) return false
  if (value.ok === true && 'data' in value) return true
  if (value.ok !== false || !isRecord(value.error)) return false
  return isProviderError(value.error)
}

function isProviderError(
  value: Record<string, unknown>,
): value is Record<string, unknown> & ProviderError {
  const codes: ProviderErrorCode[] = [
    'NETWORK',
    'UNAUTHORIZED',
    'FORBIDDEN',
    'NOT_FOUND',
    'RATE_LIMITED',
    'INVALID_RESPONSE',
    'PARTIAL_DATA',
    'PAGINATION_LIMIT',
    'UNAVAILABLE',
  ]
  return typeof value.code === 'string'
    && codes.some((code) => code === value.code)
    && typeof value.message === 'string'
}

function messageFromError(value: unknown): string | undefined {
  if (!isRecord(value)) return undefined
  if (typeof value.error === 'string') return value.error
  if (isRecord(value.error) && typeof value.error.message === 'string') {
    return value.error.message
  }
  return undefined
}

async function readResponseJson(response: Response): Promise<unknown> {
  try {
    return await response.json() as unknown
  } catch {
    return undefined
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
