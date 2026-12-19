import { mockScheduleProvider } from '../lib/mockScheduleProvider'
import { webSomtodayProvider } from './somtoday/webProvider'
import { webZermeloProvider } from './zermelo/webProvider'
import type { ScheduleProvider, ScheduleProviderId } from './types'
import { isAndroidNative } from './capacitor/SomtodayBridge'
import { nativeSomtodayProvider } from './capacitor/nativeSomtodayProvider'
import { nativeZermeloProvider } from './capacitor/nativeZermeloProvider'

const providers: Partial<Record<ScheduleProviderId, ScheduleProvider>> = {
  mock: mockScheduleProvider,
  somtoday: webSomtodayProvider,
  zermelo: webZermeloProvider,
}

export function getScheduleProvider(id: ScheduleProviderId): ScheduleProvider {
  if (id === 'somtoday' && isAndroidNative()) return nativeSomtodayProvider
  if (id === 'zermelo' && isAndroidNative()) return nativeZermeloProvider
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
