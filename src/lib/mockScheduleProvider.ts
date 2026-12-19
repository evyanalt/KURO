import type { ScheduleDay, Lesson } from '../models/schedule'
import type { ScheduleProvider } from '../providers/types'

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
    homework: false,
    lessonDetails: true,
    liveSchedule: false,
  },
  async getSchedule(date): Promise<ScheduleDay> {
    const weekday = new Date(`${date}T12:00:00`).getDay()
    await new Promise((resolve) => window.setTimeout(resolve, 280))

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

    return {
      date,
      lessons: (weekday === 0 || weekday === 6 ? [] : lessons).map((lesson) => ({
        ...lesson,
        source: lesson.source ?? 'mock',
      })),
    }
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

    return Promise.all(dates.map((date) => mockScheduleProvider.getSchedule(date)))
  },
  async getConnectionState() {
    return 'unavailable'
  },
}
