export type LessonStatus = 'scheduled' | 'changed' | 'cancelled'

export interface Lesson {
  id: string
  period: number
  subject: string
  teacher: string
  room: string
  startTime: string
  endTime: string
  status: LessonStatus
  note?: string
}

export interface ScheduleDay {
  date: string
  lessons: Lesson[]
}
