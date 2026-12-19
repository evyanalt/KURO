import { mockScheduleProvider } from '../lib/mockScheduleProvider'
import { webSomtodayProvider } from './somtoday/webProvider'
import type { ScheduleProvider, ScheduleProviderId } from './types'
import { isAndroidNative } from './capacitor/SomtodayBridge'
import { nativeSomtodayProvider } from './capacitor/nativeSomtodayProvider'

const providers: Partial<Record<ScheduleProviderId, ScheduleProvider>> = {
  mock: mockScheduleProvider,
  somtoday: webSomtodayProvider,
}

export function getScheduleProvider(id: ScheduleProviderId): ScheduleProvider {
  if (id === 'somtoday' && isAndroidNative()) return nativeSomtodayProvider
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
