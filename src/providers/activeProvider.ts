import type { ScheduleProviderId } from './types'

const storageKey = 'kuro.activeProvider'

export function getActiveProviderId(): ScheduleProviderId {
  if (typeof window === 'undefined') return 'mock'
  const value = window.localStorage.getItem(storageKey)
  return value === 'somtoday' || value === 'zermelo' || value === 'mock' ? value : 'mock'
}

export function hasActiveProviderSelection(): boolean {
  return typeof window !== 'undefined' && window.localStorage.getItem(storageKey) !== null
}

export function setActiveProviderId(providerId: ScheduleProviderId): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(storageKey, providerId)
    window.dispatchEvent(new CustomEvent('kuro-provider-changed', { detail: providerId }))
  }
}
