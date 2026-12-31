import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  beginOnboardingLogin,
  clearPendingOnboardingLogin,
  completeOnboarding,
  getPendingOnboardingProvider,
  isOnboardingComplete,
} from './onboarding'

let values: Map<string, string>

const storage = {
  get length() { return values.size },
  clear() { values.clear() },
  getItem(key: string) { return values.get(key) ?? null },
  key(index: number) { return [...values.keys()][index] ?? null },
  removeItem(key: string) { values.delete(key) },
  setItem(key: string, value: string) { values.set(key, String(value)) },
} satisfies Storage

beforeEach(() => {
  values = new Map()
  vi.stubGlobal('localStorage', storage)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('first-run onboarding state', () => {
  it('starts incomplete and records completion', () => {
    expect(isOnboardingComplete()).toBe(false)
    beginOnboardingLogin('somtoday')

    completeOnboarding()

    expect(isOnboardingComplete()).toBe(true)
    expect(getPendingOnboardingProvider()).toBeNull()
  })

  it('preserves provider login intent across the login redirect', () => {
    beginOnboardingLogin('zermelo')

    expect(getPendingOnboardingProvider()).toBe('zermelo')

    clearPendingOnboardingLogin()

    expect(getPendingOnboardingProvider()).toBeNull()
  })
})
