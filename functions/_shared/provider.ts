import { SomtodayApiClient } from '../../src/providers/somtoday/api'
import { SomtodayAuth } from '../../src/providers/somtoday/auth'
import type {
  SomtodayCredentialStore,
  SomtodayCredentials,
} from '../../src/providers/somtoday/types'
import type { Env } from './env'
import { decryptJson, encryptJson, hashToken, readCookie } from './security'

export const SOMTODAY_ACCOUNT_ID = 'somtoday-account'
export const SESSION_COOKIE = '__Host-kuro_session'
export const OAUTH_COOKIE = '__Host-kuro_oauth'
export const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60
export const OAUTH_MAX_AGE_SECONDS = 5 * 60

interface SessionRow {
  encrypted_credentials: string
  school_name: string
  expires_at: number
}

export class D1SomtodayCredentialStore implements SomtodayCredentialStore {
  constructor(
    private readonly env: Env,
    private readonly sessionHash: string,
    private readonly schoolName?: string,
  ) {}

  async get(accountId?: string): Promise<SomtodayCredentials | undefined> {
    if (accountId && accountId !== SOMTODAY_ACCOUNT_ID) return undefined
    const row = await this.env.KURO_DB.prepare(
      'SELECT encrypted_credentials, school_name, expires_at FROM somtoday_sessions WHERE session_hash = ?',
    ).bind(this.sessionHash).first<SessionRow>()
    if (!row) return undefined
    if (row.expires_at <= Date.now()) {
      await this.clear()
      return undefined
    }
    return decryptJson<SomtodayCredentials>(
      row.encrypted_credentials,
      this.encryptionKey(),
    )
  }

  async put(credentials: SomtodayCredentials): Promise<void> {
    const existing = await this.env.KURO_DB.prepare(
      'SELECT school_name FROM somtoday_sessions WHERE session_hash = ?',
    ).bind(this.sessionHash).first<{ school_name: string }>()
    const encrypted = await encryptJson(credentials, this.encryptionKey())
    await this.env.KURO_DB.prepare(
      `INSERT INTO somtoday_sessions (session_hash, encrypted_credentials, school_name, expires_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(session_hash) DO UPDATE SET
         encrypted_credentials = excluded.encrypted_credentials,
         school_name = excluded.school_name,
         expires_at = excluded.expires_at`,
    ).bind(
      this.sessionHash,
      encrypted,
      this.schoolName ?? existing?.school_name ?? 'Somtoday',
      Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
    ).run()
  }

  async clear(accountId?: string): Promise<void> {
    if (accountId && accountId !== SOMTODAY_ACCOUNT_ID) return
    await this.env.KURO_DB.prepare(
      'DELETE FROM somtoday_sessions WHERE session_hash = ?',
    ).bind(this.sessionHash).run()
  }

  private encryptionKey(): string {
    const key = this.env.SOMTODAY_TOKEN_ENCRYPTION_KEY
    if (!key) throw new Error('Somtoday token encryption is not configured.')
    return key
  }
}

export interface WebSession {
  store: D1SomtodayCredentialStore
  credentials: SomtodayCredentials
  schoolName: string
}

export async function getWebSession(request: Request, env: Env): Promise<WebSession | undefined> {
  const sessionToken = readCookie(request, SESSION_COOKIE)
  const encryptionKey = env.SOMTODAY_TOKEN_ENCRYPTION_KEY
  if (!sessionToken || !encryptionKey) return undefined
  const sessionHash = await hashToken(sessionToken)
  const store = new D1SomtodayCredentialStore(env, sessionHash)
  const credentials = await store.get(SOMTODAY_ACCOUNT_ID)
  if (!credentials) return undefined
  const row = await env.KURO_DB.prepare(
    'SELECT school_name FROM somtoday_sessions WHERE session_hash = ?',
  ).bind(sessionHash).first<{ school_name: string }>()
  return {
    store,
    credentials,
    schoolName: row?.school_name ?? 'Somtoday',
  }
}

export function createSomtodayApi(env: Env, store: D1SomtodayCredentialStore): SomtodayApiClient {
  if (!env.SOMTODAY_WEB_CLIENT_ID) {
    throw new Error('Somtoday web client is not configured.')
  }
  const auth = new SomtodayAuth(store, fetch, env.SOMTODAY_WEB_CLIENT_ID)
  return new SomtodayApiClient({
    credentialStore: store,
    auth,
    accountId: SOMTODAY_ACCOUNT_ID,
    fetchImpl: fetch,
  })
}
