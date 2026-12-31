import type { LocalNotificationSchema } from '@capacitor/local-notifications'
import type { NotificationPreferences } from './uiPreferences'
import type { ScheduleDay, ScheduleSource } from '../models/schedule'
import type { ScheduleProfile } from '../models/scheduleProfile'
import type { TranslationKey } from './translations'
import { getWeekdaySchedule } from './scheduleProfiles'

const FINGERPRINT_STORAGE_KEY = 'kuro.notificationScheduleFingerprints'

export interface PlannedNotification extends LocalNotificationSchema {
  extra: {
    kuroNotification: true
    date: string
    kind: 'lesson' | 'break' | 'daily' | 'schedule-change'
  }
}

type Translate = (key: TranslationKey, values?: Record<string, string | number>) => string

function localDateTime(date: string, time: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null
  const [year, month, day] = date.split('-').map(Number)
  const [hours, minutes] = time.split(':').map(Number)
  const value = new Date(year, month - 1, day, hours, minutes)
  if (
    value.getFullYear() !== year
    || value.getMonth() !== month - 1
    || value.getDate() !== day
    || value.getHours() !== hours
    || value.getMinutes() !== minutes
  ) return null
  return value
}

function idForKey(key: string, usedIds: Set<number>): number {
  let hash = 2166136261
  for (let index = 0; index < key.length; index += 1) {
    hash ^= key.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  let id = (hash >>> 0) % 2_000_000_000 + 1
  while (usedIds.has(id)) id = id === 2_000_000_000 ? 1 : id + 1
  usedIds.add(id)
  return id
}

function makeNotification(
  key: string,
  kind: PlannedNotification['extra']['kind'],
  date: string,
  at: Date,
  title: string,
  body: string,
  usedIds: Set<number>,
): PlannedNotification {
  return {
    id: idForKey(`${key}:${at.getTime()}:${title}:${body}`, usedIds),
    title,
    body,
    schedule: { at, allowWhileIdle: true },
    extra: { kuroNotification: true, date, kind },
    channelId: 'kuro-schedule',
  }
}

function notificationTime(date: string, time: string, minutesBefore: number, now: Date) {
  const eventAt = localDateTime(date, time)
  if (!eventAt) return null
  const reminderAt = new Date(eventAt.getTime() - minutesBefore * 60_000)
  return reminderAt > now ? reminderAt : null
}

export function createScheduleNotifications(
  days: ScheduleDay[],
  profile: ScheduleProfile,
  preferences: NotificationPreferences,
  translate: Translate,
  now = new Date(),
): PlannedNotification[] {
  const usedIds = new Set<number>()
  const notifications: PlannedNotification[] = []

  for (const day of days) {
    const activeLessons = day.lessons.filter((lesson) => lesson.status !== 'cancelled')
    for (const lesson of activeLessons) {
      if (!preferences.beforeLesson) continue
      const at = notificationTime(day.date, lesson.startTime, preferences.lessonLeadMinutes, now)
      if (!at) continue
      const subject = lesson.subject?.trim() || translate('notifications.lessonFallback', {
        period: lesson.period ?? '',
      })
      notifications.push(makeNotification(
        `lesson:${day.date}:${lesson.id}:${preferences.lessonLeadMinutes}`,
        'lesson',
        day.date,
        at,
        translate('notifications.lessonTitle'),
        translate('notifications.lessonBody', { subject, time: lesson.startTime }),
        usedIds,
      ))
    }

    if (activeLessons.length === 0) continue
    const date = localDateTime(day.date, '12:00')
    const weekdaySchedule = date ? getWeekdaySchedule(profile, date) : undefined
    for (const breakItem of weekdaySchedule?.breaks ?? []) {
      if (preferences.beforeBreakEnds) {
        const at = notificationTime(day.date, breakItem.end, preferences.breakLeadMinutes, now)
        if (at) {
          notifications.push(makeNotification(
            `break-before:${day.date}:${breakItem.name}:${preferences.breakLeadMinutes}`,
            'break',
            day.date,
            at,
            translate('notifications.breakSoonTitle'),
            translate('notifications.breakSoonBody', { name: breakItem.name, time: breakItem.end }),
            usedIds,
          ))
        }
      }
      if (preferences.atBreakEnd) {
        const at = localDateTime(day.date, breakItem.end)
        if (at && at > now) {
          notifications.push(makeNotification(
            `break-end:${day.date}:${breakItem.name}`,
            'break',
            day.date,
            at,
            translate('notifications.breakEndTitle'),
            translate('notifications.breakEndBody', { name: breakItem.name }),
            usedIds,
          ))
        }
      }
    }

    if (preferences.dailyReminder && activeLessons.length > 0) {
      const at = localDateTime(day.date, preferences.dailyReminderTime)
      if (at && at > now) {
        notifications.push(makeNotification(
          `daily:${day.date}:${preferences.dailyReminderTime}`,
          'daily',
          day.date,
          at,
          translate('notifications.dailyTitle'),
          translate('notifications.dailyBody', { count: activeLessons.length }),
          usedIds,
        ))
      }
    }
  }

  return notifications.sort((first, second) => (
    (first.schedule?.at?.getTime() ?? 0) - (second.schedule?.at?.getTime() ?? 0)
  ))
}

export function createScheduleFingerprints(days: ScheduleDay[]): Record<string, string> {
  return Object.fromEntries(days.map((day) => {
    const entries = day.lessons
      .map((lesson) => [
        lesson.id,
        lesson.status,
        lesson.period ?? null,
        lesson.subject ?? null,
        lesson.teacher ?? null,
        lesson.room ?? null,
        lesson.startTime,
        lesson.endTime,
        lesson.note ?? null,
      ])
      .sort((first, second) => String(first[0]).localeCompare(String(second[0])))
    const value = JSON.stringify(entries)
    let hash = 2166136261
    for (let index = 0; index < value.length; index += 1) {
      hash ^= value.charCodeAt(index)
      hash = Math.imul(hash, 16777619)
    }
    return [day.date, (hash >>> 0).toString(16).padStart(8, '0')]
  }))
}

export function findChangedScheduleDates(
  previous: Record<string, string>,
  current: Record<string, string>,
): string[] {
  return Object.keys(current)
    .filter((date) => previous[date] !== undefined && previous[date] !== current[date])
    .sort()
}

export function readScheduleFingerprints(): Partial<Record<ScheduleSource, Record<string, string>>> {
  const stored = localStorage.getItem(FINGERPRINT_STORAGE_KEY)
  if (!stored) return {}
  const value: unknown = JSON.parse(stored)
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Saved notification schedule state is invalid.')
  }
  const result: Partial<Record<ScheduleSource, Record<string, string>>> = {}
  for (const provider of ['somtoday', 'zermelo', 'mock'] as const) {
    const schedule = (value as Record<string, unknown>)[provider]
    if (schedule === undefined) continue
    if (typeof schedule !== 'object' || schedule === null || Array.isArray(schedule)) {
      throw new Error('Saved notification schedule state is invalid.')
    }
    const fingerprints = schedule as Record<string, unknown>
    if (Object.values(fingerprints).some((fingerprint) => (
      typeof fingerprint !== 'string' || !/^[\da-f]{8}$/.test(fingerprint)
    ))) {
      throw new Error('Saved notification schedule state is invalid.')
    }
    result[provider] = fingerprints as Record<string, string>
  }
  return result
}

export function saveScheduleFingerprints(
  fingerprints: Partial<Record<ScheduleSource, Record<string, string>>>,
) {
  localStorage.setItem(FINGERPRINT_STORAGE_KEY, JSON.stringify(fingerprints))
}
