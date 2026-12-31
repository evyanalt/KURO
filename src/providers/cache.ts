import type { HomeworkSnapshot } from '../models/homework'
import type { GradeSnapshot } from '../models/schoolwork'
import type {
  ScheduleSource,
  TimetableFreshness,
  TimetableSnapshot,
} from '../models/schedule'

export interface CacheStorage {
  readonly length: number
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
  key?(index: number): string | null
}

export interface TimetableCacheRecord {
  snapshot: TimetableSnapshot
  freshness: TimetableFreshness
  lastSuccessfulUpdate: string
}

interface CacheConfig {
  schemaVersion: number
  freshForMilliseconds: number
  staleForMilliseconds: number
}

const defaultConfig: CacheConfig = {
  schemaVersion: 1,
  freshForMilliseconds: 5 * 60 * 1000,
  staleForMilliseconds: 24 * 60 * 60 * 1000,
}

function getStorage(storage?: CacheStorage): CacheStorage | undefined {
  if (storage) return storage
  if (typeof window === 'undefined') return undefined
  return window.localStorage
}

export class TimetableCache {
  private readonly storage?: CacheStorage
  private readonly config: CacheConfig

  constructor(storage?: CacheStorage | null, config: Partial<CacheConfig> = {}) {
    this.storage = storage === null ? undefined : getStorage(storage)
    this.config = { ...defaultConfig, ...config }
  }

  private dayKey(providerId: ScheduleSource, accountId: string, date: string) {
    return `kuro:day:${this.config.schemaVersion}:${providerId}:${accountId}:${date}`
  }

  private homeworkKey(providerId: ScheduleSource, accountId: string, startDate: string, endDate: string) {
    return `kuro:homework:${this.config.schemaVersion}:${providerId}:${accountId}:${startDate}:${endDate}`
  }

  private gradesKey(providerId: ScheduleSource, accountId: string) {
    return `kuro:grades:${this.config.schemaVersion}:${providerId}:${accountId}:all`
  }

  readDay(providerId: ScheduleSource, accountId: string, date: string, now = Date.now()):
    TimetableCacheRecord | undefined {
    if (!this.storage) return undefined
    const raw = this.storage.getItem(this.dayKey(providerId, accountId, date))
    if (!raw) return undefined

    try {
      const record = JSON.parse(raw) as TimetableCacheRecord
      if (
        record.snapshot?.modelSchemaVersion !== 1
        || record.snapshot.providerId !== providerId
        || record.snapshot.accountId !== accountId
        || record.snapshot.days.some((day) => day.date !== date)
      ) return undefined

      const fetchedAt = Date.parse(record.snapshot.fetchedAt)
      if (!Number.isFinite(fetchedAt)) return undefined
      const age = Math.max(0, now - fetchedAt)
      const freshness: TimetableFreshness =
        age <= this.config.freshForMilliseconds
          ? 'fresh'
          : age <= this.config.staleForMilliseconds
            ? 'stale'
            : 'unavailable'

      return { ...record, freshness }
    } catch {
      return undefined
    }
  }

  writeDay(snapshot: TimetableSnapshot, now = Date.now()) {
    if (!this.storage) return
    for (const day of snapshot.days) {
      const freshness = day.freshness ?? 'fresh'
      const lastSuccessfulUpdate =
        day.lastSuccessfulUpdate ?? (freshness === 'fresh' ? new Date(now).toISOString() : snapshot.fetchedAt)
      const record: TimetableCacheRecord = {
        snapshot: {
          ...snapshot,
          startDate: day.date,
          endDate: day.date,
          days: [day],
          fetchedAt: lastSuccessfulUpdate,
        },
        freshness,
        lastSuccessfulUpdate,
      }
      this.storage.setItem(
        this.dayKey(snapshot.providerId, snapshot.accountId, day.date),
        JSON.stringify(record),
      )
    }
  }

  writeHomework(snapshot: HomeworkSnapshot) {
    if (!this.storage) return
    this.storage.setItem(
      this.homeworkKey(
        snapshot.providerId,
        snapshot.accountId,
        snapshot.startDate,
        snapshot.endDate,
      ),
      JSON.stringify(snapshot),
    )
  }

  readHomework(
    providerId: ScheduleSource,
    accountId: string,
    startDate: string,
    endDate: string,
  ): HomeworkSnapshot | undefined {
    if (!this.storage) return undefined
    const raw = this.storage.getItem(this.homeworkKey(providerId, accountId, startDate, endDate))
    if (!raw) return undefined
    try {
      const snapshot = JSON.parse(raw) as HomeworkSnapshot
      if (
        snapshot.modelSchemaVersion !== 1
        || snapshot.providerId !== providerId
        || snapshot.accountId !== accountId
      ) return undefined
      return snapshot
    } catch {
      return undefined
    }
  }

  writeGrades(snapshot: GradeSnapshot) {
    if (!this.storage) return
    this.storage.setItem(
      this.gradesKey(snapshot.providerId, snapshot.accountId),
      JSON.stringify(snapshot),
    )
  }

  readGrades(providerId: ScheduleSource, accountId: string): GradeSnapshot | undefined {
    if (!this.storage) return undefined
    const raw = this.storage.getItem(this.gradesKey(providerId, accountId))
    if (!raw) return undefined
    try {
      const snapshot = JSON.parse(raw) as GradeSnapshot
      if (
        snapshot.modelSchemaVersion !== 1
        || snapshot.providerId !== providerId
        || snapshot.accountId !== accountId
        || !Array.isArray(snapshot.grades)
      ) return undefined
      return snapshot
    } catch {
      return undefined
    }
  }

  clearAccount(providerId: ScheduleSource, accountId: string) {
    if (!this.storage) return
    const prefix = `kuro:`
    const keys: string[] = []
    for (let index = 0; index < this.storage.length; index += 1) {
      const key = this.storage.key?.(index)
      if (key) keys.push(key)
    }
    for (const key of keys) {
      if (key.startsWith(prefix) && key.includes(`:${providerId}:${accountId}:`)) {
        this.storage.removeItem(key)
      }
    }
  }
}
