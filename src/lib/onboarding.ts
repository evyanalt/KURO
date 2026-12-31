import type { ScheduleProviderId } from '../providers/types'

const COMPLETED_KEY = 'kuro.onboardingCompleted'
const PENDING_PROVIDER_KEY = 'kuro.onboardingPendingProvider'

export type OnboardingProviderId = Extract<ScheduleProviderId, 'somtoday' | 'zermelo'>

export function isOnboardingComplete(): boolean {
  return localStorage.getItem(COMPLETED_KEY) === 'true'
}

export function completeOnboarding(): void {
  localStorage.setItem(COMPLETED_KEY, 'true')
  localStorage.removeItem(PENDING_PROVIDER_KEY)
}

export function beginOnboardingLogin(provider: OnboardingProviderId): void {
  localStorage.setItem(PENDING_PROVIDER_KEY, provider)
}

export function getPendingOnboardingProvider(): OnboardingProviderId | null {
  const value = localStorage.getItem(PENDING_PROVIDER_KEY)
  return value === 'somtoday' || value === 'zermelo' ? value : null
}

export function clearPendingOnboardingLogin(): void {
  localStorage.removeItem(PENDING_PROVIDER_KEY)
}
