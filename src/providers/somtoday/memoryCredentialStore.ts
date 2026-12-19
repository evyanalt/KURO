import type {
  SomtodayCredentialStore,
  SomtodayCredentials,
} from './types'

export class InMemorySomtodayCredentialStore implements SomtodayCredentialStore {
  private readonly credentials = new Map<string, SomtodayCredentials>()

  async get(accountId?: string): Promise<SomtodayCredentials | undefined> {
    if (accountId) return this.credentials.get(accountId)
    return this.credentials.values().next().value
  }

  async put(credentials: SomtodayCredentials): Promise<void> {
    this.credentials.set(credentials.accountId, credentials)
  }

  async clear(accountId?: string): Promise<void> {
    if (accountId) {
      this.credentials.delete(accountId)
    } else {
      this.credentials.clear()
    }
  }
}
