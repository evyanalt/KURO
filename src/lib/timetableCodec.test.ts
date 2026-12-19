import { describe, expect, it } from 'vitest'
import type { HomeworkSnapshot } from '../models/homework'
import type { TimetableSnapshot } from '../models/schedule'
import {
  deserializeHomeworkSnapshot,
  deserializeTimetableSnapshot,
  serializeHomeworkSnapshot,
  serializeTimetableSnapshot,
} from './timetableCodec'

describe('timetable codec', () => {
  it('serializes and restores optional lesson fields', () => {
    const snapshot: TimetableSnapshot = {
      modelSchemaVersion: 1,
      snapshotId: 'snapshot-1',
      providerId: 'somtoday',
      accountId: 'account-1',
      startDate: '2026-12-21',
      endDate: '2026-12-21',
      fetchedAt: '2026-12-19T12:00:00.000Z',
      revision: 'revision-1',
      timezone: 'Europe/Amsterdam',
      completeness: 'full',
      warnings: [],
      days: [{
        date: '2026-12-21',
        lessons: [{
          id: 'lesson-1',
          period: 2,
          subject: 'Dutch',
          teacher: '',
          room: '',
          startTime: '09:20',
          endTime: '10:10',
          status: 'changed',
          note: 'Room changed',
          startAt: '2026-12-21T09:20:00+01:00',
          endAt: '2026-12-21T10:10:00+01:00',
          timezone: 'Europe/Amsterdam',
        }],
      }],
    }

    expect(deserializeTimetableSnapshot(serializeTimetableSnapshot(snapshot))).toEqual(snapshot)
  })

  it('rejects unsupported or malformed timetable snapshots', () => {
    expect(() => deserializeTimetableSnapshot('{"modelSchemaVersion":2}'))
      .toThrow('Unsupported or invalid timetable snapshot')
  })

  it('accepts native lessons with unavailable optional subject and teacher fields', () => {
    const snapshot: TimetableSnapshot = {
      modelSchemaVersion: 1,
      snapshotId: 'native-snapshot',
      providerId: 'somtoday',
      accountId: 'account-1',
      startDate: '2026-12-21',
      endDate: '2026-12-21',
      fetchedAt: '2026-12-19T12:00:00.000Z',
      revision: 'revision-1',
      timezone: 'Europe/Amsterdam',
      completeness: 'full',
      warnings: [],
      days: [{
        date: '2026-12-21',
        lessons: [{
          id: 'lesson-1',
          startTime: '09:20',
          endTime: '10:10',
          status: 'scheduled',
        }],
      }],
    }

    expect(deserializeTimetableSnapshot(serializeTimetableSnapshot(snapshot))).toEqual(snapshot)
  })

  it('serializes homework with optional deadline fields', () => {
    const snapshot: HomeworkSnapshot = {
      modelSchemaVersion: 1,
      snapshotId: 'homework-1',
      providerId: 'zermelo',
      accountId: 'account-2',
      startDate: '2026-12-21',
      endDate: '2026-12-25',
      fetchedAt: '2026-12-19T12:00:00.000Z',
      revision: 'homework-revision',
      completeness: 'partial',
      warnings: [{
        code: 'PARTIAL_DATA',
        section: 'homework',
        message: 'One resource could not be loaded.',
      }],
      assignments: [{
        id: 'homework-a',
        providerId: 'zermelo',
        accountId: 'account-2',
        title: 'Reading',
        completed: false,
        completionSource: 'provider',
        updatedAt: '2026-12-19T12:00:00.000Z',
      }],
    }

    expect(deserializeHomeworkSnapshot(serializeHomeworkSnapshot(snapshot))).toEqual(snapshot)
  })
})
