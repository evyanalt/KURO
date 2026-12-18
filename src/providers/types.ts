import type { ScheduleDay } from '../models/schedule'

export interface ScheduleProvider {
  getSchedule(date: string): Promise<ScheduleDay>
}
