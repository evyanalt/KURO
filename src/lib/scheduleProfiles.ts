import type {
  ProfileValidationResult,
  ScheduleBreak,
  SchedulePeriod,
  ScheduleProfile,
  Weekday,
  WeekdaySchedule,
} from '../models/scheduleProfile'
import { weekdays } from '../models/scheduleProfile'

function timeToMinutes(value: string) {
  const [hours, minutes] = value.split(':').map(Number)
  return hours * 60 + minutes
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isOptionalString(value: unknown) {
  return value === undefined || typeof value === 'string'
}

function isTime(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
}

function validatePeriod(value: unknown, path: string, errors: string[]): value is SchedulePeriod {
  if (!isRecord(value)) {
    errors.push(`${path} must be an object`)
    return false
  }

  let valid = true
  if (!Number.isInteger(value.number) || Number(value.number) < 1) {
    errors.push(`${path}.number must be a positive integer`)
    valid = false
  }
  if (!isTime(value.start)) {
    errors.push(`${path}.start must use 24-hour HH:mm format`)
    valid = false
  }
  if (!isTime(value.end)) {
    errors.push(`${path}.end must use 24-hour HH:mm format`)
    valid = false
  }
  if (isTime(value.start) && isTime(value.end) && timeToMinutes(value.end) <= timeToMinutes(value.start)) {
    errors.push(`${path}.end must be later than ${path}.start`)
    valid = false
  }
  if (!isOptionalString(value.name) || !isOptionalString(value.description)) {
    errors.push(`${path}.name and ${path}.description must be strings`)
    valid = false
  }
  if (value.optional !== undefined && typeof value.optional !== 'boolean') {
    errors.push(`${path}.optional must be a boolean`)
    valid = false
  }
  return valid
}

function validateBreak(value: unknown, path: string, errors: string[]): value is ScheduleBreak {
  if (!isRecord(value)) {
    errors.push(`${path} must be an object`)
    return false
  }

  let valid = true
  if (typeof value.name !== 'string' || value.name.trim() === '') {
    errors.push(`${path}.name must be a non-empty string`)
    valid = false
  }
  if (!isTime(value.start)) {
    errors.push(`${path}.start must use 24-hour HH:mm format`)
    valid = false
  }
  if (!isTime(value.end)) {
    errors.push(`${path}.end must use 24-hour HH:mm format`)
    valid = false
  }
  if (isTime(value.start) && isTime(value.end) && timeToMinutes(value.end) <= timeToMinutes(value.start)) {
    errors.push(`${path}.end must be later than ${path}.start`)
    valid = false
  }
  if (!isOptionalString(value.description)) {
    errors.push(`${path}.description must be a string`)
    valid = false
  }
  if (value.type !== undefined && !['short', 'lunch', 'other'].includes(String(value.type))) {
    errors.push(`${path}.type must be short, lunch, or other`)
    valid = false
  }
  return valid
}

function validateWeekdaySchedule(value: unknown, day: Weekday, errors: string[]) {
  const path = `weekdays.${day}`
  if (!isRecord(value)) {
    errors.push(`${path} must be an object`)
    return
  }

  if (!Array.isArray(value.periods) || value.periods.length === 0) {
    errors.push(`${path}.periods must contain at least one period`)
  } else {
    const numbers = new Set<number>()
    value.periods.forEach((period, index) => {
      if (validatePeriod(period, `${path}.periods[${index}]`, errors) && isRecord(period)) {
        const number = Number(period.number)
        if (numbers.has(number)) errors.push(`${path}.periods contains duplicate period number ${number}`)
        numbers.add(number)
      }
    })
  }

  if (value.breaks !== undefined && !Array.isArray(value.breaks)) {
    errors.push(`${path}.breaks must be an array`)
  } else if (Array.isArray(value.breaks)) {
    value.breaks.forEach((breakItem, index) => validateBreak(breakItem, `${path}.breaks[${index}]`, errors))
  }

  const timedEntries: { start: number; end: number; path: string }[] = []
  if (Array.isArray(value.periods)) {
    value.periods.forEach((period, index) => {
      if (isRecord(period) && isTime(period.start) && isTime(period.end) && timeToMinutes(period.end) > timeToMinutes(period.start)) {
        timedEntries.push({
          start: timeToMinutes(period.start),
          end: timeToMinutes(period.end),
          path: `${path}.periods[${index}]`,
        })
      }
    })
  }
  if (Array.isArray(value.breaks)) {
    value.breaks.forEach((breakItem, index) => {
      if (isRecord(breakItem) && isTime(breakItem.start) && isTime(breakItem.end) && timeToMinutes(breakItem.end) > timeToMinutes(breakItem.start)) {
        timedEntries.push({
          start: timeToMinutes(breakItem.start),
          end: timeToMinutes(breakItem.end),
          path: `${path}.breaks[${index}]`,
        })
      }
    })
  }
  timedEntries.sort((a, b) => a.start - b.start)
  for (let index = 1; index < timedEntries.length; index += 1) {
    if (timedEntries[index].start < timedEntries[index - 1].end) {
      errors.push(`${timedEntries[index].path} overlaps ${timedEntries[index - 1].path}`)
    }
  }
}

export function validateScheduleProfile(value: unknown): ProfileValidationResult {
  const errors: string[] = []
  if (!isRecord(value)) return { valid: false, errors: ['Profile must be a JSON object'] }

  if (value.schemaVersion !== 1) {
    errors.push(`Unsupported schemaVersion "${String(value.schemaVersion)}"; expected 1`)
  }
  if (typeof value.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value.id)) {
    errors.push('id must be a lowercase kebab-case string')
  }
  if (typeof value.name !== 'string' || value.name.trim() === '') {
    errors.push('name must be a non-empty string')
  }
  if (!isOptionalString(value.school) || !isOptionalString(value.description)) {
    errors.push('school and description must be strings when provided')
  }

  if (!isRecord(value.provenance)) {
    errors.push('provenance must be an object')
  } else {
    if (!['builtin', 'community', 'custom'].includes(String(value.provenance.origin))) {
      errors.push('provenance.origin must be builtin, community, or custom')
    }
    if (!['unverified', 'community-reviewed', 'school-confirmed'].includes(String(value.provenance.verification))) {
      errors.push('provenance.verification must be unverified, community-reviewed, or school-confirmed')
    }
    if (!isOptionalString(value.provenance.note)) {
      errors.push('provenance.note must be a string')
    }
  }

  if (value.author !== undefined && (!isRecord(value.author) || typeof value.author.name !== 'string' || value.author.name.trim() === '')) {
    errors.push('author.name must be a non-empty string when provided')
  }

  if (!isRecord(value.settings)) {
    errors.push('settings must be an object')
  } else {
    if (!Number.isInteger(value.settings.defaultLessonDuration) || Number(value.settings.defaultLessonDuration) < 1 || Number(value.settings.defaultLessonDuration) > 240) {
      errors.push('settings.defaultLessonDuration must be an integer from 1 to 240')
    }
    for (const key of ['schoolStart', 'schoolEnd'] as const) {
      const time = value.settings[key]
      if (time !== undefined && !isTime(time)) errors.push(`settings.${key} must use 24-hour HH:mm format`)
    }
    if (isTime(value.settings.schoolStart) && isTime(value.settings.schoolEnd)
      && timeToMinutes(value.settings.schoolEnd) <= timeToMinutes(value.settings.schoolStart)) {
      errors.push('settings.schoolEnd must be later than settings.schoolStart')
    }
  }

  if (!isRecord(value.weekdays)) {
    errors.push('weekdays must be an object')
  } else {
    for (const day of Object.keys(value.weekdays)) {
      if (!(weekdays as readonly string[]).includes(day)) {
        errors.push(`weekdays.${day} is not a supported weekday`)
      } else {
        validateWeekdaySchedule(value.weekdays[day], day as Weekday, errors)
      }
    }
    if (Object.keys(value.weekdays).length === 0) errors.push('weekdays must define at least one day')
  }

  if (value.extensions !== undefined && !isRecord(value.extensions)) {
    errors.push('extensions must be an object when provided')
  }

  return { valid: errors.length === 0, errors }
}

export function parseScheduleProfile(json: string): ScheduleProfile {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Invalid JSON'
    throw new Error(`Could not parse schedule profile JSON: ${detail}`)
  }

  const validation = validateScheduleProfile(parsed)
  if (!validation.valid) {
    throw new Error(`Invalid schedule profile:\n${validation.errors.join('\n')}`)
  }
  return parsed as ScheduleProfile
}

const genericPeriods: SchedulePeriod[] = [
  { number: 1, start: '08:30', end: '09:20' },
  { number: 2, start: '09:20', end: '10:10' },
  { number: 3, start: '10:25', end: '11:15' },
  { number: 4, start: '11:15', end: '12:05' },
  { number: 5, start: '12:35', end: '13:25' },
  { number: 6, start: '13:25', end: '14:15' },
]
const genericDay: WeekdaySchedule = {
  periods: genericPeriods,
  breaks: [
    { name: 'Morning break', start: '10:10', end: '10:25', type: 'short' },
    { name: 'Lunch break', start: '12:05', end: '12:35', type: 'lunch' },
  ],
}

export const genericScheduleProfile: ScheduleProfile = {
  schemaVersion: 1,
  id: 'generic-school-day',
  name: 'Generic school day',
  description: 'An editable example profile. Adjust these sample times to match your school.',
  author: { name: 'KURO' },
  provenance: {
    origin: 'builtin',
    verification: 'unverified',
    note: 'Example timings only; not based on a specific school.',
  },
  settings: {
    defaultLessonDuration: 50,
    schoolStart: '08:30',
    schoolEnd: '14:15',
  },
  weekdays: {
    monday: genericDay,
    tuesday: genericDay,
    wednesday: genericDay,
    thursday: genericDay,
    friday: genericDay,
  },
}

export function minutesAfterMidnight(time: string) {
  return timeToMinutes(time)
}

export function getWeekdaySchedule(profile: ScheduleProfile, date: Date): WeekdaySchedule | undefined {
  const jsDay = date.getDay()
  const day = weekdays[jsDay === 0 ? 6 : jsDay - 1]
  return profile.weekdays[day]
}

export function getScheduleDayDuration(schedule: WeekdaySchedule): number {
  const starts = schedule.periods.map((period) => timeToMinutes(period.start))
  const ends = schedule.periods.map((period) => timeToMinutes(period.end))
  if (starts.length === 0 || ends.length === 0) return 0
  return Math.max(...ends) - Math.min(...starts)
}

export function findProfilePeriod(schedule: WeekdaySchedule | undefined, periodNumber: number) {
  return schedule?.periods.find((period) => period.number === periodNumber)
}

export function findProfileBreak(
  schedule: WeekdaySchedule | undefined,
  start: string,
  end: string,
) {
  return schedule?.breaks?.find((breakItem) => breakItem.start === start && breakItem.end === end)
}

export function hasProfileTimeConflict(
  period: SchedulePeriod,
  actualStart: string,
  actualEnd: string,
) {
  return period.start !== actualStart || period.end !== actualEnd
}

export function serializeScheduleProfile(profile: ScheduleProfile) {
  const validation = validateScheduleProfile(profile)
  if (!validation.valid) {
    throw new Error(`Cannot export invalid schedule profile:\n${validation.errors.join('\n')}`)
  }
  return `${JSON.stringify(profile, null, 2)}\n`
}
