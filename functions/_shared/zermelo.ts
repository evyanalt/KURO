import { ZermeloApiClient } from '../../src/providers/zermelo/api'
import type {
  ZermeloCredentials,
  ZermeloCredentialStore,
} from '../../src/providers/zermelo/types'
import { ZERMELO_ACCOUNT_ID } from '../../src/providers/zermelo/types'
import type { ProviderResult } from '../../src/providers/types'
import type { Env } from './env'
import {
  decryptJson,
  encryptJson,
  getWebPublicOrigin,
  hashToken,
  isSameOriginRequest,
  jsonResponse,
  randomToken,
  readCookie,
} from './security'

export const ZERMELO_SESSION_COOKIE = '__Host-kuro_zermelo_session'
const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60

interface SessionRow {
  encrypted_credentials: string
  expires_at: number
}

export class D1ZermeloCredentialStore implements ZermeloCredentialStore {
  constructor(
    private readonly env: Env,
    private readonly sessionHash: string,
  ) {}

  async get(portal?: string): Promise<ZermeloCredentials | undefined> {
    const row = await this.env.KURO_DB.prepare(
      'SELECT encrypted_credentials, expires_at FROM zermelo_sessions WHERE session_hash = ?',
    ).bind(this.sessionHash).first<SessionRow>()
    if (!row) return undefined
    if (row.expires_at <= Date.now()) {
      await this.clear()
      return undefined
    }
    const credentials = await decryptJson<ZermeloCredentials>(
      row.encrypted_credentials,
      this.encryptionKey(),
    )
    return !portal || credentials.portal === portal ? credentials : undefined
  }

  async put(credentials: ZermeloCredentials): Promise<void> {
    const encrypted = await encryptJson(credentials, this.encryptionKey())
    await this.env.KURO_DB.prepare(
      `INSERT INTO zermelo_sessions (session_hash, encrypted_credentials, portal, expires_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(session_hash) DO UPDATE SET
         encrypted_credentials = excluded.encrypted_credentials,
         portal = excluded.portal,
         expires_at = excluded.expires_at`,
    ).bind(
      this.sessionHash,
      encrypted,
      credentials.portal,
      Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
    ).run()
  }

  async clear(portal?: string): Promise<void> {
    if (portal) {
      await this.env.KURO_DB.prepare(
        'DELETE FROM zermelo_sessions WHERE session_hash = ? AND portal = ?',
      ).bind(this.sessionHash, portal).run()
      return
    }
    await this.env.KURO_DB.prepare(
      'DELETE FROM zermelo_sessions WHERE session_hash = ?',
    ).bind(this.sessionHash).run()
  }

  private encryptionKey(): string {
    const key = this.env.ZERMELO_TOKEN_ENCRYPTION_KEY
    if (!key || !isValidEncryptionKey(key)) {
      throw new Error('Zermelo token encryption is not configured.')
    }
    return key
  }
}

export const zermeloStatusHandler: PagesFunction<Env> = async ({ request, env }) => {
  const session = await getZermeloSession(request, env)
  return jsonResponse({
    connected: Boolean(session),
    portal: session?.credentials.portal,
    displayName: session?.credentials.displayName,
    userType: session?.credentials.userType,
    accountId: session?.credentials.accountId,
    canConnect: Boolean(getWebPublicOrigin(env) && isValidEncryptionKey(env.ZERMELO_TOKEN_ENCRYPTION_KEY)),
    capabilities: { homework: false },
  })
}

export const zermeloConnectHandler: PagesFunction<Env> = async ({ request, env }) => {
  const origin = getWebPublicOrigin(env)
  if (!origin || !isValidEncryptionKey(env.ZERMELO_TOKEN_ENCRYPTION_KEY)) {
    return jsonResponse({ error: 'Zermelo web connection is not configured.' }, 503)
  }
  if (!isSameOriginRequest(request, origin)) {
    return jsonResponse({ error: 'This request could not be verified.' }, 403)
  }
  const body = await readRequestBody(request)
  if (!body || typeof body.portal !== 'string' || typeof body.linkingCode !== 'string') {
    return jsonResponse({ error: 'Enter the Zermelo portal and linking code.' }, 400)
  }

  const sessionToken = readCookie(request, ZERMELO_SESSION_COOKIE) ?? randomToken()
  const sessionHash = await hashToken(sessionToken)
  const store = new D1ZermeloCredentialStore(env, sessionHash)
  const result = await new ZermeloApiClient({ credentialStore: store }).connect(
    body.portal,
    body.linkingCode,
  )
  if (!result.ok) return providerResultResponse(result)

  const response = jsonResponse({
    connected: true,
    portal: result.data.portal,
    displayName: result.data.displayName,
    userType: result.data.userType,
  })
  response.headers.append(
    'Set-Cookie',
    `${ZERMELO_SESSION_COOKIE}=${sessionToken}; Path=/; Max-Age=${SESSION_MAX_AGE_SECONDS}; Secure; HttpOnly; SameSite=Lax`,
  )
  return response
}

export const zermeloTimetableHandler: PagesFunction<Env> = async ({ request, env }) => {
  const session = await getZermeloSession(request, env)
  if (!session) {
    return jsonResponse({
      ok: false,
      error: { code: 'UNAUTHORIZED', message: 'Connect Zermelo first.' },
    }, 401)
  }

  const url = new URL(request.url)
  const range = validateDateRange(url.searchParams.get('startDate'), url.searchParams.get('endDate'))
  if (!range) return jsonResponse({ error: 'Invalid timetable date range.' }, 400)
  const timezone = url.searchParams.get('timeZone') || 'Europe/Amsterdam'
  if (!isTimeZone(timezone)) return jsonResponse({ error: 'Invalid timetable time zone.' }, 400)

  const result = await new ZermeloApiClient({
    credentialStore: session.store,
    timezone,
  }).fetchTimetable(range.startDate, range.endDate)
  return providerResultResponse(result)
}

export const zermeloDisconnectHandler: PagesFunction<Env> = async ({ request, env }) => {
  const origin = getWebPublicOrigin(env)
  if (!origin || !isSameOriginRequest(request, origin)) {
    return jsonResponse({ error: 'This request could not be verified.' }, 403)
  }
  const sessionToken = readCookie(request, ZERMELO_SESSION_COOKIE)
  if (sessionToken) {
    const store = new D1ZermeloCredentialStore(env, await hashToken(sessionToken))
    await store.clear()
  }
  const response = jsonResponse({ connected: false })
  response.headers.append(
    'Set-Cookie',
    `${ZERMELO_SESSION_COOKIE}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax`,
  )
  return response
}

async function getZermeloSession(request: Request, env: Env) {
  if (!isValidEncryptionKey(env.ZERMELO_TOKEN_ENCRYPTION_KEY)) return undefined
  const sessionToken = readCookie(request, ZERMELO_SESSION_COOKIE)
  if (!sessionToken) return undefined
  const store = new D1ZermeloCredentialStore(env, await hashToken(sessionToken))
  const credentials = await store.get(ZERMELO_ACCOUNT_ID)
  return credentials ? { store, credentials } : undefined
}

function providerResultResponse<T>(result: ProviderResult<T>): Response {
  if (result.ok) return jsonResponse(result)
  const status = result.error.code === 'UNAUTHORIZED'
    ? 401
    : result.error.code === 'RATE_LIMITED'
      ? 429
      : result.error.code === 'INVALID_RESPONSE'
        ? 400
        : 502
  return jsonResponse(result, status)
}

async function readRequestBody(request: Request): Promise<Record<string, string> | undefined> {
  const contentLength = Number(request.headers.get('Content-Length') ?? 0)
  if (contentLength > 4096 || !request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) {
    return undefined
  }
  try {
    const value: unknown = await request.json()
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined
    const body = value as Record<string, unknown>
    if (
      typeof body.portal !== 'string'
      || body.portal.length > 128
      || typeof body.linkingCode !== 'string'
      || body.linkingCode.length > 512
    ) return undefined
    return { portal: body.portal, linkingCode: body.linkingCode }
  } catch {
    return undefined
  }
}

function validateDateRange(
  startValue: string | null,
  endValue: string | null,
): { startDate: string; endDate: string } | undefined {
  if (!startValue || !endValue || !isDate(startValue) || !isDate(endValue) || endValue < startValue) {
    return undefined
  }
  const length = (Date.parse(`${endValue}T00:00:00Z`) - Date.parse(`${startValue}T00:00:00Z`))
    / 86_400_000
  return length <= 30 ? { startDate: startValue, endDate: endValue } : undefined
}

function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value })
    return true
  } catch {
    return false
  }
}

function isValidEncryptionKey(value?: string): boolean {
  if (!value) return false
  try {
    return atob(value).length === 32
  } catch {
    return false
  }
}
