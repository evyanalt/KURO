export type LessonStatus = 'scheduled' | 'changed' | 'cancelled' | 'added' | 'moved'
export type ScheduleSource = 'somtoday' | 'zermelo' | 'mock'
export type TimetableFreshness = 'fresh' | 'stale' | 'unavailable'

export interface ProviderReference {
  providerId: ScheduleSource
  accountId: string
  providerAppointmentId?: string
  providerVersion?: string
  sourceChangedAt?: string
}

export interface ScheduleWarning {
  code: 'PARTIAL_DATA' | 'STALE_DATA' | 'RATE_LIMITED' | 'PROVIDER_CHANGED'
  section: 'timetable' | 'homework' | 'grades' | 'provider'
  message: string
  retryAt?: string
}

export interface Lesson {
  id: string
  period?: number | null
  subject?: string | null
  teacher?: string | null
  room?: string | null
  startTime: string
  endTime: string
  status: LessonStatus
  note?: string
  subjects?: string[]
  teachers?: string[]
  rooms?: string[]
  groups?: string[]
  source?: ScheduleSource
  providerId?: string
  providerReference?: ProviderReference
  startAt?: string
  endAt?: string
  timezone?: string
}

export interface ScheduleDay {
  date: string
  lessons: Lesson[]
  freshness?: TimetableFreshness
  syncStatus?: 'pending' | 'synced'
  lastSuccessfulUpdate?: string
  partial?: boolean
  warnings?: ScheduleWarning[]
  providerId?: ScheduleSource
}

export interface TimetableSnapshot {
  modelSchemaVersion: 1
  snapshotId: string
  providerId: ScheduleSource
  accountId: string
  startDate: string
  endDate: string
  fetchedAt: string
  expiresAt?: string
  revision: string
  timezone: string
  completeness: 'full' | 'partial'
  warnings: ScheduleWarning[]
  days: ScheduleDay[]
}
