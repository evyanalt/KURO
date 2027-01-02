import {
  createOAuthRequest,
  SOMTODAY_AUTHORIZATION_ENDPOINT,
  SomtodayAuth,
} from '../../src/providers/somtoday/auth'
import type { ProviderResult } from '../../src/providers/types'
import type { HomeworkSnapshot } from '../../src/models/homework'
import type { GradeSnapshot } from '../../src/models/schoolwork'
import type { ScheduleDay } from '../../src/models/schedule'
import type { Env } from './env'
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  OAUTH_COOKIE,
  OAUTH_MAX_AGE_SECONDS,
  D1SomtodayCredentialStore,
  SOMTODAY_ACCOUNT_ID,
  createSomtodayApi,
  getWebSession,
} from './provider'
import {
  decryptJson,
  encryptJson,
  getWebAuthConfig,
  hashToken,
  isSameOriginRequest,
  jsonResponse,
  randomToken,
  readCookie,
  validateBrowserCallback,
  getWebPublicOrigin,
  WebAuthError,
  type WebOAuthAttempt,
} from './security'

interface OAuthAttemptRow {
  nonce_hash: string
  encrypted_payload: string
  expires_at: number
}

interface DateRange {
  startDate: string
  endDate: string
}

export const statusHandler: PagesFunction<Env> = async ({ request, env }) => {
  const config = getWebAuthConfig(env)
  const session = await getWebSession(request, env)
  return jsonResponse({
    connected: Boolean(session),
    schoolName: session?.schoolName,
    providerId: 'somtoday',
    canConnect: Boolean(config),
  })
}

export const startHandler: PagesFunction<Env> = async ({ request, env }) => {
  const config = getWebAuthConfig(env)
  if (!config) {
    return jsonResponse({ error: 'Somtoday web authentication is not configured.' }, 503)
  }
  if (!isSameOriginRequest(request, config.origin)) {
    return jsonResponse({ error: 'This request could not be verified.' }, 403)
  }

  const body = await readJsonBody(request)
  if (!body) return jsonResponse({ error: 'Invalid connection request.' }, 400)
  const tenantUuid = typeof body.tenantUuid === 'string' ? body.tenantUuid.trim() : ''
  const schoolName = typeof body.schoolName === 'string' ? body.schoolName.trim() : ''
  if (!isTenantUuid(tenantUuid)) {
    return jsonResponse({ error: 'Enter a valid Somtoday school UUID.' }, 400)
  }
  if (schoolName.length > 120) {
    return jsonResponse({ error: 'School name is too long.' }, 400)
  }

  const oauthRequest = await createOAuthRequest(tenantUuid, config.redirectUri)
  const nonce = randomToken()
  const stateHash = await hashToken(oauthRequest.state)
  const nonceHash = await hashToken(nonce)
  const attempt: WebOAuthAttempt = {
    ...oauthRequest,
    schoolName: schoolName || 'Somtoday',
  }
  const encryptedPayload = await encryptJson(attempt, config.encryptionKey)
  const now = Date.now()
  await env.KURO_DB.prepare(
    'DELETE FROM somtoday_oauth_attempts WHERE expires_at <= ?',
  ).bind(now).run()
  await env.KURO_DB.prepare(
    `INSERT INTO somtoday_oauth_attempts (state_hash, nonce_hash, encrypted_payload, expires_at)
     VALUES (?, ?, ?, ?)`,
  ).bind(
    stateHash,
    nonceHash,
    encryptedPayload,
    oauthRequest.expiresAt,
  ).run()

  const authorizationUrl = new URL(SOMTODAY_AUTHORIZATION_ENDPOINT)
  authorizationUrl.searchParams.set('redirect_uri', oauthRequest.redirectUri)
  authorizationUrl.searchParams.set('client_id', config.clientId)
  authorizationUrl.searchParams.set('response_type', 'code')
  authorizationUrl.searchParams.set('state', oauthRequest.state)
  authorizationUrl.searchParams.set('scope', 'openid')
  authorizationUrl.searchParams.set('tenant_uuid', tenantUuid)
  authorizationUrl.searchParams.set('session', 'no_session')
  authorizationUrl.searchParams.set('code_challenge', oauthRequest.challenge)
  authorizationUrl.searchParams.set('code_challenge_method', 'S256')

  const response = jsonResponse({ authorizationUrl: authorizationUrl.toString() })
  response.headers.append(
    'Set-Cookie',
    cookie(OAUTH_COOKIE, nonce, OAUTH_MAX_AGE_SECONDS),
  )
  return response
}

export const callbackHandler: PagesFunction<Env> = async ({ request, env }) => {
  const config = getWebAuthConfig(env)
  if (!config || new URL(request.url).origin !== config.origin) {
    return jsonResponse({ error: 'Somtoday web authentication is not configured.' }, 503)
  }
  const url = new URL(request.url)
  const state = url.searchParams.get('state')
  const nonce = readCookie(request, OAUTH_COOKIE)
  if (!state || !nonce) return callbackFailure(config.origin)

  const stateHash = await hashToken(state)
  const attemptRow = await env.KURO_DB.prepare(
    'SELECT nonce_hash, encrypted_payload, expires_at FROM somtoday_oauth_attempts WHERE state_hash = ?',
  ).bind(stateHash).first<OAuthAttemptRow>()
  if (
    !attemptRow
    || attemptRow.expires_at <= Date.now()
    || !constantTimeEqual(await hashToken(nonce), attemptRow.nonce_hash)
  ) return callbackFailure(config.origin)

  let attempt: WebOAuthAttempt
  let code: string
  try {
    attempt = await decryptJson<WebOAuthAttempt>(
      attemptRow.encrypted_payload,
      config.encryptionKey,
    )
    code = validateBrowserCallback(
      request.url,
      config.redirectUri,
      attempt,
    ).code
  } catch (error) {
    if (!(error instanceof WebAuthError)) throw error
    await deleteAttempt(env, stateHash)
    return callbackFailure(config.origin)
  }
  await deleteAttempt(env, stateHash)

  const sessionToken = randomToken()
  const sessionHash = await hashToken(sessionToken)
  const store = new D1SomtodayCredentialStore(env, sessionHash, attempt.schoolName)
  try {
    const auth = new SomtodayAuth(store, fetch, config.clientId)
    await auth.completeConnect(attempt, code)
  } catch {
    return callbackFailure(config.origin)
  }

  const response = Response.redirect(`${config.origin}/login?somtoday=connected`, 302)
  response.headers.set('Cache-Control', 'no-store')
  response.headers.set('Referrer-Policy', 'no-referrer')
  response.headers.append('Set-Cookie', cookie(SESSION_COOKIE, sessionToken, SESSION_MAX_AGE_SECONDS))
  response.headers.append('Set-Cookie', clearCookie(OAUTH_COOKIE))
  return response
}

export const timetableHandler: PagesFunction<Env> = async ({ request, env }) => {
  const config = getWebAuthConfig(env)
  if (!config) return jsonResponse({ error: 'Somtoday web authentication is not configured.' }, 503)
  const session = await getWebSession(request, env)
  if (!session) return jsonResponse({ ok: false, error: { code: 'UNAUTHORIZED', message: 'Connect Somtoday first.' } }, 401)
  const range = parseDateRange(new URL(request.url).searchParams)
  if (!range) return jsonResponse({ error: 'Invalid timetable date range.' }, 400)

  const result = await createSomtodayApi(env, session.store)
    .fetchTimetable(range.startDate, range.endDate)
  return providerResultResponse<ScheduleDay[]>(result)
}

export const homeworkHandler: PagesFunction<Env> = async ({ request, env }) => {
  const config = getWebAuthConfig(env)
  if (!config) return jsonResponse({ error: 'Somtoday web authentication is not configured.' }, 503)
  const session = await getWebSession(request, env)
  if (!session) return jsonResponse({ ok: false, error: { code: 'UNAUTHORIZED', message: 'Connect Somtoday first.' } }, 401)
  const range = parseDateRange(new URL(request.url).searchParams)
  if (!range) return jsonResponse({ error: 'Invalid homework date range.' }, 400)
  const cursor = parseHomeworkCursor(new URL(request.url).searchParams)
  if (cursor === null) return jsonResponse({ error: 'Invalid homework page cursor.' }, 400)

  const result = await createSomtodayApi(env, session.store)
    .fetchHomework(range.startDate, range.endDate, cursor)
  if (!result.ok) return providerResultResponse<HomeworkSnapshot>(result)
  return jsonResponse({ ok: true, data: result.data.snapshot })
}

export const gradesHandler: PagesFunction<Env> = async ({ request, env }) => {
  const config = getWebAuthConfig(env)
  if (!config) return jsonResponse({ error: 'Somtoday web authentication is not configured.' }, 503)
  const session = await getWebSession(request, env)
  if (!session) return jsonResponse({ ok: false, error: { code: 'UNAUTHORIZED', message: 'Connect Somtoday first.' } }, 401)

  const result = await createSomtodayApi(env, session.store).fetchGrades()
  if (!result.ok) return providerResultResponse<GradeSnapshot>(result)
  return jsonResponse({ ok: true, data: result.data })
}

export const refreshHandler: PagesFunction<Env> = async ({ request, env }) => {
  const config = getWebAuthConfig(env)
  if (!config) return jsonResponse({ error: 'Somtoday web authentication is not configured.' }, 503)
  if (!isSameOriginRequest(request, config.origin)) {
    return jsonResponse({ error: 'This request could not be verified.' }, 403)
  }
  const session = await getWebSession(request, env)
  if (!session) return jsonResponse({ error: 'Connect Somtoday first.' }, 401)
  const body = await readJsonBody(request)
  const range = body ? parseBodyDateRange(body) : undefined
  if (!range) return jsonResponse({ error: 'Invalid refresh date range.' }, 400)

  const api = createSomtodayApi(env, session.store)
  const [timetable, homework] = await Promise.all([
    api.fetchTimetable(range.startDate, range.endDate),
    api.fetchHomework(range.startDate, range.endDate),
  ])
  return jsonResponse({
    timetable,
    homework: homework.ok
      ? { ok: true, data: homework.data.snapshot }
      : homework,
  })
}

export const disconnectHandler: PagesFunction<Env> = async ({ request, env }) => {
  const origin = getWebPublicOrigin(env) ?? new URL(request.url).origin
  if (!isSameOriginRequest(request, origin)) {
    return jsonResponse({ error: 'This request could not be verified.' }, 403)
  }
  const sessionToken = readCookie(request, SESSION_COOKIE)
  if (sessionToken) {
    const sessionHash = await hashToken(sessionToken)
    const store = new D1SomtodayCredentialStore(env, sessionHash)
    await store.clear(SOMTODAY_ACCOUNT_ID)
  }
  const response = jsonResponse({ connected: false })
  response.headers.append('Set-Cookie', clearCookie(SESSION_COOKIE))
  response.headers.append('Set-Cookie', clearCookie(OAUTH_COOKIE))
  return response
}

function providerResultResponse<T>(result: ProviderResult<T>): Response {
  if (result.ok) return jsonResponse(result)
  const status = result.error.code === 'UNAUTHORIZED'
    ? 401
    : result.error.code === 'RATE_LIMITED'
      ? 429
      : 502
  return jsonResponse(result, status)
}

function parseDateRange(params: URLSearchParams): DateRange | undefined {
  return validateDateRange(params.get('startDate'), params.get('endDate'))
}

function parseHomeworkCursor(params: URLSearchParams):
  | NonNullable<HomeworkSnapshot['nextPage']>
  | null
  | undefined {
  const keys = ['appointmentOffset', 'dayOffset', 'weekOffset'] as const
  const cursor: NonNullable<HomeworkSnapshot['nextPage']> = {}
  let hasCursor = false
  for (const key of keys) {
    const value = params.get(key)
    if (value === null) continue
    const offset = Number(value)
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > 10_000_000) return null
    cursor[key] = offset
    hasCursor = true
  }
  return hasCursor ? cursor : undefined
}

function parseBodyDateRange(body: Record<string, unknown>): DateRange | undefined {
  return validateDateRange(body.startDate, body.endDate)
}

function validateDateRange(startValue: unknown, endValue: unknown): DateRange | undefined {
  if (
    typeof startValue !== 'string'
    || typeof endValue !== 'string'
    || !isDate(startValue)
    || !isDate(endValue)
    || endValue < startValue
  ) return undefined
  const start = Date.parse(`${startValue}T00:00:00Z`)
  const end = Date.parse(`${endValue}T00:00:00Z`)
  if ((end - start) / 86_400_000 > 30) return undefined
  return { startDate: startValue, endDate: endValue }
}

function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function isTenantUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

async function readJsonBody(request: Request): Promise<Record<string, unknown> | undefined> {
  if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) {
    return undefined
  }
  try {
    const value: unknown = await request.json()
    return typeof value === 'object' && value !== null && !Array.isArray(value)
      ? value as Record<string, unknown>
      : undefined
  } catch {
    return undefined
  }
}

async function deleteAttempt(env: Env, stateHash: string): Promise<void> {
  await env.KURO_DB.prepare(
    'DELETE FROM somtoday_oauth_attempts WHERE state_hash = ?',
  ).bind(stateHash).run()
}

function cookie(name: string, value: string, maxAge: number): string {
  return `${name}=${value}; Path=/; Max-Age=${maxAge}; Secure; HttpOnly; SameSite=Lax`
}

function clearCookie(name: string): string {
  return `${name}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax`
}

function callbackFailure(origin: string): Response {
  const response = Response.redirect(`${origin}/login?somtoday=failed`, 302)
  response.headers.set('Cache-Control', 'no-store')
  response.headers.set('Referrer-Policy', 'no-referrer')
  response.headers.append('Set-Cookie', clearCookie(OAUTH_COOKIE))
  return response
}

function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false
  let difference = 0
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index)
  }
  return difference === 0
}
