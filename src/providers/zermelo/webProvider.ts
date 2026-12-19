import type { ScheduleDay } from '../../models/schedule'
import { TimetableCache } from '../cache'
import type { ConnectionState, ProviderResult, ScheduleProvider } from '../types'
import { ZERMELO_ACCOUNT_ID } from './types'

export interface ZermeloWebStatus {
  connected: boolean
  canConnect: boolean
  portal?: string
  displayName?: string
  userType?: 'student' | 'teacher'
  accountId?: string
  capabilities: { homework: false }
}

const capabilities: ScheduleProvider['capabilities'] = {
  homework: false,
  lessonDetails: true,
  liveSchedule: true,
  timetableRange: true,
  cancellation: true,
  replacement: false,
  versions: true,
  grades: false,
}

export async function getZermeloWebStatus(): Promise<ZermeloWebStatus> {
  const response = await fetch('/api/zermelo/status', {
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  })
  const value: unknown = await readJson(response)
  if (!response.ok || !isRecord(value) || typeof value.connected !== 'boolean'
    || typeof value.canConnect !== 'boolean') {
    throw new Error(messageFromError(value) ?? 'KURO could not check the Zermelo connection.')
  }
  return {
    connected: value.connected,
    canConnect: value.canConnect,
    portal: typeof value.portal === 'string' ? value.portal : undefined,
    displayName: typeof value.displayName === 'string' ? value.displayName : undefined,
    userType: value.userType === 'student' || value.userType === 'teacher' ? value.userType : undefined,
    accountId: typeof value.accountId === 'string' ? value.accountId : undefined,
    capabilities: { homework: false },
  }
}

export async function connectZermeloWeb(
  portal: string,
  linkingCode: string,
): Promise<void> {
  const response = await fetch('/api/zermelo/connect', {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ portal, linkingCode }),
  })
  const value = await readJson(response)
  if (!response.ok || !isRecord(value) || value.connected !== true) {
    throw new Error(messageFromError(value) ?? 'Zermelo could not be connected.')
  }
  new TimetableCache().clearAccount('zermelo', ZERMELO_ACCOUNT_ID)
}

async function requestTimetable(
  startDate: string,
  endDate: string,
): Promise<ProviderResult<ScheduleDay[]>> {
  const params = new URLSearchParams({
    startDate,
    endDate,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Amsterdam',
  })
  let response: Response
  try {
    response = await fetch(`/api/zermelo/timetable?${params}`, {
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    })
  } catch {
    return { ok: false, error: { code: 'NETWORK', message: 'The KURO Zermelo service could not be reached.' } }
  }
  const value = await readJson(response)
  if (isProviderResult<ScheduleDay[]>(value)) return value
  return {
    ok: false,
    error: {
      code: response.status === 401 ? 'UNAUTHORIZED'
        : response.status === 429 ? 'RATE_LIMITED' : 'UNAVAILABLE',
      message: messageFromError(value) ?? 'Zermelo timetable could not be loaded.',
      providerStatus: response.status,
    },
  }
}

export const webZermeloProvider: ScheduleProvider = {
  id: 'zermelo',
  capabilities,
  async getSchedule(date): Promise<ProviderResult<ScheduleDay>> {
    const result = await this.getScheduleRange?.(date, date)
    if (!result?.ok) {
      return {
        ok: false,
        error: result?.error ?? { code: 'UNAVAILABLE', message: 'Zermelo timetable is unavailable.' },
      }
    }
    const day = result.data.find((item) => item.date === date)
    return day
      ? { ok: true, data: day }
      : { ok: false, error: { code: 'INVALID_RESPONSE', message: 'Zermelo returned no day for this date.' } }
  },
  getScheduleRange: requestTimetable,
  async getConnectionState(): Promise<ConnectionState> {
    try {
      return (await getZermeloWebStatus()).connected ? 'connected' : 'disconnected'
    } catch {
      return 'unavailable'
    }
  },
  async disconnect() {
    const response = await fetch('/api/zermelo/disconnect', {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    })
    if (!response.ok) throw new Error('Zermelo could not be securely disconnected.')
    new TimetableCache().clearAccount('zermelo', ZERMELO_ACCOUNT_ID)
  },
}

function isProviderResult<T>(value: unknown): value is ProviderResult<T> {
  if (!isRecord(value)) return false
  if (value.ok === true && 'data' in value) return true
  return value.ok === false && isRecord(value.error)
    && typeof value.error.code === 'string'
    && typeof value.error.message === 'string'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function messageFromError(value: unknown): string | undefined {
  if (!isRecord(value)) return undefined
  if (typeof value.error === 'string') return value.error
  if (isRecord(value.error) && typeof value.error.message === 'string') return value.error.message
  return undefined
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json() as unknown
  } catch {
    return undefined
  }
}
