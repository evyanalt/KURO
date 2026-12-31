import type { HomeworkSnapshot } from '../models/homework'
import type { GradeSnapshot } from '../models/schoolwork'
import type {
  ScheduleDay,
  ScheduleSource,
  TimetableSnapshot,
} from '../models/schedule'

export type ScheduleProviderId = ScheduleSource

export type ConnectionState = 'connected' | 'disconnected' | 'expired' | 'unavailable'

export interface ProviderCapabilities {
  homework: boolean
  lessonDetails: boolean
  liveSchedule: boolean
  timetableRange: boolean
  cancellation: boolean
  replacement: boolean
  versions: boolean
  grades: boolean
}

export interface ScheduleProvider {
  readonly id: ScheduleProviderId
  readonly capabilities: ProviderCapabilities
  auth?: {
    getState(accountId?: string): Promise<ProviderAuthState>
    startConnect(): Promise<{ type: 'blocked'; message: string }>
    refresh(accountId: string): Promise<ProviderAuthState>
  }
  getSchedule(date: string): Promise<ProviderResult<ScheduleDay>>
  getScheduleRange?(startDate: string, endDate: string): Promise<ProviderResult<ScheduleDay[]>>
  getHomeworkRange?(startDate: string, endDate: string): Promise<ProviderResult<HomeworkSnapshot>>
  getGrades?(): Promise<ProviderResult<GradeSnapshot>>
  getConnectionState?(): Promise<ConnectionState>
  connect?(): Promise<void>
  disconnect?(): Promise<void>
  refresh?(startDate: string, endDate: string): Promise<void>
}

export type ProviderErrorCode =
  | 'NETWORK'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'RATE_LIMITED'
  | 'INVALID_RESPONSE'
  | 'PARTIAL_DATA'
  | 'PAGINATION_LIMIT'
  | 'UNAVAILABLE'

export interface ProviderError {
  code: ProviderErrorCode
  message: string
  retryAt?: string
  retryAfterSeconds?: number
  providerStatus?: number
}

export type ProviderResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ProviderError }

export interface ProviderAuthState {
  status: 'connected' | 'disconnected' | 'expired' | 'connecting' | 'unavailable'
  accountId?: string
  reauthRequired: boolean
  retryAt?: string
}

export interface ProviderAccount {
  accountId: string
  providerAccountId: string
  displayName?: string
  schoolName?: string
}

export interface TimetableProviderResult {
  snapshot: TimetableSnapshot
  source: 'network' | 'cache'
  warnings: TimetableSnapshot['warnings']
}
