export interface Env {
  KURO_DB: D1Database
  KURO_PUBLIC_ORIGIN?: string
  SOMTODAY_WEB_CLIENT_ID?: string
  SOMTODAY_WEB_REDIRECT_URI?: string
  SOMTODAY_TOKEN_ENCRYPTION_KEY?: string
  ZERMELO_TOKEN_ENCRYPTION_KEY?: string
}

export interface WebAuthConfig {
  origin: string
  clientId: string
  redirectUri: string
  encryptionKey: string
}
