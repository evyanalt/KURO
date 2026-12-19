import type {
  SomtodayCredentialStore,
  SomtodayCredentials,
  SomtodayOAuthRequest,
  SomtodayTokenResponse,
} from './types'
import type { ProviderAuthState } from '../types'

export const SOMTODAY_AUTHORIZATION_ENDPOINT =
  'https://inloggen.somtoday.nl/oauth2/authorize'
export const SOMTODAY_TOKEN_ENDPOINT =
  'https://inloggen.somtoday.nl/oauth2/token'
export const SOMTODAY_NATIVE_CLIENT_ID =
  'somtoday-leerling-native'
export const SOMTODAY_NATIVE_REDIRECT_URI =
  'somtoday://nl.topicus.somtoday.leerling/oauth/callback'

const textEncoder = new TextEncoder()

function base64Url(bytes: Uint8Array): string {
  let binary = ''
  bytes.forEach((byte) => { binary += String.fromCharCode(byte) })
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  return bytes
}

export function createRandomVerifier(length = 64): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~'
  const bytes = randomBytes(length)
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('').slice(0, length)
}

export async function createPkceChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', textEncoder.encode(verifier))
  return base64Url(new Uint8Array(digest))
}

export function createState(): string {
  return base64Url(randomBytes(32))
}

export function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false
  let result = 0
  for (let index = 0; index < left.length; index += 1) {
    result |= left.charCodeAt(index) ^ right.charCodeAt(index)
  }
  return result === 0
}

export async function createOAuthRequest(
  tenantUuid: string,
  redirectUri = SOMTODAY_NATIVE_REDIRECT_URI,
  now = Date.now(),
): Promise<SomtodayOAuthRequest> {
  if (!tenantUuid.trim()) throw new Error('A Somtoday tenant UUID is required.')
  const verifier = createRandomVerifier()
  return {
    state: createState(),
    verifier,
    challenge: await createPkceChallenge(verifier),
    tenantUuid,
    redirectUri,
    createdAt: now,
    expiresAt: now + 5 * 60 * 1000,
  }
}

export function buildAuthorizationUrl(request: SomtodayOAuthRequest): string {
  const url = new URL(SOMTODAY_AUTHORIZATION_ENDPOINT)
  url.searchParams.set('redirect_uri', request.redirectUri)
  url.searchParams.set('client_id', SOMTODAY_NATIVE_CLIENT_ID)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('state', request.state)
  url.searchParams.set('scope', 'openid')
  url.searchParams.set('tenant_uuid', request.tenantUuid)
  url.searchParams.set('session', 'no_session')
  url.searchParams.set('code_challenge', request.challenge)
  url.searchParams.set('code_challenge_method', 'S256')
  return url.toString()
}

export function validateCallback(
  callbackUrl: string,
  request: SomtodayOAuthRequest,
  now = Date.now(),
): { code: string } {
  if (now > request.expiresAt) throw new Error('The Somtoday login attempt has expired.')
  const url = new URL(callbackUrl)
  if (url.username || url.password || url.hash) {
    throw new Error('Invalid Somtoday callback URL.')
  }
  const acceptedCallbacks =
    (url.protocol === 'somtoday:' 
      && url.hostname === 'nl.topicus.somtoday.leerling'
      && (!url.port || url.port === '443')
      && url.pathname === '/oauth/callback')
    || (url.protocol === 'somtoday:' 
      && url.hostname === 'nl.topicus.leerling'
      && url.port === '443'
      && url.pathname === '/oauth/callback')
    || (url.protocol === 'somtodayleerling:' 
      && url.hostname === 'oauth'
      && url.port === '443'
      && url.pathname === '/callback')
  if (!acceptedCallbacks) {
    throw new Error('Unregistered Somtoday callback URI.')
  }
  if (url.searchParams.getAll('code').length > 1
    || url.searchParams.getAll('state').length > 1) {
    throw new Error('Duplicate Somtoday callback parameters are not allowed.')
  }
  const acceptedNames = new Set([
    'code', 'state', 'error', 'error_description', 'session_state', 'iss',
  ])
  for (const name of url.searchParams.keys()) {
    if (!acceptedNames.has(name)) throw new Error('Unknown Somtoday callback parameter.')
  }
  const state = url.searchParams.get('state')
  if (!state || !constantTimeEqual(state, request.state)) {
    throw new Error('Somtoday callback state validation failed.')
  }
  const issuer = url.searchParams.get('iss')
  if (issuer !== null && issuer !== 'https://somtoday.nl') {
    throw new Error('Invalid Somtoday callback issuer.')
  }
  const code = url.searchParams.get('code')
  const error = url.searchParams.get('error')
  if ((!code && !error) || (code && error)) {
    throw new Error('Invalid Somtoday callback response.')
  }
  if (error) throw new Error('Somtoday authentication was rejected.')
  return { code: code! }
}

export function validateSomtodayApiBase(value: string): string {
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.username || url.password
    || url.search || url.hash
    || (url.hostname !== 'somtoday.nl' && !url.hostname.endsWith('.somtoday.nl'))
    || (url.pathname !== '' && url.pathname !== '/')) {
    throw new Error('Invalid Somtoday API base URL.')
  }
  return url.origin
}

export class SomtodayAuth {
  private refreshPromise?: Promise<SomtodayCredentials>

  constructor(
    private readonly credentialStore: SomtodayCredentialStore,
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly clientId = SOMTODAY_NATIVE_CLIENT_ID,
  ) {}

  async getState(accountId?: string): Promise<ProviderAuthState> {
    const credentials = await this.credentialStore.get(accountId)
    if (!credentials) return { status: 'disconnected', reauthRequired: false }
    if (Date.parse(credentials.expiresAt) <= Date.now()) {
      return { status: 'expired', accountId: credentials.accountId, reauthRequired: true }
    }
    return { status: 'connected', accountId: credentials.accountId, reauthRequired: false }
  }

  async exchangeCode(
    request: SomtodayOAuthRequest,
    code: string,
  ): Promise<SomtodayCredentials> {
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      session: 'no_session',
      scope: 'openid',
      client_id: this.clientId,
      tenant_uuid: request.tenantUuid,
      code,
      code_verifier: request.verifier,
      redirect_uri: request.redirectUri,
    })
    const response = await this.fetchImpl(SOMTODAY_TOKEN_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    })
    if (!response.ok) throw new Error(`Somtoday token exchange failed (HTTP ${response.status}).`)
    const token = await response.json() as SomtodayTokenResponse
    return this.credentialsFromToken(request.tenantUuid, token)
  }

  async refresh(accountId: string): Promise<SomtodayCredentials> {
    if (this.refreshPromise) return this.refreshPromise
    this.refreshPromise = this.refreshInternal(accountId)
    try {
      return await this.refreshPromise
    } finally {
      this.refreshPromise = undefined
    }
  }

  private async refreshInternal(accountId: string): Promise<SomtodayCredentials> {
    const credentials = await this.credentialStore.get(accountId)
    if (!credentials?.refreshToken) throw new Error('No usable Somtoday refresh token.')
    const body = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: credentials.refreshToken,
      client_id: this.clientId,
      scope: 'openid',
    })
    const response = await this.fetchImpl(SOMTODAY_TOKEN_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    })
    if (response.status === 400 || response.status === 401) {
      await this.credentialStore.clear(accountId)
      throw new Error('The Somtoday session expired. Reauthentication is required.')
    }
    if (!response.ok) throw new Error(`Somtoday token refresh failed (HTTP ${response.status}).`)
    const token = await response.json() as SomtodayTokenResponse
    const refreshed = await this.credentialsFromToken(
      credentials.tenantUuid ?? credentials.accountId,
      token,
      credentials.accountId,
      credentials.refreshToken,
    )
    await this.credentialStore.put(refreshed)
    return refreshed
  }

  async getAccessToken(accountId: string, forceRefresh = false): Promise<string> {
    const credentials = await this.credentialStore.get(accountId)
    if (!credentials) throw new Error('Somtoday is not connected.')
    const expiresAt = Date.parse(credentials.expiresAt)
    if (!forceRefresh && Number.isFinite(expiresAt) && expiresAt - 60_000 > Date.now()) {
      return credentials.accessToken
    }
    return (await this.refresh(accountId)).accessToken
  }

  private async credentialsFromToken(
    tenantUuid: string,
    token: SomtodayTokenResponse,
    accountId?: string,
    previousRefreshToken?: string,
  ): Promise<SomtodayCredentials> {
    if (!token.access_token) throw new Error('Somtoday returned no access token.')
    if (!token.refresh_token && !previousRefreshToken) {
      throw new Error('Somtoday returned no refresh token.')
    }
    const apiBaseUrl = validateSomtodayApiBase(
      token.somtoday_api_url ?? 'https://api.somtoday.nl',
    )
    const expiresIn = Number.isFinite(token.expires_in) ? Number(token.expires_in) : 3600
    const credentials: SomtodayCredentials = {
      accountId: accountId ?? 'somtoday-account',
      accessToken: token.access_token,
      refreshToken: token.refresh_token ?? previousRefreshToken,
      expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
      apiBaseUrl,
      tenantUuid,
    }
    await this.credentialStore.put(credentials)
    return credentials
  }

  async logout(accountId: string): Promise<void> {
    await this.credentialStore.clear(accountId)
  }

  async completeConnect(
    request: SomtodayOAuthRequest,
    code: string,
  ): Promise<SomtodayCredentials> {
    const credentials = await this.exchangeCode(request, code)
    await this.credentialStore.put(credentials)
    return credentials
  }
}
