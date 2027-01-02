import type { HomeworkSnapshot } from '../../models/homework'
import type { GradeSnapshot } from '../../models/schoolwork'
import type { ScheduleDay, ScheduleWarning, TimetableSnapshot } from '../../models/schedule'
import { somtodayBridge, toTimetableFreshness } from './SomtodayBridge'
import type { NativeResource } from './SomtodayBridge'
import type {
  ConnectionState,
  ProviderError,
  ProviderResult,
  ScheduleProvider,
} from '../types'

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

function providerError(message: string, code: ProviderError['code'] = 'UNAVAILABLE'): ProviderError {
  return { code, message }
}

function fromNativeError(resource: NativeResource<unknown>): ProviderError | undefined {
  if (!resource.error) return undefined
  return providerError(resource.error)
}

function withCacheMetadata(day: ScheduleDay, resource: NativeResource<TimetableSnapshot>): ScheduleDay {
  const freshness = toTimetableFreshness(resource.freshness)
  const warnings: ScheduleWarning[] = [...(day.warnings ?? [])]
  if (resource.error) {
    warnings.push({
      code: 'STALE_DATA',
      section: 'timetable',
      message: resource.error,
    })
  }
  return {
    ...day,
    freshness,
    syncStatus: freshness === 'fresh' ? 'synced' : 'pending',
    lastSuccessfulUpdate: resource.lastSuccessfulUpdate ?? resource.snapshot?.fetchedAt,
    warnings,
    providerId: 'somtoday',
  }
}

export const nativeSomtodayProvider: ScheduleProvider = {
  id: 'somtoday',
  capabilities,
  auth: {
    async getState() {
      try {
        const status = await somtodayBridge.getStatus()
        return {
          status: status.connected ? 'connected' : 'disconnected',
          reauthRequired: false,
        }
      } catch {
        return { status: 'unavailable', reauthRequired: false }
      }
    },
    async startConnect() {
      return {
        type: 'blocked',
        message: 'Enter the Somtoday school UUID in the native connection screen.',
      }
    },
    async refresh() {
      const state = await this.getState()
      return {
        status: state.status,
        reauthRequired: state.reauthRequired,
      }
    },
  },
  async getSchedule(date): Promise<ProviderResult<ScheduleDay>> {
    const result = await this.getScheduleRange?.(date, date)
    if (!result?.ok) {
      return {
        ok: false,
        error: result?.error ?? providerError('Somtoday timetable is unavailable.'),
      }
    }
    const day = result.data[0]
    return day
      ? { ok: true, data: day }
      : { ok: false, error: providerError('Somtoday returned no day for the requested date.', 'INVALID_RESPONSE') }
  },
  async getScheduleRange(startDate, endDate): Promise<ProviderResult<ScheduleDay[]>> {
    try {
      const resource = await somtodayBridge.getTimetableRange({ startDate, endDate })
      if (!resource.snapshot) {
        return { ok: false, error: fromNativeError(resource) ?? providerError('Somtoday timetable is unavailable.') }
      }
      const days = resource.snapshot.days
        .filter((day) => day.date >= startDate && day.date <= endDate)
        .map((day) => withCacheMetadata(day, resource))
      if (days.length === 0) {
        return { ok: false, error: providerError('Somtoday returned no timetable days.', 'INVALID_RESPONSE') }
      }
      return { ok: true, data: days }
    } catch {
      return { ok: false, error: providerError('Unable to read the native Somtoday timetable.') }
    }
  },
  async getHomeworkRange(startDate, endDate): Promise<ProviderResult<HomeworkSnapshot>> {
    try {
      const resource = await somtodayBridge.getHomeworkRange({ startDate, endDate })
      if (!resource.snapshot) {
        return { ok: false, error: fromNativeError(resource) ?? providerError('Somtoday homework is unavailable.') }
      }
      const warnings = resource.error
        ? [...resource.snapshot.warnings, {
          code: 'STALE_DATA' as const,
          section: 'homework' as const,
          message: resource.error,
        }]
        : resource.snapshot.warnings
      return { ok: true, data: { ...resource.snapshot, warnings } }
    } catch {
      return { ok: false, error: providerError('Unable to read native Somtoday homework.') }
    }
  },
  async getGrades(): Promise<ProviderResult<GradeSnapshot>> {
    try {
      const resource = await somtodayBridge.getGrades()
      if (!resource.snapshot) {
        return { ok: false, error: fromNativeError(resource) ?? providerError('Somtoday grades are unavailable.') }
      }
      return { ok: true, data: resource.snapshot }
    } catch {
      return { ok: false, error: providerError('Unable to read native Somtoday grades.') }
    }
  },
  async getConnectionState(): Promise<ConnectionState> {
    try {
      return (await somtodayBridge.getStatus()).connected ? 'connected' : 'disconnected'
    } catch {
      return 'unavailable'
    }
  },
  async disconnect() {
    await somtodayBridge.disconnect()
  },
  async refresh(startDate: string, endDate: string) {
    await somtodayBridge.refresh({ startDate, endDate })
  },
}

export async function getNativeHomeworkResource(
  startDate: string,
  endDate: string,
): Promise<NativeResource<HomeworkSnapshot>> {
  return somtodayBridge.getHomeworkRange({ startDate, endDate })
}

export async function connectNativeSomtoday(tenantUuid: string, schoolName: string) {
  return somtodayBridge.startConnect({ tenantUuid, schoolName })
}

