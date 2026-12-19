export interface SomtodayLink {
  id?: number | string
  rel?: string
  href?: string
  type?: string
}

export interface SomtodayWrapper {
  items?: unknown[]
  values?: unknown[]
}

export interface SomtodayItem {
  [key: string]: unknown
  id?: number | string
  links?: SomtodayLink[] | { items?: SomtodayLink[] }
  additionalObjects?: Record<string, unknown>
}

export interface SomtodayItemsResponse {
  items?: unknown[]
}

export interface SomtodayCredentials {
  accountId: string
  accessToken: string
  refreshToken?: string
  expiresAt: string
  apiBaseUrl: string
  tenantUuid?: string
}

export interface SomtodayCredentialStore {
  get(accountId?: string): Promise<SomtodayCredentials | undefined>
  put(credentials: SomtodayCredentials): Promise<void>
  clear(accountId?: string): Promise<void>
}

export interface SomtodayOAuthRequest {
  state: string
  verifier: string
  challenge: string
  tenantUuid: string
  redirectUri: string
  createdAt: number
  expiresAt: number
}

export interface SomtodayTokenResponse {
  access_token: string
  refresh_token?: string
  somtoday_api_url?: string
  somtoday_tenant?: string
  expires_in?: number
  scope?: string
  token_type?: string
}
