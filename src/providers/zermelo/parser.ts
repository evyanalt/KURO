import type { ScheduleDay } from '../../models/schedule'
import type { ZermeloUser } from './types'

export function normalizeZermeloPortal(value: string): string | undefined {
  const portal = value.trim().toLowerCase()
  return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(portal)
    ? portal
    : undefined
}

export function parseZermeloUser(value: unknown): ZermeloUser | undefined {
  const data = responseData(value)
  const user = Array.isArray(data) ? data[0] : undefined
  if (!isRecord(user) || typeof user.isEmployee !== 'boolean') return undefined
  return {
    userType: user.isEmployee ? 'teacher' : 'student',
    displayName: firstText(user.name, user.fullName, user.code),
  }
}

export function parseZermeloWeek(
  value: unknown,
  startDate: string,
  endDate: string,
  accountId: string,
  timezone: string,
): ScheduleDay[] | undefined {
  const data = responseData(value)
  const userData = Array.isArray(data) ? data[0] : undefined
  if (!isRecord(userData) || !Array.isArray(userData.appointments)) return undefined

  const days = new Map<string, ScheduleDay>()
  for (const date of enumerateDates(startDate, endDate)) {
    days.set(date, { date, lessons: [], providerId: 'zermelo' })
  }

  for (const appointment of userData.appointments) {
    if (!isRecord(appointment)) continue
    const startEpoch = epochSeconds(appointment.start)
    const endEpoch = epochSeconds(appointment.end)
    if (startEpoch === undefined || endEpoch === undefined || endEpoch <= startEpoch) continue

    const start = new Date(startEpoch * 1000)
    const end = new Date(endEpoch * 1000)
    const date = dateInTimezone(start, timezone)
    const day = days.get(date)
    if (!day) continue

    const subjects = textList(appointment.subjects)
    const teachers = textList(appointment.teachers)
    const rooms = textList(appointment.locations)
    const groups = textList(appointment.groups)
    const providerId = optionalText(appointment.id)
    const providerVersion = optionalText(appointment.version)
    const type = optionalText(appointment.appointmentType)
    const schedulerRemark = optionalText(appointment.schedulerRemark)
    const note = [type && `Type: ${type}`, schedulerRemark].filter(Boolean).join('\n') || undefined
    const period = parsePeriod(appointment.startTimeSlotName)
    const lessonStartTime = timeInTimezone(start, timezone)
    const lessonEndTime = timeInTimezone(end, timezone)
    const id = providerId
      ? `zermelo:${accountId}:${providerId}`
      : `zermelo:${accountId}:${startEpoch}:${endEpoch}:${subjects.join(',')}`

    day.lessons.push({
      id,
      period,
      subject: subjects[0],
      teacher: teachers[0],
      room: rooms[0],
      subjects: subjects.length > 1 ? subjects : undefined,
      teachers: teachers.length > 1 ? teachers : undefined,
      rooms: rooms.length > 1 ? rooms : undefined,
      groups: groups.length > 0 ? groups : undefined,
      startTime: lessonStartTime,
      endTime: lessonEndTime,
      startAt: start.toISOString(),
      endAt: end.toISOString(),
      timezone,
      status: appointment.cancelled === true ? 'cancelled' : 'scheduled',
      note,
      source: 'zermelo',
      providerId: 'zermelo',
      providerReference: {
        providerId: 'zermelo',
        accountId,
        providerAppointmentId: providerId,
        providerVersion,
      },
    })
  }

  for (const day of days.values()) {
    day.lessons.sort((first, second) => first.startTime.localeCompare(second.startTime))
  }
  return [...days.values()]
}

export function zermeloWeekKey(dateValue: string): string | undefined {
  const date = parseDate(dateValue)
  if (!date) return undefined
  const weekday = date.getUTCDay() || 7
  date.setUTCDate(date.getUTCDate() + 4 - weekday)
  const weekYear = date.getUTCFullYear()
  const firstDay = new Date(Date.UTC(weekYear, 0, 1))
  const week = Math.ceil(((date.getTime() - firstDay.getTime()) / 86_400_000 + 1) / 7)
  return `${weekYear}${String(week).padStart(2, '0')}`
}

export function enumerateDates(startDate: string, endDate: string): string[] {
  const start = parseDate(startDate)
  const end = parseDate(endDate)
  if (!start || !end || start > end) return []
  const dates: string[] = []
  while (start <= end) {
    dates.push(start.toISOString().slice(0, 10))
    start.setUTCDate(start.getUTCDate() + 1)
  }
  return dates
}

function responseData(value: unknown): unknown {
  if (!isRecord(value) || !isRecord(value.response)) return undefined
  const response = value.response
  if (typeof response.status === 'number' && response.status >= 400) return undefined
  return response.data
}

function parseDate(value: string): Date | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
    ? date
    : undefined
}

function epochSeconds(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return undefined
  return value > 10_000_000_000 ? value / 1000 : value
}

function dateInTimezone(value: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(value)
  const fields = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${fields.year}-${fields.month}-${fields.day}`
}

function timeInTimezone(value: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(value)
  const fields = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${fields.hour}:${fields.minute}`
}

function textList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return [...new Set(value.map(itemText).filter((item): item is string => Boolean(item)))]
}

function itemText(value: unknown): string | undefined {
  if (typeof value === 'string') return value.trim() || undefined
  if (typeof value === 'number') return String(value)
  if (!isRecord(value)) return undefined
  return firstText(value.name, value.abbreviation, value.shortName, value.code, value.id)
}

function firstText(...values: unknown[]): string | undefined {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim()
    if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  }
  return undefined
}

function optionalText(value: unknown): string | undefined {
  return firstText(value)
}

function parsePeriod(value: unknown): number | undefined {
  const text = optionalText(value)
  if (!text) return undefined
  const match = text.match(/\d+/)
  if (!match) return undefined
  const period = Number(match[0])
  return Number.isSafeInteger(period) ? period : undefined
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
