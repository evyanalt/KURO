export const weekdays = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const

export type Weekday = typeof weekdays[number]
export type BreakType = 'short' | 'lunch' | 'other'
export type ProfileOrigin = 'builtin' | 'community' | 'custom'
export type VerificationStatus = 'unverified' | 'community-reviewed' | 'school-confirmed'

export interface SchedulePeriod {
  number: number
  start: string
  end: string
  name?: string
  description?: string
  optional?: boolean
}

export interface ScheduleBreak {
  name: string
  start: string
  end: string
  description?: string
  type?: BreakType
}

export interface WeekdaySchedule {
  periods: SchedulePeriod[]
  breaks?: ScheduleBreak[]
}

export interface ScheduleProfile {
  schemaVersion: 1
  id: string
  name: string
  school?: string
  description?: string
  author?: {
    name: string
  }
  provenance: {
    origin: ProfileOrigin
    verification: VerificationStatus
    note?: string
  }
  settings: {
    defaultLessonDuration: number
    schoolStart?: string
    schoolEnd?: string
  }
  weekdays: Partial<Record<Weekday, WeekdaySchedule>>
  extensions?: Record<string, unknown>
}

export interface ProfileValidationResult {
  valid: boolean
  errors: string[]
}
