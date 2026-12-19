import { constantTimeEqual } from '../../src/providers/somtoday/auth'
import type { SomtodayOAuthRequest } from '../../src/providers/somtoday/types'
import type { Env, WebAuthConfig } from './env'

const encoder = new TextEncoder()

export interface WebOAuthAttempt extends SomtodayOAuthRequest {
  schoolName: string
}

export class WebAuthError extends Error {
  constructor(readonly code: string) {
    super(code)
  }
}

export function getWebPublicOrigin(env: Env): string | undefined {
  const origin = env.KURO_PUBLIC_ORIGIN?.trim()
  if (!origin) return undefined
  try {
    const url = new URL(origin)
    if (
      url.protocol !== 'https:'
      || url.origin !== origin
      || url.pathname !== '/'
      || url.search
      || url.hash
    ) return undefined
    return origin
  } catch {
    return undefined
  }
}

export function getWebAuthConfig(env: Env): WebAuthConfig | undefined {
  const origin = getWebPublicOrigin(env)
  const clientId = env.SOMTODAY_WEB_CLIENT_ID?.trim()
  const redirectUri = env.SOMTODAY_WEB_REDIRECT_URI?.trim()
  const encryptionKey = env.SOMTODAY_TOKEN_ENCRYPTION_KEY?.trim()
  if (!origin || !clientId || !redirectUri || !encryptionKey) return undefined

  try {
    const redirectUrl = new URL(redirectUri)
    if (
      redirectUrl.toString() !== `${origin}/api/somtoday/callback`
      || redirectUrl.search
      || redirectUrl.hash
      || decodeBase64(encryptionKey).length !== 32
    ) return undefined
  } catch {
    return undefined
  }

  return { origin, clientId, redirectUri, encryptionKey }
}

export function isSameOriginRequest(request: Request, origin: string): boolean {
  return request.headers.get('Origin') === origin
    && new URL(request.url).origin === origin
}

export function readCookie(request: Request, name: string): string | undefined {
  const cookies = request.headers.get('Cookie')
  if (!cookies) return undefined
  const prefix = `${name}=`
  const value = cookies.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(prefix))?.slice(prefix.length)
  return value && /^[A-Za-z0-9_-]+$/.test(value) ? value : undefined
}

export function randomToken(byteLength = 32): string {
  const bytes = crypto.getRandomValues(new Uint8Array(byteLength))
  let binary = ''
  bytes.forEach((byte) => { binary += String.fromCharCode(byte) })
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

export async function hashToken(value: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)))
  let binary = ''
  digest.forEach((byte) => { binary += String.fromCharCode(byte) })
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

export async function encryptJson(value: unknown, keyValue: string): Promise<string> {
  const keyBytes = decodeBase64(keyValue)
  if (keyBytes.length !== 32) throw new WebAuthError('encryption_key_invalid')
  const key = await crypto.subtle.importKey(
    'raw',
    asArrayBuffer(keyBytes),
    'AES-GCM',
    false,
    ['encrypt'],
  )
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: asArrayBuffer(iv) },
    key,
    asArrayBuffer(encoder.encode(JSON.stringify(value))),
  )
  return `v1.${encodeBase64Url(iv)}.${encodeBase64Url(new Uint8Array(ciphertext))}`
}

export async function decryptJson<T>(value: string, keyValue: string): Promise<T> {
  const [version, encodedIv, encodedCiphertext, extra] = value.split('.')
  if (version !== 'v1' || !encodedIv || !encodedCiphertext || extra !== undefined) {
    throw new WebAuthError('encrypted_payload_invalid')
  }
  const keyBytes = decodeBase64(keyValue)
  if (keyBytes.length !== 32) throw new WebAuthError('encryption_key_invalid')
  const key = await crypto.subtle.importKey(
    'raw',
    asArrayBuffer(keyBytes),
    'AES-GCM',
    false,
    ['decrypt'],
  )
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: asArrayBuffer(decodeBase64Url(encodedIv)) },
    key,
    asArrayBuffer(decodeBase64Url(encodedCiphertext)),
  )
  return JSON.parse(new TextDecoder().decode(plaintext)) as T
}

export function validateBrowserCallback(
  callbackUrl: string,
  redirectUri: string,
  request: SomtodayOAuthRequest,
  now = Date.now(),
): { code: string } {
  if (now > request.expiresAt) throw new WebAuthError('login_expired')

  const url = new URL(callbackUrl)
  const redirect = new URL(redirectUri)
  if (
    url.origin !== redirect.origin
    || url.pathname !== redirect.pathname
    || url.username
    || url.password
    || url.hash
  ) throw new WebAuthError('callback_mismatch')

  const acceptedNames = new Set([
    'code', 'state', 'error', 'error_description', 'session_state', 'iss',
  ])
  for (const name of url.searchParams.keys()) {
    if (!acceptedNames.has(name)) throw new WebAuthError('callback_parameters')
    if (url.searchParams.getAll(name).length !== 1) {
      throw new WebAuthError('callback_duplicate_parameter')
    }
  }

  const state = url.searchParams.get('state')
  if (!state || !constantTimeEqual(state, request.state)) {
    throw new WebAuthError('callback_state_mismatch')
  }
  const issuer = url.searchParams.get('iss')
  if (issuer && issuer !== 'https://somtoday.nl') {
    throw new WebAuthError('callback_issuer_mismatch')
  }

  const code = url.searchParams.get('code')
  const error = url.searchParams.get('error')
  if ((!code && !error) || (code && error)) {
    throw new WebAuthError('callback_response_invalid')
  }
  if (error) throw new WebAuthError('provider_denied')
  return { code: code! }
}

export function jsonResponse(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'Content-Type': 'application/json; charset=utf-8',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}

function decodeBase64(value: string): Uint8Array {
  try {
    return Uint8Array.from(atob(value), (character) => character.charCodeAt(0))
  } catch {
    throw new WebAuthError('encryption_key_invalid')
  }
}

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = ''
  bytes.forEach((byte) => { binary += String.fromCharCode(byte) })
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function decodeBase64Url(value: string): Uint8Array {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  return decodeBase64(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='))
}

function asArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength)
  new Uint8Array(buffer).set(bytes)
  return buffer
}
