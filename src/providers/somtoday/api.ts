import type { HomeworkAssignment, HomeworkSnapshot } from '../../models/homework'
import type { GradeSnapshot } from '../../models/schoolwork'
import type { ScheduleDay, ScheduleWarning } from '../../models/schedule'
import type { ProviderError, ProviderResult } from '../types'
import { SomtodayAuth, validateSomtodayApiBase } from './auth'
import {
  parseSomtodayHomework,
  parseSomtodayGrades,
  parseSomtodayTimetable,
  partialWarning,
} from './parser'
import type {
  SomtodayCredentialStore,
  SomtodayCredentials,
  SomtodayItemsResponse,
} from './types'

export interface SomtodayApiOptions {
  credentialStore: SomtodayCredentialStore
  auth: SomtodayAuth
  accountId: string
  fetchImpl?: typeof fetch
  pageSize?: number
  maxPages?: number
  maxRangeDays?: number
  timezone?: string
}

interface PagedItems {
  items: unknown[]
  nextOffset?: number
}

type HomeworkPageCursor = NonNullable<HomeworkSnapshot['nextPage']>

function providerError(
  code: ProviderError['code'],
  message: string,
  status?: number,
): ProviderError {
  return {
    code,
    message,
    providerStatus: status,
  }
}

export class SomtodayApiClient {
  private readonly credentialStore: SomtodayCredentialStore
  private readonly auth: SomtodayAuth
  private readonly accountId: string
  private readonly fetchImpl: typeof fetch
  private readonly pageSize: number
  private readonly maxPages: number
  private readonly maxRangeDays: number
  private readonly timezone: string

  constructor(options: SomtodayApiOptions) {
    this.credentialStore = options.credentialStore
    this.auth = options.auth
    this.accountId = options.accountId
    this.fetchImpl = options.fetchImpl ?? fetch
    this.pageSize = options.pageSize ?? 100
    this.maxPages = options.maxPages ?? 20
    this.maxRangeDays = options.maxRangeDays ?? 31
    this.timezone = options.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone
  }

  private async credentials(): Promise<SomtodayCredentials | undefined> {
    return this.credentialStore.get(this.accountId)
  }

  private async getApiBase(): Promise<string> {
    const credentials = await this.credentials()
    if (!credentials) throw new Error('Somtoday is not connected.')
    return validateSomtodayApiBase(credentials.apiBaseUrl)
  }

  private async paged(
    path: string,
    params: URLSearchParams,
    useRangeHeader = false,
    startAt = 0,
    allowMore = false,
  ): Promise<ProviderResult<PagedItems>> {
    const all: unknown[] = []
    let rangeStart = startAt
    for (let page = 0; page < this.maxPages; page += 1) {
      const start = rangeStart
      const end = start + this.pageSize - 1
      let apiBase: string
      try {
        apiBase = await this.getApiBase()
      } catch (error) {
        return {
          ok: false,
          error: providerError(
            'UNAUTHORIZED',
            error instanceof Error ? error.message : 'Somtoday is not connected.',
          ),
        }
      }
      const url = new URL(path, `${apiBase}/`)
      for (const [key, value] of params.entries()) url.searchParams.append(key, value)
      if (!useRangeHeader) url.searchParams.set('items', `${start}-${end}`)
      const requestHeaders = (token: string) => ({
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
        ...(useRangeHeader ? { Range: `items=${start}-${end}` } : {}),
      })
      let accessToken: string
      try {
        accessToken = await this.auth.getAccessToken(this.accountId)
      } catch (error) {
        return {
          ok: false,
          error: providerError(
            'UNAUTHORIZED',
            error instanceof Error ? error.message : 'Somtoday authentication expired.',
          ),
        }
      }

      let response: Response
      try {
        response = await this.fetchImpl(url.toString(), {
          headers: requestHeaders(accessToken),
        })
      } catch {
        return {
          ok: false,
          error: providerError('NETWORK', 'Unable to reach Somtoday.'),
        }
      }

      if (response.status === 401) {
        try {
          const refreshed = await this.auth.refresh(this.accountId)
          const retry = await this.fetchImpl(url.toString(), {
            headers: requestHeaders(refreshed.accessToken),
          })
          if (retry.status === 401) {
            return {
              ok: false,
              error: providerError('UNAUTHORIZED', 'Somtoday authentication expired.', 401),
            }
          }
          if (retry.status === 429) {
            const retryAfter = retry.headers.get('Retry-After')
            return {
              ok: false,
              error: {
                ...providerError('RATE_LIMITED', 'Somtoday rate limit reached.', 429),
                retryAfterSeconds: retryAfter ? Number(retryAfter) : undefined,
              },
            }
          }
          if (!retry.ok) {
            return {
              ok: false,
              error: providerError(
                retry.status === 403 ? 'FORBIDDEN'
                  : retry.status === 404 ? 'NOT_FOUND'
                    : 'UNAVAILABLE',
                    somtodayHttpError(path, retry.status),
                retry.status,
              ),
            }
          }
          response = retry
        } catch (error) {
          return {
            ok: false,
            error: providerError(
              'UNAUTHORIZED',
              error instanceof Error ? error.message : 'Somtoday authentication expired.',
              401,
            ),
          }
        }
      } else if (response.status === 429) {
        const retryAfter = response.headers.get('Retry-After')
        return {
          ok: false,
          error: {
            ...providerError('RATE_LIMITED', 'Somtoday rate limit reached.', 429),
            retryAfterSeconds: retryAfter ? Number(retryAfter) : undefined,
          },
        }
      } else if (!response.ok) {
        return {
          ok: false,
          error: providerError(
            response.status === 403 ? 'FORBIDDEN'
              : response.status === 404 ? 'NOT_FOUND'
                : 'UNAVAILABLE',
              somtodayHttpError(path, response.status),
            response.status,
          ),
        }
      }

      let body: SomtodayItemsResponse
      try {
        body = await response.json() as SomtodayItemsResponse
      } catch {
        return {
          ok: false,
          error: providerError('INVALID_RESPONSE', 'Somtoday returned invalid JSON.', response.status),
        }
      }
      const items = Array.isArray(body.items) ? body.items : []
      all.push(...items)

      const contentRange = response.headers.get('Content-Range')
      if (!contentRange) {
        if (items.length >= this.pageSize && (useRangeHeader || allowMore)) {
          if (page === this.maxPages - 1) {
            if (allowMore) return { ok: true, data: { items: all, nextOffset: end + 1 } }
            return {
              ok: false,
              error: providerError('PAGINATION_LIMIT', 'Somtoday returned more pages than KURO allows.'),
            }
          }
          rangeStart = end + 1
          continue
        }
        break
      }
      const match = contentRange.match(/items\s+(\d+)-(\d+)\/(\d+|\*)/i)
      if (!match) {
        if (useRangeHeader) {
          return {
            ok: false,
            error: providerError('INVALID_RESPONSE', 'Somtoday returned invalid grade pagination metadata.'),
          }
        }
        break
      }
      const receivedStart = Number(match[1])
      const receivedEnd = Number(match[2])
      const total = match[3] === '*' ? undefined : Number(match[3])
      if (items.length === 0 || receivedStart !== start || receivedEnd < start || receivedEnd > end) {
        if (useRangeHeader) {
          return {
            ok: false,
            error: providerError('INVALID_RESPONSE', 'Somtoday returned an unexpected grade page range.'),
          }
        }
        break
      }
      if (total !== undefined && receivedEnd + 1 >= total) break
      if (items.length < this.pageSize && total === undefined) break
      if (items.length < this.pageSize && total !== undefined && receivedEnd + 1 < total) {
        if (!useRangeHeader && !allowMore) break
        if (page === this.maxPages - 1) {
          if (allowMore) return { ok: true, data: { items: all, nextOffset: receivedEnd + 1 } }
          return {
            ok: false,
            error: providerError('PAGINATION_LIMIT', 'Somtoday returned more pages than KURO allows.'),
          }
        }
        rangeStart = receivedEnd + 1
        continue
      }
      if (page === this.maxPages - 1) {
        if (allowMore) return { ok: true, data: { items: all, nextOffset: receivedEnd + 1 } }
        return {
          ok: false,
          error: providerError('PAGINATION_LIMIT', 'Somtoday returned more pages than KURO allows.'),
        }
      }
      rangeStart = receivedEnd + 1
    }
    return { ok: true, data: { items: all } }
  }

  private async findStudentId(): Promise<ProviderResult<string>> {
    const result = await this.paged('/rest/v1/leerlingen', new URLSearchParams())
    if (!result.ok) return result
    const items = result.data.items
      .map((value) => typeof value === 'object' && value !== null
        ? value as Record<string, unknown>
        : undefined)
      .filter((value): value is Record<string, unknown> => Boolean(value))
    const ids = items.map((item) => {
      const links = item.links
      if (Array.isArray(links)) {
        const id = links.find((link) =>
          typeof link === 'object' && link !== null
          && typeof (link as Record<string, unknown>).id === 'number',
        )
        if (id) return String((id as Record<string, unknown>).id)
      }
      return undefined
    }).filter((value): value is string => Boolean(value))
    const unique = [...new Set(ids)]
    if (unique.length !== 1) {
      return {
        ok: false,
        error: providerError(
          'INVALID_RESPONSE',
          unique.length === 0
            ? 'Somtoday returned no identifiable student.'
            : 'Somtoday returned multiple students; KURO cannot select one safely.',
        ),
      }
    }
    return { ok: true, data: unique[0] }
  }

  async fetchTimetable(startDate: string, endDate: string):
    Promise<ProviderResult<ScheduleDay[]>> {
    const range = rangeLength(startDate, endDate)
    if (range === undefined) {
      return { ok: false, error: providerError('INVALID_RESPONSE', 'Invalid timetable date range.') }
    }
    if (range > this.maxRangeDays) {
      return {
        ok: false,
        error: providerError(
          'INVALID_RESPONSE',
          `Somtoday timetable ranges cannot exceed ${this.maxRangeDays} days.`,
        ),
      }
    }
    const student = await this.findStudentId()
    if (!student.ok) return student
    const params = new URLSearchParams({
      sort: 'asc-id',
      begindatum: startDate,
      einddatum: endDate,
    })
    params.append('additional', 'vak')
    params.append('additional', 'docentAfkortingen')
    params.append('additional', 'leerlingen')
    const result = await this.paged('/rest/v1/afspraken', params)
    if (!result.ok) return result
    try {
      const days = parseSomtodayTimetable(
        result.data.items,
        startDate,
        endDate,
        `${this.accountId}:${student.data}`,
        this.timezone,
      )
      return { ok: true, data: days }
    } catch {
      return {
        ok: false,
        error: providerError('INVALID_RESPONSE', 'Somtoday timetable data could not be parsed.'),
      }
    }
  }

  async fetchHomework(startDate: string, endDate: string, cursor?: HomeworkPageCursor):
    Promise<ProviderResult<{
      snapshot: HomeworkSnapshot
      warnings: ScheduleWarning[]
    }>> {
    const student = await this.findStudentId()
    if (!student.ok) return student
    const endpoints = [
      'studiewijzeritemafspraaktoekenningen',
      'studiewijzeritemdagtoekenningen',
      'studiewijzeritemweektoekenningen',
    ]
    const assignments: HomeworkAssignment[] = []
    const warnings: ScheduleWarning[] = []
    const nextPage: HomeworkPageCursor = {}
    for (const [index, endpoint] of endpoints.entries()) {
      const cursorKey = (['appointmentOffset', 'dayOffset', 'weekOffset'] as const)[index]
      if (cursor && cursor[cursorKey] === undefined) continue
      const params = new URLSearchParams({
        begintNaOfOp: startDate,
      })
      params.append('additional', 'swigemaaktVinkjes')
      params.append('additional', 'lesgroep')
      params.append('additional', 'leerlingen')
      params.append('geenDifferentiatieOfGedifferentieerdVoorLeerling', student.data)
      const result = await this.paged(
        `/rest/v1/${endpoint}`,
        params,
        false,
        cursor?.[cursorKey] ?? 0,
        true,
      )
      if (!result.ok) {
        if (result.error.code === 'UNAUTHORIZED') {
          return result
        }
        warnings.push(partialWarning(endpoint, result.error.providerStatus ?? 0))
        continue
      }
      assignments.push(...parseSomtodayHomework(
        result.data.items,
        `${this.accountId}:${student.data}`,
        startDate,
        endDate,
      ))
      if (result.data.nextOffset !== undefined) nextPage[cursorKey] = result.data.nextOffset
    }

    const unique = new Map<string, HomeworkAssignment>()
    for (const assignment of assignments) unique.set(assignment.id, assignment)
    const now = new Date().toISOString()
    const snapshot: HomeworkSnapshot = {
      modelSchemaVersion: 1,
      snapshotId: `somtoday-${this.accountId}-${startDate}-${endDate}-${now}`,
      providerId: 'somtoday',
      accountId: this.accountId,
      startDate,
      endDate,
      fetchedAt: now,
      revision: `${startDate}-${endDate}-${JSON.stringify([...unique.values()])}`,
      completeness: warnings.length > 0 ? 'partial' : 'full',
      warnings,
      assignments: [...unique.values()],
      ...(Object.keys(nextPage).length > 0 ? { nextPage } : {}),
    }
    return { ok: true, data: { snapshot, warnings } }
  }

  async fetchGrades(): Promise<ProviderResult<GradeSnapshot>> {
    const student = await this.findStudentId()
    if (!student.ok) return student
    const params = new URLSearchParams()
    for (const additional of [
      'berekendRapportCijfer',
      'samengesteldeToetskolomId',
      'resultaatkolomId',
      'cijferkolomId',
      'toetssoortnaam',
      'huidigeAnderVakKolommen',
    ]) params.append('additional', additional)
    const path = `/rest/v1/resultaten/huidigVoorLeerling/${encodeURIComponent(student.data)}`
    let result = await this.paged(
      path,
      params,
      true,
    )
    if (!result.ok && result.error.code === 'NOT_FOUND') {
      result = await this.paged(path, params)
    }
    if (!result.ok) return result
    const now = new Date().toISOString()
    const grades = parseSomtodayGrades(result.data.items, `${this.accountId}:${student.data}`)
    return {
      ok: true,
      data: {
        modelSchemaVersion: 1,
        snapshotId: `somtoday-grades-${this.accountId}-${now}`,
        providerId: 'somtoday',
        accountId: this.accountId,
        fetchedAt: now,
        completeness: 'full',
        warnings: [],
        grades,
      },
    }
  }
}

function rangeLength(startDate: string, endDate: string): number | undefined {
  const start = new Date(`${startDate}T12:00:00`)
  const end = new Date(`${endDate}T12:00:00`)
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start > end) {
    return undefined
  }
  const milliseconds = end.getTime() - start.getTime()
  return Math.round(milliseconds / 86_400_000) + 1
}

function somtodayHttpError(path: string, status: number): string {
  if (status === 404) {
    const safePath = path.replace(
      /\/huidigVoorLeerling\/[^/]+$/,
      '/huidigVoorLeerling/{studentId}',
    )
    return `Somtoday returned HTTP 404 for ${safePath}. The endpoint may be unavailable or this account may not have access.`
  }
  return `Somtoday request failed (HTTP ${status}).`
}
