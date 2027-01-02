import type { ScheduleSource } from './schedule'

export interface HomeworkAssignment {
  id: string
  providerId: ScheduleSource
  accountId: string
  providerAssignmentId?: string
  providerVersion?: string
  title: string
  description?: string
  subject?: string
  createdAt?: string
  dueAt?: string
  dueDate?: string
  completed?: boolean | null
  completionSource: 'provider' | 'local'
  updatedAt: string
}

export interface HomeworkSnapshot {
  modelSchemaVersion: 1
  snapshotId: string
  providerId: ScheduleSource
  accountId: string
  startDate: string
  endDate: string
  fetchedAt: string
  expiresAt?: string
  revision: string
  completeness: 'full' | 'partial'
  warnings: import('./schedule').ScheduleWarning[]
  assignments: HomeworkAssignment[]
  nextPage?: {
    appointmentOffset?: number
    dayOffset?: number
    weekOffset?: number
  }
}
