import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, ExternalLink, LogIn } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import somtodayIconUrl from '../../../media/brand/somtoday.svg?url'
import zermeloLogoUrl from '../../../media/brand/zermelo.svg?url'
import AgentRelay from '../../components/AgentRelay'
import { usePreferences } from '../../providers/PreferencesProvider'
import {
  getActiveProviderId,
  hasActiveProviderSelection,
  setActiveProviderId,
} from '../../providers/activeProvider'
import type { ScheduleProviderId } from '../../providers/types'
import { getScheduleProvider } from '../../providers/registry'
import {
  isAndroidNative,
  somtodayBridge,
} from '../../providers/capacitor/SomtodayBridge'
import { zermeloBridge } from '../../providers/capacitor/ZermeloBridge'
import { connectNativeSomtoday } from '../../providers/capacitor/nativeSomtodayProvider'
import {
  getSomtodayWebStatus,
  startSomtodayWebConnect,
} from '../../providers/somtoday/webProvider'
import { connectZermeloWeb, getZermeloWebStatus } from '../../providers/zermelo/webProvider'
import {
  loadSomtodaySchools,
  readStoredSomtodaySchool,
  saveStoredSomtodaySchool,
} from '../../lib/somtodaySchools'
import {
  clearPendingOnboardingLogin,
  getPendingOnboardingProvider,
} from '../../lib/onboarding'

export function LoginPage() {
  const { t } = usePreferences()
  const queryClient = useQueryClient()
  const [activeProvider, setActiveProvider] = useState<ScheduleProviderId>(getActiveProviderId)
  const [preferredSomtodaySchool] = useState(() => readStoredSomtodaySchool().school)
  const [tenantUuid, setTenantUuid] = useState(preferredSomtodaySchool?.uuid ?? '')
  const [schoolName, setSchoolName] = useState(preferredSomtodaySchool?.name ?? '')
  const [zermeloPortal, setZermeloPortal] = useState(preferredSomtodaySchool?.zermeloPortal ?? '')
  const zermeloPortalEdited = useRef(false)
  const [zermeloLinkingCode, setZermeloLinkingCode] = useState('')
  const [zermeloError, setZermeloError] = useState('')
  const [zermeloReconnecting, setZermeloReconnecting] = useState(false)
  const [connectError, setConnectError] = useState('')
  const [connecting, setConnecting] = useState(false)
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const onboardingFinished = useRef(false)
  const onboardingProvider = getPendingOnboardingProvider()
  const nativeAndroid = isAndroidNative()
  const connectionQuery = useQuery({
    queryKey: ['somtoday-connection'],
    queryFn: async () => {
      if (!nativeAndroid) return getSomtodayWebStatus()
      const status = await somtodayBridge.getStatus()
      return { ...status, canConnect: true }
    },
    retry: false,
  })
  const zermeloConnectionQuery = useQuery({
    queryKey: ['zermelo-connection'],
    queryFn: async () => nativeAndroid
      ? zermeloBridge.getStatus()
      : getZermeloWebStatus(),
    retry: false,
  })
  const loginResultQuery = useQuery<string | null>({
    queryKey: ['native-login-result'],
    queryFn: async () => null,
    enabled: false,
    initialData: null,
  })
  const connected = Boolean(connectionQuery.data?.connected)
  const canConnect = nativeAndroid || connectionQuery.data?.canConnect === true
  const zermeloConnected = Boolean(zermeloConnectionQuery.data?.connected)
  const canConnectZermelo = nativeAndroid || (
    zermeloConnectionQuery.data !== undefined
    && 'canConnect' in zermeloConnectionQuery.data
    && zermeloConnectionQuery.data.canConnect === true
  )

  useEffect(() => {
    if (!preferredSomtodaySchool || preferredSomtodaySchool.zermeloPortal) return
    let active = true
    void loadSomtodaySchools().then((schools) => {
      if (!active) return
      const school = schools.find((entry) => entry.uuid === preferredSomtodaySchool.uuid)
      if (!school) return
      if (!zermeloPortalEdited.current) setZermeloPortal(school.zermeloPortal ?? '')
      try {
        saveStoredSomtodaySchool(school)
      } catch (error) {
        setZermeloError(error instanceof Error ? error.message : t('settings.schoolSaveError'))
      }
    }).catch((error: unknown) => {
      if (active) {
        setZermeloError(t('settings.schoolListLoadErrorDetail', {
          error: error instanceof Error ? error.message : t('settings.schoolListLoadError'),
        }))
      }
    })
    return () => { active = false }
  }, [preferredSomtodaySchool, t])

  useEffect(() => {
    if (!hasActiveProviderSelection()) {
      if (connected) {
        setActiveProvider('somtoday')
        setActiveProviderId('somtoday')
      } else if (zermeloConnected) {
        setActiveProvider('zermelo')
        setActiveProviderId('zermelo')
      }
    }
  }, [connected, zermeloConnected])

  useEffect(() => {
    const requestedProvider = searchParams.get('provider')
    if (requestedProvider === 'somtoday' || requestedProvider === 'zermelo') {
      selectProvider(requestedProvider)
    }
  }, [searchParams])

  useEffect(() => {
    const result = searchParams.get('somtoday')
    if (result === 'failed') {
      setConnectError(t('login.webAuthError'))
      setSearchParams({}, { replace: true })
    } else if (result === 'connected' && connected) {
      selectProvider('somtoday')
      if (getPendingOnboardingProvider() === 'somtoday') {
        finishOnboardingLogin()
      } else {
        setSearchParams({}, { replace: true })
      }
    }
  }, [connected, searchParams, setSearchParams, t])

  useEffect(() => {
    if (onboardingProvider === 'somtoday' && connected) finishOnboardingLogin()
    if (onboardingProvider === 'zermelo' && zermeloConnected) finishOnboardingLogin()
  }, [connected, onboardingProvider, zermeloConnected])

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

  function finishOnboardingLogin() {
    if (onboardingFinished.current) return
    onboardingFinished.current = true
    clearPendingOnboardingLogin()
    navigate('/onboarding?step=login', { replace: true })
  }

  function returnToOnboarding() {
    clearPendingOnboardingLogin()
    navigate('/onboarding?step=login')
  }

  function selectRelayProvider(providerId: string) {
    if (providerId === 'mock' || providerId === 'somtoday' || providerId === 'zermelo') {
      selectProvider(providerId)
    }
  }

  async function connectSomtoday(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setConnectError('')
    setConnecting(true)
    try {
      if (nativeAndroid) {
        await connectNativeSomtoday(tenantUuid.trim(), schoolName.trim())
        if (getPendingOnboardingProvider() === 'somtoday') finishOnboardingLogin()
      } else {
        const { authorizationUrl } = await startSomtodayWebConnect(
          tenantUuid.trim(),
          schoolName.trim(),
        )
        window.location.assign(authorizationUrl)
      }
    } catch (error) {
      setConnectError(error instanceof Error ? error.message : t('login.connectError'))
    } finally {
      setConnecting(false)
    }
  }

  async function disconnectSomtoday() {
    setConnectError('')
    try {
      if (nativeAndroid) {
        await somtodayBridge.disconnect()
      } else {
        await getScheduleProvider('somtoday').disconnect?.()
      }
      queryClient.removeQueries({ queryKey: ['schedule'] })
      queryClient.removeQueries({ queryKey: ['schedule-range'] })
      queryClient.removeQueries({ queryKey: ['somtoday-homework'] })
      selectProvider('mock')
      await queryClient.invalidateQueries({ queryKey: ['somtoday-connection'] })
    } catch (error) {
      setConnectError(error instanceof Error ? error.message : t('login.disconnectError'))
    }
  }

  async function connectZermelo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setZermeloError('')
    setConnecting(true)
    try {
      if (nativeAndroid) {
        await zermeloBridge.connect({
          portal: zermeloPortal.trim(),
          linkingCode: zermeloLinkingCode.trim(),
        })
      } else {
        await connectZermeloWeb(zermeloPortal.trim(), zermeloLinkingCode.trim())
      }
      setZermeloLinkingCode('')
      setZermeloReconnecting(false)
      await queryClient.invalidateQueries({ queryKey: ['zermelo-connection'] })
      queryClient.removeQueries({ queryKey: ['schedule'] })
      queryClient.removeQueries({ queryKey: ['schedule-range'] })
      selectProvider('zermelo')
      if (getPendingOnboardingProvider() === 'zermelo') finishOnboardingLogin()
    } catch (error) {
      setZermeloError(error instanceof Error ? error.message : t('login.zermeloConnectError'))
    } finally {
      setConnecting(false)
    }
  }

  async function disconnectZermelo() {
    setZermeloError('')
    try {
      if (nativeAndroid) await zermeloBridge.disconnect()
      else await getScheduleProvider('zermelo').disconnect?.()
      queryClient.removeQueries({ queryKey: ['schedule'] })
      queryClient.removeQueries({ queryKey: ['schedule-range'] })
      selectProvider('mock')
      await queryClient.invalidateQueries({ queryKey: ['zermelo-connection'] })
    } catch (error) {
      setZermeloError(error instanceof Error ? error.message : t('login.zermeloDisconnectError'))
    }
  }

  return (
    <section className="login-page">
      {onboardingProvider && (
        <button type="button" className="onboarding-login-back" onClick={returnToOnboarding}>
          {t('onboarding.backToSetup')}
        </button>
      )}
      <header className="page-header">
        <div>
          <span className="page-kicker">{t('login.eyebrow')}</span>
          <h1>{t('login.title')}</h1>
        </div>
        <span className="header-icon"><LogIn size={21} aria-hidden="true" /></span>
      </header>
      <p className="page-subtitle">{t('login.description')}</p>
      {nativeAndroid && loginResultQuery.data && (
        <p className="login-status-note" role="alert">{loginResultQuery.data}</p>
      )}

      <div className="login-provider-selector">
        <AgentRelay
          agents={[
            {
              id: 'mock',
              name: 'Demo',
              task: t('login.available'),
              color: '#7965c1',
            },
            {
              id: 'somtoday',
              name: 'Somtoday',
              task: connected
                ? t('login.connected')
                : connectionQuery.isLoading
                  ? t('login.checking')
                  : t('settings.notConnected'),
              color: '#d46b8c',
              icon: <img src={somtodayIconUrl} alt="" />,
              disabled: !connected,
            },
            {
              id: 'zermelo',
              name: 'Zermelo',
              task: zermeloConnected
                ? t('login.connected')
                : zermeloConnectionQuery.isLoading
                  ? t('login.checking')
                  : t('settings.notConnected'),
              color: '#628dc7',
              icon: (
                <svg viewBox="50 0 60 53" aria-hidden="true" focusable="false">
                  <image href={zermeloLogoUrl} width="173.4" height="90" />
                </svg>
              ),
              disabled: !zermeloConnected,
            },
          ]}
          value={activeProvider}
          onChange={selectRelayProvider}
          label={t('login.scheduleSource')}
        />
      </div>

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
          {connected ? (
            <button type="button" onClick={() => void disconnectSomtoday()}>
              <span>{t('login.disconnect')}</span>
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          ) : canConnect ? (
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
          {!connected && !canConnect && (
            <p className="login-status-note" role="note">{t('login.notAvailable')}</p>
          )}
          {connectError && <p className="login-status-note" role="alert">{connectError}</p>}
        </article>
        <article className="provider-card">
          <div className="provider-mark provider-mark-zermelo">Z</div>
          <div>
            <h2>Zermelo</h2>
            <p>{t('login.zermeloDetail')}</p>
            <span className="provider-status-badge">
              {zermeloConnected
                ? zermeloConnectionQuery.data?.portal || zermeloConnectionQuery.data?.displayName || t('login.connected')
                : zermeloConnectionQuery.isLoading
                  ? t('login.checking')
                  : t('settings.notConnected')}
            </span>
          </div>
          {zermeloConnected ? (
            <>
              <button type="button" onClick={() => setZermeloReconnecting((value) => !value)}>
                <span>{t(zermeloReconnecting ? 'login.cancelReconnect' : 'login.reconnect')}</span>
                <ArrowRight size={17} aria-hidden="true" />
              </button>
              <button type="button" onClick={() => void disconnectZermelo()}>
                <span>{t('login.disconnect')}</span>
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </>
          ) : null}
          {(!zermeloConnected || zermeloReconnecting) && (
            <form className="native-connect-form" onSubmit={(event) => void connectZermelo(event)}>
              <label className="builder-field">
                <span>{t('login.zermeloPortal')}</span>
                <input
                  required
                  value={zermeloPortal}
                  onChange={(event) => {
                    zermeloPortalEdited.current = true
                    setZermeloPortal(event.target.value)
                  }}
                  autoCapitalize="none"
                  autoCorrect="off"
                  autoComplete="off"
                />
              </label>
              <label className="builder-field">
                <span>{t('login.zermeloLinkingCode')}</span>
                <input
                  required
                  value={zermeloLinkingCode}
                  onChange={(event) => setZermeloLinkingCode(event.target.value)}
                  autoCapitalize="characters"
                  autoCorrect="off"
                  autoComplete="off"
                />
              </label>
              <button type="submit" disabled={connecting}>
                <span>{t(connecting ? 'login.connecting' : 'login.connect')}</span>
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </form>
          )}
          {!nativeAndroid && !canConnectZermelo && !zermeloConnectionQuery.isLoading && (
            <p className="login-status-note" role="note">
              {t(zermeloConnectionQuery.isError
                ? 'login.zermeloBackendUnavailable'
                : 'login.zermeloBackendNotConfigured')}
            </p>
          )}
          {zermeloError && <p className="login-status-note" role="alert">{zermeloError}</p>}
        </article>
      </div>
      <a className="provider-reference" href="https://github.com/evyanalt/KURO" target="_blank" rel="noreferrer">
        <ExternalLink size={15} aria-hidden="true" />
        KURO on GitHub
      </a>
    </section>
  )
}
