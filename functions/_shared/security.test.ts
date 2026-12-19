import { describe, expect, it } from 'vitest'
import type { SomtodayOAuthRequest } from '../../src/providers/somtoday/types'
import {
  decryptJson,
  encryptJson,
  validateBrowserCallback,
  WebAuthError,
} from './security'

const encryptionKey = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)))

function oauthRequest(overrides: Partial<SomtodayOAuthRequest> = {}): SomtodayOAuthRequest {
  return {
    state: 'state-token',
    verifier: 'pkce-verifier',
    challenge: 'pkce-challenge',
    tenantUuid: '12345678-1234-1234-1234-123456789abc',
    redirectUri: 'https://kuro.example/api/somtoday/callback',
    createdAt: 1_000,
    expiresAt: 10_000,
    ...overrides,
  }
}

describe('Somtoday web authentication security', () => {
  it('accepts a callback only for the configured redirect and matching state', () => {
    expect(validateBrowserCallback(
      'https://kuro.example/api/somtoday/callback?code=auth-code&state=state-token',
      'https://kuro.example/api/somtoday/callback',
      oauthRequest(),
      5_000,
    )).toEqual({ code: 'auth-code' })
  })

  it('rejects callback state mismatch, duplicate parameters, and expiration', () => {
    const redirect = 'https://kuro.example/api/somtoday/callback'
    expect(() => validateBrowserCallback(
      `${redirect}?code=auth-code&state=wrong`,
      redirect,
      oauthRequest(),
      5_000,
    )).toThrow(WebAuthError)
    expect(() => validateBrowserCallback(
      `${redirect}?code=auth-code&state=state-token&state=state-token`,
      redirect,
      oauthRequest(),
      5_000,
    )).toThrow(WebAuthError)
    expect(() => validateBrowserCallback(
      `${redirect}?code=auth-code&state=state-token`,
      redirect,
      oauthRequest(),
      10_001,
    )).toThrow(WebAuthError)
  })

  it('encrypts credentials with authenticated encryption and rejects tampering', async () => {
    const encrypted = await encryptJson(
      { accessToken: 'access-token', refreshToken: 'refresh-token' },
      encryptionKey,
    )
    await expect(decryptJson(encrypted, encryptionKey)).resolves.toEqual({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
    })
    const [version, iv, ciphertext] = encrypted.split('.')
    const tampered = `${version}.${iv}.${ciphertext[0] === 'A' ? 'B' : 'A'}${ciphertext.slice(1)}`
    await expect(decryptJson(tampered, encryptionKey)).rejects.toThrow()
  })
})
