import { mockScheduleProvider } from '../lib/mockScheduleProvider'
import { somtodayProvider } from './somtoday'
import type { ScheduleProvider, ScheduleProviderId } from './types'

const providers: Partial<Record<ScheduleProviderId, ScheduleProvider>> = {
  mock: mockScheduleProvider,
  somtoday: somtodayProvider,
}

export function getScheduleProvider(id: ScheduleProviderId): ScheduleProvider {
  const provider = providers[id]
  if (!provider) {
    throw new Error(`Schedule provider "${id}" is not available`)
  }
  return provider
}

export function getAvailableScheduleProviders(): ScheduleProvider[] {
  return Object.values(providers).filter(
    (provider): provider is ScheduleProvider => provider !== undefined,
  )
}
