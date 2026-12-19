export type LessonStatus = 'scheduled' | 'changed' | 'cancelled' | 'added'
export type ScheduleSource = 'somtoday' | 'zermelo' | 'mock'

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
  subjects?: string[]
  teachers?: string[]
  rooms?: string[]
  groups?: string[]
  source?: ScheduleSource
  providerId?: string
}

export interface ScheduleDay {
  date: string
  lessons: Lesson[]
}
