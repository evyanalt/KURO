import type { HomeworkSnapshot } from '../models/homework'
import type { GradeSnapshot } from '../models/schoolwork'
import type {
  ScheduleDay,
  ScheduleWarning,
  TimetableFreshness,
  TimetableSnapshot,
} from '../models/schedule'
import { TimetableCache } from './cache'
import type {
  ProviderError,
  ProviderResult,
  ScheduleProvider,
} from './types'

export interface RepositoryResult<T> {
  data?: T
  freshness: TimetableFreshness
  lastSuccessfulUpdate?: string
  error?: ProviderError
  warnings: ScheduleWarning[]
  partial: boolean
  source: 'network' | 'cache' | 'none'
}

export class TimetableRepository {
  constructor(
    private readonly provider: ScheduleProvider,
    private readonly cache = new TimetableCache(),
    private readonly accountId = 'demo-account',
  ) {}

  getCachedDay(date: string): RepositoryResult<ScheduleDay> {
    const record = this.cache.readDay(this.provider.id, this.accountId, date)
    if (!record) {
      return {
        freshness: 'unavailable',
        warnings: [],
        partial: false,
        source: 'none',
      }
    }
    const day = record.snapshot.days.find((item) => item.date === date)
    if (!day) {
      return {
        freshness: 'unavailable',
        warnings: [],
        partial: false,
        source: 'none',
      }
    }
    return {
      data: {
        ...day,
        freshness: record.freshness,
        syncStatus: 'pending',
        lastSuccessfulUpdate: record.lastSuccessfulUpdate,
        providerId: this.provider.id,
      },
      freshness: record.freshness,
      lastSuccessfulUpdate: record.lastSuccessfulUpdate,
      warnings: record.snapshot.warnings,
      partial: record.snapshot.completeness === 'partial',
      source: 'cache',
    }
  }

  async getDay(date: string): Promise<RepositoryResult<ScheduleDay>> {
    const cached = this.getCachedDay(date)
    if (cached.data && cached.freshness === 'fresh') return cached
    return this.refreshDay(date)
  }

  getCachedRange(startDate: string, endDate: string): RepositoryResult<ScheduleDay[]> {
    const cached = enumerateDates(startDate, endDate)
      .map((date) => this.getCachedDay(date))
      .filter((result) => result.data)

    if (cached.length === 0) {
      return {
        freshness: 'unavailable',
        warnings: [],
        partial: false,
        source: 'none',
      }
    }

    return {
      data: cached.map((result) => result.data!),
      freshness: cached.some((result) => result.freshness === 'stale') ? 'stale' : 'fresh',
      lastSuccessfulUpdate: cached
        .map((result) => result.lastSuccessfulUpdate)
        .filter((value): value is string => Boolean(value))
        .sort()
        .at(-1),
      warnings: mergeWarnings(cached.flatMap((result) => result.warnings)),
      partial: cached.some((result) => result.partial),
      source: 'cache',
    }
  }

  async refreshDay(date: string): Promise<RepositoryResult<ScheduleDay>> {
    const result = await this.provider.getSchedule(date)
    if (result.ok) {
      const now = new Date().toISOString()
      const day: ScheduleDay = {
        ...result.data,
        freshness: result.data.freshness ?? 'fresh',
        syncStatus: (result.data.freshness ?? 'fresh') === 'fresh' ? 'synced' : 'pending',
        lastSuccessfulUpdate: result.data.lastSuccessfulUpdate ?? now,
        providerId: this.provider.id,
      }
      const snapshot = this.createSnapshot(date, date, [day], now)
      this.cache.writeDay(snapshot)
      return {
        data: day,
        freshness: day.freshness ?? 'fresh',
        lastSuccessfulUpdate: day.lastSuccessfulUpdate,
        warnings: day.warnings ?? [],
        partial: day.partial ?? false,
        source: day.freshness === 'stale' ? 'cache' : 'network',
      }
    }
    return this.failedDayResult(date, result.error)
  }

  async getRange(startDate: string, endDate: string): Promise<RepositoryResult<ScheduleDay[]>> {
    const dates = enumerateDates(startDate, endDate)
    const cached = dates.map((date) => this.getCachedDay(date))
    if (
      cached.length > 0
      && cached.every((result) => result.data && result.freshness === 'fresh')
    ) {
      return {
        data: cached.map((result) => result.data!),
        freshness: 'fresh',
        lastSuccessfulUpdate: cached
          .map((result) => result.lastSuccessfulUpdate)
          .filter((value): value is string => Boolean(value))
          .sort()
          .at(-1),
        warnings: mergeWarnings(cached.flatMap((result) => result.warnings)),
        partial: cached.some((result) => result.partial),
        source: 'cache',
      }
    }
    return this.refreshRange(startDate, endDate)
  }

  async refreshRange(startDate: string, endDate: string): Promise<RepositoryResult<ScheduleDay[]>> {
    if (this.provider.getScheduleRange) {
      const result = await this.provider.getScheduleRange(startDate, endDate)
      if (result.ok) {
        const now = new Date().toISOString()
        const days = result.data.map((day) => {
          const freshness = day.freshness ?? 'fresh'
          return {
            ...day,
            freshness,
            syncStatus: freshness === 'fresh' ? 'synced' as const : 'pending' as const,
            lastSuccessfulUpdate: day.lastSuccessfulUpdate ?? now,
            providerId: this.provider.id,
          }
        })
        const snapshot = this.createSnapshot(startDate, endDate, days, now)
        this.cache.writeDay(snapshot)
        const freshness = days.some((day) => day.freshness === 'stale') ? 'stale' : 'fresh'
        return {
          data: days,
          freshness,
          lastSuccessfulUpdate: days
            .map((day) => day.lastSuccessfulUpdate)
            .filter((value): value is string => Boolean(value))
            .sort()
            .at(-1),
          warnings: mergeWarnings(days.flatMap((day) => day.warnings ?? [])),
          partial: days.some((day) => day.partial),
          source: freshness === 'stale' ? 'cache' : 'network',
        }
      }
      return this.failedRangeResult(startDate, endDate, result.error)
    }

    const results = await Promise.all(
      enumerateDates(startDate, endDate).map((date) => this.refreshDay(date)),
    )
    const data = results
      .filter((result) => result.data)
      .map((result) => result.data!)
    const errors = results
      .filter((result) => result.error)
      .map((result) => result.error!)
    if (data.length === 0) {
      return {
        freshness: 'unavailable',
        error: errors[0],
        warnings: [],
        partial: false,
        source: 'none',
      }
    }
    return {
      data,
      freshness: 'stale',
      lastSuccessfulUpdate: results
        .map((result) => result.lastSuccessfulUpdate)
        .filter((value): value is string => Boolean(value))
        .sort()
        .at(-1),
      warnings: mergeWarnings(results.flatMap((result) => result.warnings)),
      partial: results.some((result) => result.partial),
      source: 'network',
    }
  }

  async getHomework(startDate: string, endDate: string):
    Promise<RepositoryResult<HomeworkSnapshot>> {
    const cached = this.cache.readHomework(
      this.provider.id,
      this.accountId,
      startDate,
      endDate,
    )
    if (cached && this.isHomeworkFresh(cached)) {
      return this.homeworkCacheResult(cached, 'fresh')
    }
    return this.refreshHomework(startDate, endDate)
  }

  async refreshHomework(startDate: string, endDate: string):
    Promise<RepositoryResult<HomeworkSnapshot>> {
    if (!this.provider.getHomeworkRange) {
      return {
        freshness: 'unavailable',
        error: {
          code: 'UNAVAILABLE',
          message: 'This provider does not expose homework data.',
        },
        warnings: [],
        partial: false,
        source: 'none',
      }
    }
    const result: ProviderResult<HomeworkSnapshot> =
      await this.provider.getHomeworkRange(startDate, endDate)
    if (result.ok) {
      this.cache.writeHomework(result.data)
      const fetchedAt = Date.parse(result.data.fetchedAt)
      const freshness: TimetableFreshness = Number.isFinite(fetchedAt)
        && Date.now() - fetchedAt < 5 * 60 * 1000
        ? 'fresh'
        : 'stale'
      return {
        data: result.data,
        freshness,
        lastSuccessfulUpdate: result.data.fetchedAt,
        warnings: result.data.warnings,
        partial: result.data.completeness === 'partial',
        source: freshness === 'stale' ? 'cache' : 'network',
      }
    }
    const cached = this.cache.readHomework(
      this.provider.id,
      this.accountId,
      startDate,
      endDate,
    )
    if (cached) {
      return {
        ...this.homeworkCacheResult(cached, 'stale'),
        error: result.error,
      }
    }
    return {
      freshness: 'unavailable',
      error: result.error,
      warnings: [],
      partial: false,
      source: 'none',
    }
  }

  async getGrades(): Promise<RepositoryResult<GradeSnapshot>> {
    const cached = this.cache.readGrades(this.provider.id, this.accountId)
    if (cached && this.isGradesFresh(cached)) return this.gradesCacheResult(cached, 'fresh')
    return this.refreshGrades()
  }

  async refreshGrades(): Promise<RepositoryResult<GradeSnapshot>> {
    if (!this.provider.getGrades) {
      return {
        freshness: 'unavailable',
        error: {
          code: 'UNAVAILABLE',
          message: 'This provider does not expose grades.',
        },
        warnings: [],
        partial: false,
        source: 'none',
      }
    }
    const result = await this.provider.getGrades()
    if (result.ok) {
      this.cache.writeGrades(result.data)
      const freshness: TimetableFreshness = this.isGradesFresh(result.data) ? 'fresh' : 'stale'
      return {
        data: result.data,
        freshness,
        lastSuccessfulUpdate: result.data.fetchedAt,
        warnings: result.data.warnings,
        partial: result.data.completeness === 'partial',
        source: freshness === 'stale' ? 'cache' : 'network',
      }
    }
    const cached = this.cache.readGrades(this.provider.id, this.accountId)
    if (cached) {
      return {
        ...this.gradesCacheResult(cached, 'stale'),
        error: result.error,
      }
    }
    return {
      freshness: 'unavailable',
      error: result.error,
      warnings: [],
      partial: false,
      source: 'none',
    }
  }

  private isGradesFresh(snapshot: GradeSnapshot): boolean {
    const fetchedAt = Date.parse(snapshot.fetchedAt)
    return Number.isFinite(fetchedAt) && Date.now() - fetchedAt < 5 * 60 * 1000
  }

  private gradesCacheResult(
    snapshot: GradeSnapshot,
    freshness: TimetableFreshness,
  ): RepositoryResult<GradeSnapshot> {
    return {
      data: snapshot,
      freshness,
      lastSuccessfulUpdate: snapshot.fetchedAt,
      warnings: snapshot.warnings,
      partial: snapshot.completeness === 'partial',
      source: 'cache',
    }
  }

  private isHomeworkFresh(snapshot: HomeworkSnapshot): boolean {
    const fetchedAt = Date.parse(snapshot.fetchedAt)
    return Number.isFinite(fetchedAt) && Date.now() - fetchedAt < 5 * 60 * 1000
  }

  private homeworkCacheResult(
    snapshot: HomeworkSnapshot,
    freshness: TimetableFreshness,
  ): RepositoryResult<HomeworkSnapshot> {
    return {
      data: snapshot,
      freshness,
      lastSuccessfulUpdate: snapshot.fetchedAt,
      warnings: snapshot.warnings,
      partial: snapshot.completeness === 'partial',
      source: 'cache',
    }
  }

  private failedDayResult(date: string, error: ProviderError): RepositoryResult<ScheduleDay> {
    const cached = this.getCachedDay(date)
    if (cached.data) {
      return {
        ...cached,
        freshness: 'stale',
        error,
        data: { ...cached.data, freshness: 'stale' },
        source: 'cache',
      }
    }
    return {
      freshness: 'unavailable',
      error,
      warnings: [],
      partial: false,
      source: 'none',
    }
  }

  private failedRangeResult(
    startDate: string,
    endDate: string,
    error: ProviderError,
  ): RepositoryResult<ScheduleDay[]> {
    const dates = enumerateDates(startDate, endDate)
    const cached = dates
      .map((date) => this.getCachedDay(date))
      .filter((result) => result.data)
    if (cached.length > 0) {
      return {
        data: cached.map((result) => ({ ...result.data!, freshness: 'stale' as const })),
        freshness: 'stale',
        lastSuccessfulUpdate: cached
          .map((result) => result.lastSuccessfulUpdate)
          .filter((value): value is string => Boolean(value))
          .sort()
          .at(-1),
        error,
        warnings: mergeWarnings(cached.flatMap((result) => result.warnings)),
        partial: cached.some((result) => result.partial),
        source: 'cache',
      }
    }
    return {
      freshness: 'unavailable',
      error,
      warnings: [],
      partial: false,
      source: 'none',
    }
  }

  private createSnapshot(
    startDate: string,
    endDate: string,
    days: ScheduleDay[],
    now: string,
  ): TimetableSnapshot {
    return {
      modelSchemaVersion: 1,
      snapshotId: `${this.provider.id}-${this.accountId}-${startDate}-${endDate}-${now}`,
      providerId: this.provider.id,
      accountId: this.accountId,
      startDate,
      endDate,
      fetchedAt: now,
      revision: `${startDate}-${endDate}-${JSON.stringify(days)}`,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      completeness: days.some((day) => day.partial) ? 'partial' : 'full',
      warnings: mergeWarnings(days.flatMap((day) => day.warnings ?? [])),
      days,
    }
  }
}

export function enumerateDates(startDate: string, endDate: string): string[] {
  const start = new Date(`${startDate}T12:00:00`)
  const end = new Date(`${endDate}T12:00:00`)
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start > end) {
    return []
  }
  const dates: string[] = []
  while (start <= end) {
    const date = [
      start.getFullYear(),
      String(start.getMonth() + 1).padStart(2, '0'),
      String(start.getDate()).padStart(2, '0'),
    ].join('-')
    dates.push(date)
    start.setDate(start.getDate() + 1)
  }
  return dates
}

function mergeWarnings(warnings: ScheduleWarning[]): ScheduleWarning[] {
  const unique = new Map<string, ScheduleWarning>()
  for (const warning of warnings) {
    unique.set(`${warning.code}:${warning.section}:${warning.message}`, warning)
  }
  return [...unique.values()]
}
