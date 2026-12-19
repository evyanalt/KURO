import { useEffect, useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, ExternalLink, LogIn } from 'lucide-react'
import { usePreferences } from '../../providers/PreferencesProvider'
import {
  getActiveProviderId,
  hasActiveProviderSelection,
  setActiveProviderId,
} from '../../providers/activeProvider'
import type { ScheduleProviderId } from '../../providers/types'
import {
  isAndroidNative,
  somtodayBridge,
} from '../../providers/capacitor/SomtodayBridge'
import { connectNativeSomtoday } from '../../providers/capacitor/nativeSomtodayProvider'

export function LoginPage() {
  const { t } = usePreferences()
  const queryClient = useQueryClient()
  const [activeProvider, setActiveProvider] = useState<ScheduleProviderId>(getActiveProviderId)
  const [tenantUuid, setTenantUuid] = useState('')
  const [schoolName, setSchoolName] = useState('')
  const [connectError, setConnectError] = useState('')
  const [connecting, setConnecting] = useState(false)
  const nativeAndroid = isAndroidNative()
  const connectionQuery = useQuery({
    queryKey: ['native-connection'],
    queryFn: () => somtodayBridge.getStatus(),
    enabled: nativeAndroid,
  })
  const loginResultQuery = useQuery<string | null>({
    queryKey: ['native-login-result'],
    queryFn: async () => null,
    enabled: false,
    initialData: null,
  })
  const connected = Boolean(connectionQuery.data?.connected)

  useEffect(() => {
    if (connected && !hasActiveProviderSelection()) {
      setActiveProvider('somtoday')
      setActiveProviderId('somtoday')
    }
  }, [connected])

  useEffect(() => {
    const updateProvider = (event: Event) => {
      if (!(event instanceof CustomEvent)) return
      const providerId: unknown = event.detail
      if (providerId === 'mock' || providerId === 'somtoday' || providerId === 'zermelo') {
        setActiveProvider(providerId)
      }
    }
    window.addEventListener('kuro-provider-changed', updateProvider)
    return () => window.removeEventListener('kuro-provider-changed', updateProvider)
  }, [])

  function selectProvider(providerId: ScheduleProviderId) {
    setActiveProviderId(providerId)
    setActiveProvider(providerId)
  }

  async function connectSomtoday(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setConnectError('')
    setConnecting(true)
    try {
      await connectNativeSomtoday(tenantUuid.trim(), schoolName.trim())
    } catch (error) {
      setConnectError(error instanceof Error ? error.message : t('login.connectError'))
    } finally {
      setConnecting(false)
    }
  }

  async function disconnectSomtoday() {
    setConnectError('')
    try {
      await somtodayBridge.disconnect()
      queryClient.removeQueries({ queryKey: ['schedule'] })
      queryClient.removeQueries({ queryKey: ['schedule-range'] })
      queryClient.removeQueries({ queryKey: ['native-homework'] })
      selectProvider('mock')
      await queryClient.invalidateQueries({ queryKey: ['native-connection'] })
    } catch (error) {
      setConnectError(error instanceof Error ? error.message : t('login.disconnectError'))
    }
  }

  return (
    <section className="login-page">
      <header className="page-header">
        <div>
          <span className="page-kicker">{t('login.eyebrow')}</span>
          <h1>{t('login.title')}</h1>
        </div>
        <span className="header-icon"><LogIn size={21} aria-hidden="true" /></span>
      </header>
      <p className="page-subtitle">{t('login.description')}</p>
      {!nativeAndroid && <p className="login-status-note" role="note">{t('login.notAvailable')}</p>}
      {nativeAndroid && loginResultQuery.data && (
        <p className="login-status-note" role="alert">{loginResultQuery.data}</p>
      )}

      <div className="provider-grid">
        <article className="provider-card">
          <div className="provider-mark provider-mark-mock">M</div>
          <div>
            <h2>Demo</h2>
            <p>{t('login.mockDetail')}</p>
            <span className="provider-status-badge">
              {activeProvider === 'mock' ? t('login.active') : t('login.available')}
            </span>
          </div>
          <button type="button" onClick={() => selectProvider('mock')}>
            <span>{activeProvider === 'mock' ? t('login.active') : t('login.useMock')}</span>
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        </article>
        <article className="provider-card">
          <div className="provider-mark provider-mark-somtoday">S</div>
          <div>
            <h2>Somtoday</h2>
            <p>{t('login.somtodayDetail')}</p>
            <span className="provider-status-badge">
              {connected
                ? connectionQuery.data?.schoolName || t('login.connected')
                : connectionQuery.isLoading
                  ? t('login.checking')
                  : t('settings.notConnected')}
            </span>
          </div>
          {nativeAndroid && connected ? (
            <>
              <button type="button" onClick={() => selectProvider('somtoday')}>
                <span>{activeProvider === 'somtoday' ? t('login.active') : t('login.useSomtoday')}</span>
                <ArrowRight size={17} aria-hidden="true" />
              </button>
              <button type="button" onClick={() => void disconnectSomtoday()}>
                <span>{t('login.disconnect')}</span>
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </>
          ) : nativeAndroid ? (
            <form className="native-connect-form" onSubmit={(event) => void connectSomtoday(event)}>
              <label className="builder-field">
                <span>{t('login.schoolUuid')}</span>
                <input
                  required
                  value={tenantUuid}
                  onChange={(event) => setTenantUuid(event.target.value)}
                  autoCapitalize="none"
                  autoCorrect="off"
                  autoComplete="off"
                />
              </label>
              <label className="builder-field">
                <span>{t('login.schoolName')}</span>
                <input
                  value={schoolName}
                  onChange={(event) => setSchoolName(event.target.value)}
                  autoComplete="organization"
                />
              </label>
              <button type="submit" disabled={connecting}>
                <span>{t(connecting ? 'login.connecting' : 'login.connect')}</span>
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </form>
          ) : (
            <button type="button" onClick={() => selectProvider('somtoday')} disabled>
              <span>{t('login.connect')}</span>
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          )}
          {connectError && <p className="login-status-note" role="alert">{connectError}</p>}
        </article>
        <article className="provider-card">
          <div className="provider-mark provider-mark-zermelo">Z</div>
          <div>
            <h2>Zermelo</h2>
            <p>{t('login.zermeloDetail')}</p>
            <span className="provider-status-badge">{t('settings.notConnected')}</span>
          </div>
          <button type="button" disabled>
            <span>{t('login.connect')}</span>
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        </article>
      </div>
      <a className="provider-reference" href="https://github.com/evyanalt/KURO" target="_blank" rel="noreferrer">
        <ExternalLink size={15} aria-hidden="true" />
        KURO on GitHub
      </a>
    </section>
  )
}
