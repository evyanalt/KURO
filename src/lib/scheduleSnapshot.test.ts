import { describe, expect, it } from 'vitest'
import type { Lesson } from '../models/schedule'
import { getScheduleSnapshot } from './scheduleSnapshot'
import { genericScheduleProfile, getWeekdaySchedule } from './scheduleProfiles'

const monday = getWeekdaySchedule(genericScheduleProfile, new Date(2026, 11, 21, 12))!

function makeLesson(
  id: string,
  startTime: string,
  endTime: string,
  status: Lesson['status'] = 'scheduled',
): Lesson {
  return {
    id,
    period: 1,
    subject: id,
    teacher: '',
    room: '',
    startTime,
    endTime,
    status,
  }
}

describe('schedule snapshot', () => {
  it('uses active provider lessons and excludes cancelled lessons', () => {
    const snapshot = getScheduleSnapshot(monday, [
      makeLesson('Math', '08:30', '09:20'),
      makeLesson('Cancelled', '09:30', '15:30', 'cancelled'),
    ], new Date(2026, 11, 21, 8, 30))!

    expect(snapshot.kind).toBe('lesson')
    expect(snapshot.currentLessons.map((lesson) => lesson.subject)).toEqual(['Math'])
    expect(snapshot.schoolEnd).toBe('09:20')
    expect(snapshot.schoolEndSource).toBe('provider')
  })

  it('shows the next provider lesson and its countdown', () => {
    const snapshot = getScheduleSnapshot(monday, [
      makeLesson('Science', '08:30', '09:20'),
    ], new Date(2026, 11, 21, 8, 15))!

    expect(snapshot.kind).toBe('upcoming')
    expect(snapshot.nextLesson?.subject).toBe('Science')
    expect(snapshot.minutesUntilNextLesson).toBe(15)
  })

  it('uses profile breaks and end times when provider details are absent', () => {
    const snapshot = getScheduleSnapshot(monday, [], new Date(2026, 11, 21, 10, 15))!

    expect(snapshot.kind).toBe('break')
    expect(snapshot.currentBreakName).toBe('Morning break')
    expect(snapshot.schoolEnd).toBe('14:15')
    expect(snapshot.schoolEndSource).toBe('profile')
  })

  it('labels profile-only periods as structural context, not provider lessons', () => {
    const snapshot = getScheduleSnapshot(monday, [], new Date(2026, 11, 21, 8, 45))!

    expect(snapshot.kind).toBe('profile-period')
    expect(snapshot.currentProfilePeriod?.number).toBe(1)
    expect(snapshot.currentLessons).toEqual([])
  })

  it('shows a profile-only next period when there are no provider appointments', () => {
    const snapshot = getScheduleSnapshot(monday, [], new Date(2026, 11, 21, 8, 15))!

    expect(snapshot.kind).toBe('profile-upcoming')
    expect(snapshot.nextProfilePeriod?.number).toBe(1)
    expect(snapshot.minutesUntilNextPeriod).toBe(15)
  })
})
