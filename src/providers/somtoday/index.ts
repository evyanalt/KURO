import type { HomeworkSnapshot } from '../../models/homework'
import type { GradeSnapshot } from '../../models/schoolwork'
import type { ScheduleDay } from '../../models/schedule'
import { SomtodayApiClient } from './api'
import { SomtodayAuth } from './auth'
import { InMemorySomtodayCredentialStore } from './memoryCredentialStore'
import type { SomtodayCredentialStore } from './types'
import type {
  ConnectionState,
  ProviderAccount,
  ProviderAuthState,
  ProviderResult,
  ScheduleProvider,
} from '../types'

export interface SomtodayProvider extends ScheduleProvider {
  readonly id: 'somtoday'
  readonly apiClient: SomtodayApiClient
  readonly authClient: SomtodayAuth
  readonly credentialStore: SomtodayCredentialStore
  addCredentialsForVerifiedPlatform?(account: ProviderAccount, credentials: {
    accessToken: string
    refreshToken?: string
    expiresAt: string
    apiBaseUrl: string
  }): Promise<void>
}

export function createSomtodayProvider(
  credentialStore: SomtodayCredentialStore = new InMemorySomtodayCredentialStore(),
  fetchImpl: typeof fetch = fetch,
): SomtodayProvider {
  const authClient = new SomtodayAuth(credentialStore, fetchImpl)
  const accountId = 'somtoday-account'
  const apiClient = new SomtodayApiClient({
    credentialStore,
    auth: authClient,
    accountId,
    fetchImpl,
  })

  const provider: SomtodayProvider = {
    id: 'somtoday',
    capabilities: {
      homework: true,
      lessonDetails: true,
      liveSchedule: true,
      timetableRange: true,
      cancellation: true,
      replacement: true,
      versions: true,
      grades: true,
    },
    credentialStore,
    authClient,
    apiClient,
    auth: {
      async getState(accountIdQuery?: string) {
        return authClient.getState(accountIdQuery)
      },
      async startConnect(): Promise<{ type: 'blocked'; message: string }> {
        return {
          type: 'blocked',
          message:
            'Somtoday login requires a verified native callback or a secure backend. '
            + 'Browser-only custom deep links are not supported yet.',
        }
      },
      async refresh(accountIdValue: string): Promise<ProviderAuthState> {
        try {
          await authClient.refresh(accountIdValue)
          return { status: 'connected', accountId: accountIdValue, reauthRequired: false }
        } catch {
          return { status: 'expired', accountId: accountIdValue, reauthRequired: true }
        }
      },
    },
    async getConnectionState(): Promise<ConnectionState> {
      const state = await authClient.getState()
      if (state.status === 'connected') return 'connected'
      if (state.status === 'expired') return 'expired'
      if (state.status === 'unavailable') return 'unavailable'
      return 'disconnected'
    },
    async connect(): Promise<void> {
      throw new Error(
        'Somtoday browser connection is not available: no verified KURO callback '
        + 'or secure credential boundary is configured.',
      )
    },
    async disconnect(): Promise<void> {
      await authClient.logout(accountId)
    },
    async getSchedule(date: string): Promise<ProviderResult<ScheduleDay>> {
      const state = await authClient.getState()
      if (state.status !== 'connected') {
        return {
          ok: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Somtoday must be connected through a verified native or backend authentication flow.',
          },
        }
      }
      return apiClient.fetchTimetable(date, date).then((result) =>
        result.ok
          ? { ok: true, data: result.data.find((day) => day.date === date) ?? {
            date,
            lessons: [],
            providerId: 'somtoday',
          } }
          : result,
      )
    },
    async getScheduleRange(startDate: string, endDate: string):
      Promise<ProviderResult<ScheduleDay[]>> {
      const state = await authClient.getState()
      if (state.status !== 'connected') {
        return {
          ok: false,
          error: {
            code: 'UNAUTHORIZED',
            message:
              'Somtoday must be connected through a verified native or backend authentication flow.',
          },
        }
      }
      return apiClient.fetchTimetable(startDate, endDate)
    },
    async getHomeworkRange(startDate: string, endDate: string):
      Promise<ProviderResult<HomeworkSnapshot>> {
      const state = await authClient.getState()
      if (state.status !== 'connected') {
        return {
          ok: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Somtoday is not connected.',
          },
        }
      }
      const result = await apiClient.fetchHomework(startDate, endDate)
      if (!result.ok) return result
      return { ok: true, data: result.data.snapshot }
    },
    async getGrades(): Promise<ProviderResult<GradeSnapshot>> {
      const state = await authClient.getState()
      if (state.status !== 'connected') {
        return {
          ok: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Somtoday is not connected.',
          },
        }
      }
      return apiClient.fetchGrades()
    },
  }

  return provider
}

export const somtodayProvider = createSomtodayProvider()
