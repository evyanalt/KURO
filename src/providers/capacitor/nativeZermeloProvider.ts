import type { ScheduleDay, ScheduleWarning, TimetableSnapshot } from '../../models/schedule'
import { zermeloBridge } from './ZermeloBridge'
import type { NativeResource } from './SomtodayBridge'
import type { ConnectionState, ProviderResult, ScheduleProvider } from '../types'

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

function withCacheMetadata(
  day: ScheduleDay,
  resource: NativeResource<TimetableSnapshot>,
): ScheduleDay {
  const freshness = resource.freshness === 'fresh'
    ? 'fresh'
    : resource.freshness === 'cached' ? 'stale' : 'unavailable'
  const warnings: ScheduleWarning[] = [...(day.warnings ?? [])]
  if (resource.error) {
    warnings.push({ code: 'STALE_DATA', section: 'timetable', message: resource.error })
  }
  return {
    ...day,
    freshness,
    syncStatus: freshness === 'fresh' ? 'synced' : 'pending',
    lastSuccessfulUpdate: resource.lastSuccessfulUpdate ?? resource.snapshot?.fetchedAt,
    warnings,
    providerId: 'zermelo',
  }
}

export const nativeZermeloProvider: ScheduleProvider = {
  id: 'zermelo',
  capabilities,
  auth: {
    async getState() {
      try {
        const status = await zermeloBridge.getStatus()
        return {
          status: status.connected ? 'connected' : 'disconnected',
          reauthRequired: false,
          accountId: status.accountId,
        }
      } catch {
        return { status: 'unavailable', reauthRequired: false }
      }
    },
    async startConnect() {
      return {
        type: 'blocked',
        message: 'Enter the Zermelo portal and linking code in the native connection form.',
      }
    },
    async refresh() {
      const state = await this.getState()
      return { status: state.status, reauthRequired: state.reauthRequired }
    },
  },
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
  async getScheduleRange(startDate, endDate): Promise<ProviderResult<ScheduleDay[]>> {
    try {
      const resource = await zermeloBridge.getTimetableRange({ startDate, endDate })
      if (!resource.snapshot) {
        return {
          ok: false,
          error: {
            code: 'UNAVAILABLE',
            message: resource.error ?? 'Zermelo timetable is unavailable.',
          },
        }
      }
      return {
        ok: true,
        data: resource.snapshot.days
          .filter((day) => day.date >= startDate && day.date <= endDate)
          .map((day) => withCacheMetadata(day, resource)),
      }
    } catch {
      return { ok: false, error: { code: 'UNAVAILABLE', message: 'Unable to read the native Zermelo timetable.' } }
    }
  },
  async getConnectionState(): Promise<ConnectionState> {
    try {
      return (await zermeloBridge.getStatus()).connected ? 'connected' : 'disconnected'
    } catch {
      return 'unavailable'
    }
  },
  async disconnect() {
    await zermeloBridge.disconnect()
  },
  async refresh(startDate, endDate) {
    await zermeloBridge.refresh({ startDate, endDate })
  },
}
