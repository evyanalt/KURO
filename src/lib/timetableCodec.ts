import type { HomeworkAssignment, HomeworkSnapshot } from '../models/homework'
import type { Lesson, ScheduleDay, TimetableSnapshot } from '../models/schedule'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isString(value: unknown): value is string {
  return typeof value === 'string'
}

function isLesson(value: unknown): value is Lesson {
  if (!isRecord(value)) return false
  return isString(value.id)
    && isString(value.startTime)
    && isString(value.endTime)
    && (value.period === undefined || value.period === null || typeof value.period === 'number')
    && (value.subject === undefined || value.subject === null || isString(value.subject))
    && (value.teacher === undefined || value.teacher === null || isString(value.teacher))
    && (value.room === undefined || value.room === null || isString(value.room))
    && ['scheduled', 'changed', 'cancelled', 'added', 'moved'].includes(String(value.status))
}

function isScheduleDay(value: unknown): value is ScheduleDay {
  if (!isRecord(value) || !isString(value.date) || !Array.isArray(value.lessons)) return false
  return value.lessons.every(isLesson)
}

export function serializeTimetableSnapshot(snapshot: TimetableSnapshot): string {
  return JSON.stringify(snapshot)
}

export function deserializeTimetableSnapshot(value: string): TimetableSnapshot {
  const parsed: unknown = JSON.parse(value)
  if (!isRecord(parsed)) throw new Error('Timetable snapshot must be an object')
  if (
    parsed.modelSchemaVersion !== 1
    || !isString(parsed.snapshotId)
    || !isString(parsed.providerId)
    || !isString(parsed.accountId)
    || !isString(parsed.startDate)
    || !isString(parsed.endDate)
    || !isString(parsed.fetchedAt)
    || !isString(parsed.revision)
    || !isString(parsed.timezone)
    || !['full', 'partial'].includes(String(parsed.completeness))
    || !Array.isArray(parsed.warnings)
    || !Array.isArray(parsed.days)
    || !parsed.days.every(isScheduleDay)
  ) {
    throw new Error('Unsupported or invalid timetable snapshot')
  }
  return parsed as unknown as TimetableSnapshot
}

export function serializeHomeworkSnapshot(snapshot: HomeworkSnapshot): string {
  return JSON.stringify(snapshot)
}

function isHomeworkAssignment(value: unknown): value is HomeworkAssignment {
  if (!isRecord(value)) return false
  return isString(value.id)
    && isString(value.providerId)
    && isString(value.accountId)
    && isString(value.title)
    && (value.completed === undefined || value.completed === null || typeof value.completed === 'boolean')
    && ['provider', 'local'].includes(String(value.completionSource))
    && isString(value.updatedAt)
}

export function deserializeHomeworkSnapshot(value: string): HomeworkSnapshot {
  const parsed: unknown = JSON.parse(value)
  if (!isRecord(parsed)) throw new Error('Homework snapshot must be an object')
  if (
    parsed.modelSchemaVersion !== 1
    || !isString(parsed.snapshotId)
    || !isString(parsed.providerId)
    || !isString(parsed.accountId)
    || !isString(parsed.startDate)
    || !isString(parsed.endDate)
    || !isString(parsed.fetchedAt)
    || !isString(parsed.revision)
    || !['full', 'partial'].includes(String(parsed.completeness))
    || !Array.isArray(parsed.warnings)
    || !Array.isArray(parsed.assignments)
    || !parsed.assignments.every(isHomeworkAssignment)
  ) {
    throw new Error('Unsupported or invalid homework snapshot')
  }
  return parsed as unknown as HomeworkSnapshot
}
