import type { Lesson } from '../models/schedule'
import type { SchedulePeriod, WeekdaySchedule } from '../models/scheduleProfile'
import { minutesAfterMidnight } from './scheduleProfiles'

export type ScheduleMomentKind =
  | 'lesson'
  | 'break'
  | 'upcoming'
  | 'between'
  | 'profile-period'
  | 'profile-upcoming'
  | 'ended'
  | 'empty'

export interface ScheduleSnapshot {
  kind: ScheduleMomentKind
  currentLessons: Lesson[]
  currentProfilePeriod?: SchedulePeriod
  currentBreakName?: string
  nextLesson?: Lesson
  nextProfilePeriod?: SchedulePeriod
  minutesUntilNextLesson?: number
  minutesUntilNextPeriod?: number
  schoolEnd?: string
  schoolEndSource?: 'provider' | 'profile'
}

export function getScheduleSnapshot(
  schedule: WeekdaySchedule | undefined,
  lessons: Lesson[],
  now: Date,
): ScheduleSnapshot | undefined {
  if (!schedule) return undefined

  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  const activeLessons = lessons.filter((lesson) => lesson.status !== 'cancelled')
  const currentLessons = activeLessons.filter((lesson) =>
    minutesAfterMidnight(lesson.startTime) <= nowMinutes
    && nowMinutes < minutesAfterMidnight(lesson.endTime),
  )
  const nextLesson = activeLessons
    .filter((lesson) => minutesAfterMidnight(lesson.startTime) > nowMinutes)
    .sort((a, b) => minutesAfterMidnight(a.startTime) - minutesAfterMidnight(b.startTime))[0]
  const periods = [...schedule.periods].sort(
    (a, b) => minutesAfterMidnight(a.start) - minutesAfterMidnight(b.start),
  )
  const currentProfilePeriod = periods.find((period) =>
    minutesAfterMidnight(period.start) <= nowMinutes
    && nowMinutes < minutesAfterMidnight(period.end),
  )
  const nextProfilePeriod = periods.find((period) => minutesAfterMidnight(period.start) > nowMinutes)
  const providerEnd = activeLessons
    .map((lesson) => lesson.endTime)
    .sort((a, b) => minutesAfterMidnight(b) - minutesAfterMidnight(a))[0]
  const profileEnd = schedule.periods
    .map((period) => period.end)
    .sort((a, b) => minutesAfterMidnight(b) - minutesAfterMidnight(a))[0]
  const schoolEnd = providerEnd ?? profileEnd
  const schoolEndSource = providerEnd ? 'provider' : 'profile'
  const currentBreak = (schedule.breaks ?? []).find((breakItem) =>
    minutesAfterMidnight(breakItem.start) <= nowMinutes
    && nowMinutes < minutesAfterMidnight(breakItem.end),
  )
  const hasCompletedLesson = activeLessons.some(
    (lesson) => minutesAfterMidnight(lesson.endTime) <= nowMinutes,
  )

  let kind: ScheduleMomentKind
  if (currentLessons.length > 0) {
    kind = 'lesson'
  } else if (currentBreak) {
    kind = 'break'
  } else if (schoolEnd && nowMinutes >= minutesAfterMidnight(schoolEnd)) {
    kind = 'ended'
  } else if (nextLesson) {
    kind = hasCompletedLesson ? 'between' : 'upcoming'
  } else if (currentProfilePeriod) {
    kind = 'profile-period'
  } else if (nextProfilePeriod) {
    kind = 'profile-upcoming'
  } else if (activeLessons.length === 0) {
    kind = 'empty'
  } else if (schoolEnd && nowMinutes < minutesAfterMidnight(schoolEnd)) {
    kind = 'between'
  } else {
    kind = 'ended'
  }

  return {
    kind,
    currentLessons,
    currentProfilePeriod,
    currentBreakName: currentBreak?.name,
    nextLesson,
    nextProfilePeriod,
    minutesUntilNextLesson: nextLesson
      ? Math.max(0, minutesAfterMidnight(nextLesson.startTime) - nowMinutes)
      : undefined,
    minutesUntilNextPeriod: nextProfilePeriod
      ? Math.max(0, minutesAfterMidnight(nextProfilePeriod.start) - nowMinutes)
      : undefined,
    schoolEnd,
    schoolEndSource,
  }
}
