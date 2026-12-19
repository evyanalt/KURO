import type { ScheduleDay, ScheduleSource } from '../models/schedule'

export type ScheduleProviderId = ScheduleSource

export type ConnectionState = 'connected' | 'disconnected' | 'expired' | 'unavailable'

export interface ProviderCapabilities {
  homework: boolean
  lessonDetails: boolean
  liveSchedule: boolean
}

export interface ScheduleProvider {
  readonly id: ScheduleProviderId
  readonly capabilities: ProviderCapabilities
  getSchedule(date: string): Promise<ScheduleDay>
  getScheduleRange?(startDate: string, endDate: string): Promise<ScheduleDay[]>
  getConnectionState?(): Promise<ConnectionState>
  connect?(): Promise<void>
  disconnect?(): Promise<void>
}
