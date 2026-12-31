import { describe, expect, it } from 'vitest'
import { createScheduleFingerprints, createScheduleNotifications, findChangedScheduleDates } from './notifications'
import { genericScheduleProfile } from './scheduleProfiles'
import { translations } from './translations'
import { defaultNotificationPreferences } from './uiPreferences'
import type { ScheduleDay } from '../models/schedule'

const day: ScheduleDay = {
  date: '2026-01-05',
  lessons: [
    {
      id: 'math',
      period: 1,
      subject: 'Math',
      startTime: '08:30',
      endTime: '09:20',
      status: 'scheduled',
    },
    {
      id: 'cancelled',
      subject: 'History',
      startTime: '09:30',
      endTime: '10:20',
      status: 'cancelled',
    },
  ],
}

describe('schedule notifications', () => {
  it('plans opted-in lesson, break, break-end, and daily reminders in local time', () => {
    const planned = createScheduleNotifications(
      [day],
      genericScheduleProfile,
      {
        ...defaultNotificationPreferences,
        beforeBreakEnds: true,
        atBreakEnd: true,
        dailyReminder: true,
        dailyReminderTime: '07:00',
      },
      (key, values) => translations.en[key].replace(/\{(\w+)\}/g, (_, name: string) => String(values?.[name] ?? '')),
      new Date(2026, 0, 5, 6, 0),
    )

    expect(planned.map(({ extra, schedule }) => [extra.kind, schedule?.at?.getHours(), schedule?.at?.getMinutes()])).toEqual([
      ['daily', 7, 0],
      ['lesson', 8, 20],
      ['break', 10, 20],
      ['break', 10, 25],
      ['break', 12, 30],
      ['break', 12, 35],
    ])
    expect(planned.some(({ body }) => body.includes('History'))).toBe(false)
  })

  it('ignores newly seen dates but detects changed lesson data on known dates', () => {
    const baseline = createScheduleFingerprints([day])
    expect(findChangedScheduleDates({}, baseline)).toEqual([])
    expect(findChangedScheduleDates(baseline, createScheduleFingerprints([{
      ...day,
      lessons: [{ ...day.lessons[0], startTime: '09:00' }],
    }]))).toEqual(['2026-01-05'])
    expect(findChangedScheduleDates(baseline, baseline)).toEqual([])
  })

  it('replaces reminder identifiers when lesson time changes', () => {
    const translate = (key: keyof typeof translations.en, values?: Record<string, string | number>) => (
      translations.en[key].replace(/\{(\w+)\}/g, (_, name: string) => String(values?.[name] ?? ''))
    )
    const preferences = {
      ...defaultNotificationPreferences,
      beforeBreakEnds: false,
      atBreakEnd: false,
      dailyReminder: false,
      scheduleChanges: false,
    }
    const before = createScheduleNotifications(
      [day],
      genericScheduleProfile,
      preferences,
      translate,
      new Date(2026, 0, 5, 6, 0),
    )[0]
    const after = createScheduleNotifications(
      [{ ...day, lessons: [{ ...day.lessons[0], startTime: '08:40' }] }],
      genericScheduleProfile,
      preferences,
      translate,
      new Date(2026, 0, 5, 6, 0),
    )[0]
    expect(after.id).not.toBe(before.id)
    expect(after.schedule?.at?.getTime()).not.toBe(before.schedule?.at?.getTime())
  })
})
