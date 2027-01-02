import { describe, expect, it } from 'vitest'
import type { HomeworkSnapshot } from '../models/homework'
import type { GradeSnapshot } from '../models/schoolwork'
import type { ScheduleDay, ScheduleWarning } from '../models/schedule'
import { TimetableCache } from './cache'
import type { CacheStorage } from './cache'
import { TimetableRepository } from './repository'
import type { ProviderResult, ScheduleProvider } from './types'

class MemoryStorage implements CacheStorage {
  private readonly values = new Map<string, string>()
  get length() {
    return this.values.size
  }

  getItem(key: string) {
    return this.values.get(key) ?? null
  }
  setItem(key: string, value: string) {
    this.values.set(key, value)
  }
  removeItem(key: string) {
    this.values.delete(key)
  }
  key(index: number) {
    return [...this.values.keys()][index] ?? null
  }
}

function scheduleDay(date: string, warnings: ScheduleWarning[] = [], partial = false): ScheduleDay {
  return {
    date,
    partial,
    warnings,
    lessons: [{
      id: 'biology',
      period: 1,
      subject: 'Biology',
      teacher: 'Ms. de Vries',
      room: 'B2.14',
      startTime: '08:30',
      endTime: '09:20',
      status: 'scheduled',
      source: 'mock',
    }],
  }
}

function homeworkSnapshot(fetchedAt: string): HomeworkSnapshot {
  return {
    modelSchemaVersion: 1,
    snapshotId: 'mock-homework',
    providerId: 'mock',
    accountId: 'demo-account',
    startDate: '2026-12-21',
    endDate: '2026-12-25',
    fetchedAt,
    revision: 'mock',
    completeness: 'full',
    warnings: [],
    assignments: [],
  }
}

function gradeSnapshot(fetchedAt: string): GradeSnapshot {
  return {
    modelSchemaVersion: 1,
    snapshotId: 'somtoday-grades',
    providerId: 'somtoday',
    accountId: 'somtoday-account',
    fetchedAt,
    completeness: 'full',
    warnings: [],
    grades: [{
      id: 'somtoday:somtoday-account:1',
      subject: 'Biology',
      title: 'Test',
      score: 8,
      maxScore: 10,
      weight: 1,
      date: '2026-12-21',
      source: 'somtoday',
      providerId: '1',
    }],
  }
}

function provider(overrides: Partial<ScheduleProvider> = {}): ScheduleProvider {
  return {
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
      return { ok: true, data: scheduleDay(date) }
    },
    async getScheduleRange(startDate, endDate): Promise<ProviderResult<ScheduleDay[]>> {
      return { ok: true, data: [scheduleDay(startDate), scheduleDay(endDate)] }
    },
    async getConnectionState() {
      return 'connected'
    },
    ...overrides,
  }
}

describe('timetable repository', () => {
  it('returns fresh network data and stores a per-day cache', async () => {
    const storage = new MemoryStorage()
    const cache = new TimetableCache(storage, { freshForMilliseconds: 60_000 })
    const repository = new TimetableRepository(provider(), cache)

    const result = await repository.getDay('2026-12-21')
    expect(result.source).toBe('network')
    expect(result.freshness).toBe('fresh')
    expect(result.data?.lessons[0].subject).toBe('Biology')

    const cached = repository.getCachedDay('2026-12-21')
    expect(cached.source).toBe('cache')
    expect(cached.freshness).toBe('fresh')
  })

  it('exposes cached ranges immediately as pending and marks a successful refresh synced', async () => {
    const cache = new TimetableCache(new MemoryStorage())
    const initial = new TimetableRepository(provider(), cache)
    await initial.refreshRange('2026-12-21', '2026-12-21')

    let requestCount = 0
    const repository = new TimetableRepository(provider({
      async getScheduleRange(startDate, endDate): Promise<ProviderResult<ScheduleDay[]>> {
        requestCount += 1
        return { ok: true, data: [scheduleDay(startDate), scheduleDay(endDate)] }
      },
    }), cache)

    const cached = repository.getCachedRange('2026-12-21', '2026-12-21')
    expect(requestCount).toBe(0)
    expect(cached.data?.[0].syncStatus).toBe('pending')

    const refreshed = await repository.refreshRange('2026-12-21', '2026-12-21')
    expect(requestCount).toBe(1)
    expect(refreshed.data?.[0].syncStatus).toBe('synced')
  })

  it('returns cached timetable data as stale after provider failure', async () => {
    const storage = new MemoryStorage()
    const cache = new TimetableCache(storage)
    const initial = new TimetableRepository(provider(), cache)
    await initial.refreshDay('2026-12-21')

    const failed = new TimetableRepository(provider({
      async getSchedule(): Promise<ProviderResult<ScheduleDay>> {
        return {
          ok: false,
          error: { code: 'NETWORK', message: 'No network connection' },
        }
      },
    }), cache)
    const result = await failed.refreshDay('2026-12-21')

    expect(result.source).toBe('cache')
    expect(result.freshness).toBe('stale')
    expect(result.data?.syncStatus).toBe('pending')
    expect(result.data?.lessons).toHaveLength(1)
    expect(result.error?.code).toBe('NETWORK')
  })

  it('preserves provider cache freshness instead of marking stale data fresh', async () => {
    const storage = new MemoryStorage()
    const cache = new TimetableCache(storage)
    const lastUpdate = new Date(Date.now() - 10 * 60 * 1000).toISOString()
    const repository = new TimetableRepository(provider({
      async getSchedule(date): Promise<ProviderResult<ScheduleDay>> {
        return {
          ok: true,
          data: {
            ...scheduleDay(date),
            freshness: 'stale',
            lastSuccessfulUpdate: lastUpdate,
          },
        }
      },
    }), cache)

    const result = await repository.refreshDay('2026-12-21')

    expect(result.freshness).toBe('stale')
    expect(result.source).toBe('cache')
    expect(result.lastSuccessfulUpdate).toBe(lastUpdate)
    expect(repository.getCachedDay('2026-12-21').freshness).toBe('stale')
  })

  it('reports partial timetable success separately from homework failure', async () => {
    const storage = new MemoryStorage()
    const cache = new TimetableCache(storage)
    const partialWarning: ScheduleWarning = {
      code: 'PARTIAL_DATA',
      section: 'timetable',
      message: 'Some timetable resources could not be loaded.',
    }
    const repository = new TimetableRepository(provider({
      async getScheduleRange(): Promise<ProviderResult<ScheduleDay[]>> {
        return {
          ok: true,
          data: [scheduleDay('2026-12-21', [partialWarning], true)],
        }
      },
      async getHomeworkRange(): Promise<ProviderResult<HomeworkSnapshot>> {
        return {
          ok: false,
          error: { code: 'NETWORK', message: 'Homework endpoint unavailable' },
        }
      },
    }), cache)

    const timetable = await repository.refreshRange('2026-12-21', '2026-12-21')
    const homework = await repository.refreshHomework('2026-12-21', '2026-12-25')

    expect(timetable.partial).toBe(true)
    expect(timetable.data).toHaveLength(1)
    expect(homework.freshness).toBe('unavailable')
    expect(homework.error?.code).toBe('NETWORK')
  })

  it('refreshes stale homework and keeps its cached copy when the provider is offline', async () => {
    const cache = new TimetableCache(new MemoryStorage())
    cache.writeHomework(homeworkSnapshot(new Date(Date.now() - 10 * 60 * 1000).toISOString()))
    let requestCount = 0
    const repository = new TimetableRepository(provider({
      async getHomeworkRange(): Promise<ProviderResult<HomeworkSnapshot>> {
        requestCount += 1
        return {
          ok: false,
          error: { code: 'NETWORK', message: 'No network connection' },
        }
      },
    }), cache)

    const result = await repository.getHomework('2026-12-21', '2026-12-25')

    expect(requestCount).toBe(1)
    expect(result.data?.snapshotId).toBe('mock-homework')
    expect(result.freshness).toBe('stale')
    expect(result.error?.code).toBe('NETWORK')
  })

  it('uses a fresh grade cache and falls back to stale grades on refresh failure', async () => {
    const cache = new TimetableCache(new MemoryStorage())
    cache.writeGrades(gradeSnapshot(new Date().toISOString()))
    let requestCount = 0
    const gradeProvider: ScheduleProvider = {
      ...provider(),
      id: 'somtoday',
      async getGrades(): Promise<ProviderResult<GradeSnapshot>> {
        requestCount += 1
        return {
          ok: false,
          error: { code: 'NETWORK', message: 'No network connection' },
        }
      },
    }
    const repository = new TimetableRepository(gradeProvider, cache, 'somtoday-account')

    const fresh = await repository.getGrades()
    expect(fresh.data?.grades).toHaveLength(1)
    expect(fresh.freshness).toBe('fresh')
    expect(requestCount).toBe(0)

    cache.writeGrades(gradeSnapshot(new Date(Date.now() - 10 * 60 * 1000).toISOString()))
    const stale = await repository.refreshGrades()
    expect(stale.data?.snapshotId).toBe('somtoday-grades')
    expect(stale.freshness).toBe('stale')
    expect(stale.error?.code).toBe('NETWORK')
    expect(requestCount).toBe(1)
  })

  it('unavailable data stays unavailable without a cache or provider failure', async () => {
    const repository = new TimetableRepository(provider({
      async getSchedule(): Promise<ProviderResult<ScheduleDay>> {
        return {
          ok: false,
          error: { code: 'UNAVAILABLE', message: 'Provider unavailable' },
        }
      },
    }), new TimetableCache(new MemoryStorage()))

    const result = await repository.getDay('2026-12-21')
    expect(result.source).toBe('none')
    expect(result.freshness).toBe('unavailable')
    expect(result.data).toBeUndefined()
  })

  it('clears cached data for only the selected provider account', async () => {
    const storage = new MemoryStorage()
    const cache = new TimetableCache(storage)
    const repository = new TimetableRepository(provider(), cache, 'account-a')
    await repository.refreshDay('2026-12-21')

    expect(repository.getCachedDay('2026-12-21').data).toBeDefined()
    cache.clearAccount('mock', 'account-a')
    expect(repository.getCachedDay('2026-12-21').data).toBeUndefined()
  })
})
