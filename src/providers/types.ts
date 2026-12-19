import type { HomeworkSnapshot } from '../models/homework'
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
  getSchedule(date: string): Promise<ProviderResult<ScheduleDay>>
  getScheduleRange?(startDate: string, endDate: string): Promise<ProviderResult<ScheduleDay[]>>
  getHomeworkRange?(startDate: string, endDate: string): Promise<ProviderResult<HomeworkSnapshot>>
  getConnectionState?(): Promise<ConnectionState>
  connect?(): Promise<void>
  disconnect?(): Promise<void>
}

export type ProviderErrorCode =
  | 'NETWORK'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'RATE_LIMITED'
  | 'INVALID_RESPONSE'
  | 'PARTIAL_DATA'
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
