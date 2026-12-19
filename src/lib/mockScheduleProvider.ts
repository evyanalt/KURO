import type { HomeworkSnapshot } from '../models/homework'
import type { ScheduleDay, Lesson } from '../models/schedule'
import type { ProviderResult, ScheduleProvider } from '../providers/types'

const schoolWeek: Lesson[] = [
  {
    id: 'biology',
    period: 1,
    subject: 'Biology',
    teacher: 'Ms. de Vries',
    room: 'B2.14',
    startTime: '08:30',
    endTime: '09:20',
    status: 'scheduled',
  },
  {
    id: 'dutch',
    period: 2,
    subject: 'Dutch',
    teacher: 'Mr. Bakker',
    room: 'A1.08',
    startTime: '09:20',
    endTime: '10:10',
    status: 'changed',
    note: 'Room changed from A1.03',
  },
  {
    id: 'mathematics',
    period: 3,
    subject: 'Mathematics',
    teacher: 'Mr. Jansen',
    room: 'C3.21',
    startTime: '10:30',
    endTime: '11:20',
    status: 'scheduled',
  },
  {
    id: 'english',
    period: 4,
    subject: 'English',
    teacher: 'Ms. Wilson',
    room: 'A2.06',
    startTime: '11:20',
    endTime: '12:10',
    status: 'cancelled',
    note: 'Teacher unavailable',
  },
  {
    id: 'history',
    period: 5,
    subject: 'History',
    teacher: 'Mr. Smit',
    room: 'B1.11',
    startTime: '12:50',
    endTime: '13:40',
    status: 'scheduled',
  },
  {
    id: 'physics',
    period: 6,
    subject: 'Physics',
    teacher: 'Ms. Visser',
    room: 'Science lab',
    startTime: '13:40',
    endTime: '14:30',
    status: 'scheduled',
  },
]

export const mockScheduleProvider: ScheduleProvider = {
  id: 'mock',
  capabilities: {
    homework: true,
    lessonDetails: true,
    liveSchedule: false,
    timetableRange: true,
    cancellation: true,
    replacement: true,
    versions: true,
    grades: false,
  },
  async getSchedule(date): Promise<ProviderResult<ScheduleDay>> {
    const weekday = new Date(`${date}T12:00:00`).getDay()
    await new Promise((resolve) => setTimeout(resolve, 280))

    const lessons = weekday === 1
      ? [
          ...schoolWeek,
          {
            id: 'art',
            period: 3,
            subject: 'Art',
            teacher: 'Ms. Van Dijk',
            room: 'E1.04',
            startTime: '10:30',
            endTime: '11:20',
            status: 'added' as const,
            note: 'Additional appointment',
            source: 'mock' as const,
          },
        ].sort((a, b) => a.startTime.localeCompare(b.startTime))
      : schoolWeek

    return { ok: true, data: {
      date,
      lessons: (weekday === 0 || weekday === 6 ? [] : lessons).map((lesson) => ({
        ...lesson,
        source: lesson.source ?? 'mock',
      })),
      freshness: 'fresh',
      lastSuccessfulUpdate: new Date().toISOString(),
      providerId: 'mock',
    } }
  },
  async getScheduleRange(startDate, endDate) {
    const dates: string[] = []
    const current = new Date(`${startDate}T12:00:00`)
    const end = new Date(`${endDate}T12:00:00`)

    while (current <= end) {
      dates.push([
        current.getFullYear(),
        String(current.getMonth() + 1).padStart(2, '0'),
        String(current.getDate()).padStart(2, '0'),
      ].join('-'))
      current.setDate(current.getDate() + 1)
    }

    const results = await Promise.all(dates.map((date) => mockScheduleProvider.getSchedule(date)))
    const failed = results.find((result) => !result.ok)
    if (failed && !failed.ok) return failed
    return {
      ok: true,
      data: results
        .filter((result): result is Extract<typeof result, { ok: true }> => result.ok)
        .map((result) => result.data),
    }
  },
  async getConnectionState() {
    return 'unavailable'
  },
  async getHomeworkRange(startDate, endDate): Promise<ProviderResult<HomeworkSnapshot>> {
    await new Promise((resolve) => setTimeout(resolve, 180))
    const start = new Date(`${startDate}T12:00:00`)
    const end = new Date(`${endDate}T12:00:00`)
    const assignments = []
    for (let index = 0; start <= end; index += 1, start.setDate(start.getDate() + 1)) {
      const weekday = start.getDay()
      if (weekday === 0 || weekday === 6) continue
      const date = [
        start.getFullYear(),
        String(start.getMonth() + 1).padStart(2, '0'),
        String(start.getDate()).padStart(2, '0'),
      ].join('-')
      if (weekday === 1 || weekday === 3 || weekday === 5) {
        assignments.push({
          id: `demo-homework-${date}`,
          providerId: 'mock' as const,
          accountId: 'demo-account',
          providerAssignmentId: `demo-assignment-${date}`,
          title: weekday === 1 ? 'Biology vocabulary' : weekday === 3 ? 'Dutch reading' : 'Physics exercises',
          description: 'Demo assignment with a provider-neutral deadline.',
          subject: weekday === 1 ? 'Biology' : weekday === 3 ? 'Dutch' : 'Physics',
          dueDate: date,
          dueAt: `${date}T16:00:00+01:00`,
          completed: false,
          completionSource: 'local' as const,
          updatedAt: new Date().toISOString(),
        })
      }
    }
    return {
      ok: true,
      data: {
        modelSchemaVersion: 1,
        snapshotId: `demo-homework-${startDate}-${endDate}`,
        providerId: 'mock',
        accountId: 'demo-account',
        startDate,
        endDate,
        fetchedAt: new Date().toISOString(),
        revision: `demo-homework-${startDate}-${endDate}-${assignments.length}`,
        completeness: 'full',
        warnings: [],
        assignments,
      },
    }
  },
}
