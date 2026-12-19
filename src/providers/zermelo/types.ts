import type { ProviderResult } from '../types'

export const ZERMELO_ACCOUNT_ID = 'zermelo-account'

export type ZermeloUserType = 'student' | 'teacher'

export interface ZermeloCredentials {
  portal: string
  accessToken: string
  accountId: string
  userType: ZermeloUserType
  displayName?: string
}

export interface ZermeloCredentialStore {
  get(portal?: string): Promise<ZermeloCredentials | undefined>
  put(credentials: ZermeloCredentials): Promise<void>
  clear(portal?: string): Promise<void>
}

export interface ZermeloUser {
  userType: ZermeloUserType
  displayName?: string
}

export interface ZermeloApi {
  connect(portal: string, linkingCode: string): Promise<ProviderResult<ZermeloCredentials>>
}
