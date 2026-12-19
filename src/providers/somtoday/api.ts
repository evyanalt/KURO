import type { HomeworkAssignment, HomeworkSnapshot } from '../../models/homework'
import type { ScheduleDay, ScheduleWarning } from '../../models/schedule'
import type { ProviderError, ProviderResult } from '../types'
import { SomtodayAuth, validateSomtodayApiBase } from './auth'
import {
  parseSomtodayHomework,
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

  private async paged(path: string, params: URLSearchParams):
    Promise<ProviderResult<unknown[]>> {
    const all: unknown[] = []
    for (let page = 0; page < this.maxPages; page += 1) {
      const start = page * this.pageSize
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
      url.searchParams.set('items', `${start}-${end}`)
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
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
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
            headers: {
              Accept: 'application/json',
              Authorization: `Bearer ${refreshed.accessToken}`,
            },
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
                `Somtoday request failed (HTTP ${retry.status}).`,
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
            `Somtoday request failed (HTTP ${response.status}).`,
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
      if (!contentRange) break
      const match = contentRange.match(/items\s+(\d+)-(\d+)\/(\d+|\*)/i)
      if (!match) break
      const receivedEnd = Number(match[2])
      const total = match[3] === '*' ? undefined : Number(match[3])
      if (items.length === 0 || receivedEnd < start || end < start) break
      if (items.length < this.pageSize) break
      if (total !== undefined && receivedEnd + 1 >= total) break
    }
    if (all.length > this.pageSize * this.maxPages) {
      return {
        ok: false,
        error: providerError('PAGINATION_LIMIT', 'Somtoday returned more pages than KURO allows.'),
      }
    }
    return { ok: true, data: all }
  }

  private async findStudentId(): Promise<ProviderResult<string>> {
    const result = await this.paged('/rest/v1/leerlingen', new URLSearchParams())
    if (!result.ok) return result
    const items = result.data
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
        result.data,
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

  async fetchHomework(startDate: string, endDate: string):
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
    for (const endpoint of endpoints) {
      const params = new URLSearchParams({
        begintNaOfOp: startDate,
      })
      params.append('additional', 'swigemaaktVinkjes')
      params.append('additional', 'lesgroep')
      params.append('additional', 'leerlingen')
      params.append('geenDifferentiatieOfGedifferentieerdVoorLeerling', student.data)
      const result = await this.paged(`/rest/v1/${endpoint}`, params)
      if (!result.ok) {
        if (result.error.code === 'UNAUTHORIZED') {
          return result
        }
        warnings.push(partialWarning(endpoint, result.error.providerStatus ?? 0))
        continue
      }
      assignments.push(...parseSomtodayHomework(
        result.data,
        `${this.accountId}:${student.data}`,
        startDate,
        endDate,
      ))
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
    }
    return { ok: true, data: { snapshot, warnings } }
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
