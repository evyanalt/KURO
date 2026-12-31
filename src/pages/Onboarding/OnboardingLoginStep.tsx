import { useEffect, useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Check } from 'lucide-react'
import type { OnboardingProviderId } from '../../lib/onboarding'
import {
  beginOnboardingLogin,
  clearPendingOnboardingLogin,
} from '../../lib/onboarding'
import type { StoredSomtodaySchool } from '../../lib/somtodaySchools'
import { isAndroidNative, somtodayBridge } from '../../providers/capacitor/SomtodayBridge'
import { zermeloBridge } from '../../providers/capacitor/ZermeloBridge'
import { connectNativeSomtoday } from '../../providers/capacitor/nativeSomtodayProvider'
import { getSomtodayWebStatus, startSomtodayWebConnect } from '../../providers/somtoday/webProvider'
import { connectZermeloWeb, getZermeloWebStatus } from '../../providers/zermelo/webProvider'
import { usePreferences } from '../../providers/PreferencesProvider'

interface OnboardingLoginStepProps {
  provider: OnboardingProviderId | null
  school: StoredSomtodaySchool | null
  onContinue: () => void
  onSkip: () => void
}

export function OnboardingLoginStep({
  provider,
  school,
  onContinue,
  onSkip,
}: OnboardingLoginStepProps) {
  const { t } = usePreferences()
  const queryClient = useQueryClient()
  const nativeAndroid = isAndroidNative()
  const [tenantUuid, setTenantUuid] = useState(school?.uuid ?? '')
  const [schoolName, setSchoolName] = useState(school?.name ?? '')
  const [zermeloPortal, setZermeloPortal] = useState(school?.zermeloPortal ?? '')
  const [linkingCode, setLinkingCode] = useState('')
  const [connecting, setConnecting] = useState(false)
  const [error, setError] = useState('')
  const somtodayStatus = useQuery({
    queryKey: ['somtoday-connection'],
    queryFn: async () => {
      if (!nativeAndroid) return getSomtodayWebStatus()
      return { ...(await somtodayBridge.getStatus()), canConnect: true }
    },
    enabled: provider === 'somtoday',
    retry: false,
  })
  const zermeloStatus = useQuery({
    queryKey: ['zermelo-connection'],
    queryFn: async () => nativeAndroid
      ? zermeloBridge.getStatus()
      : getZermeloWebStatus(),
    enabled: provider === 'zermelo',
    retry: false,
  })
  const connectionQuery = provider === 'somtoday' ? somtodayStatus : zermeloStatus
  const connected = Boolean(connectionQuery.data?.connected)
  const canConnect = nativeAndroid || (
    provider === 'somtoday'
      ? somtodayStatus.data?.canConnect === true
      : zermeloStatus.data !== undefined
        && 'canConnect' in zermeloStatus.data
        && zermeloStatus.data.canConnect === true
  )

  useEffect(() => {
    setTenantUuid(school?.uuid ?? '')
    setSchoolName(school?.name ?? '')
    setZermeloPortal(school?.zermeloPortal ?? '')
    setLinkingCode('')
    setError('')
  }, [provider, school?.name, school?.uuid, school?.zermeloPortal])

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!provider) return
    setConnecting(true)
    setError('')
    try {
      if (provider === 'somtoday') {
        if (nativeAndroid) {
          await connectNativeSomtoday(tenantUuid.trim(), schoolName.trim())
          await queryClient.invalidateQueries({ queryKey: ['somtoday-connection'] })
        } else {
          beginOnboardingLogin('somtoday')
          const { authorizationUrl } = await startSomtodayWebConnect(
            tenantUuid.trim(),
            schoolName.trim(),
          )
          window.location.assign(authorizationUrl)
        }
      } else {
        if (nativeAndroid) {
          await zermeloBridge.connect({
            portal: zermeloPortal.trim(),
            linkingCode: linkingCode.trim(),
          })
        } else {
          await connectZermeloWeb(zermeloPortal.trim(), linkingCode.trim())
        }
        setLinkingCode('')
        await queryClient.invalidateQueries({ queryKey: ['zermelo-connection'] })
      }
    } catch (cause) {
      clearPendingOnboardingLogin()
      setError(cause instanceof Error
        ? cause.message
        : t(provider === 'somtoday' ? 'login.connectError' : 'login.zermeloConnectError'))
    } finally {
      setConnecting(false)
    }
  }

  if (!provider) {
    return (
      <section className="onboarding-step-content" aria-label={t('onboarding.loginTitle')}>
        <p className="onboarding-message">{t('onboarding.loginNoProvider')}</p>
        <div className="onboarding-actions">
          <button type="button" className="theme-builder-action theme-builder-primary" onClick={onSkip}>
            {t('onboarding.continue')}<ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="onboarding-step-content" aria-label={t('onboarding.loginTitle')}>
      {school && (
        <p className="onboarding-selected-school">
          <Check size={17} aria-hidden="true" />
          <span>{school.alias ?? school.name}{school.city ? ` · ${school.city}` : ''}</span>
        </p>
      )}
      {connected ? (
        <p className="onboarding-selected-school" role="status">
          <Check size={17} aria-hidden="true" />
          <span>{t('onboarding.loginConnected', { provider: provider === 'somtoday' ? 'Somtoday' : 'Zermelo' })}</span>
        </p>
      ) : (
        <form className="onboarding-provider-login" onSubmit={(event) => void connect(event)}>
          {provider === 'somtoday' ? (
            <>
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
                  required
                  value={schoolName}
                  onChange={(event) => setSchoolName(event.target.value)}
                  autoComplete="organization"
                />
              </label>
            </>
          ) : (
            <>
              <label className="builder-field">
                <span>{t('login.zermeloPortal')}</span>
                <input
                  required
                  value={zermeloPortal}
                  onChange={(event) => setZermeloPortal(event.target.value)}
                  autoCapitalize="none"
                  autoCorrect="off"
                  autoComplete="off"
                />
              </label>
              <label className="builder-field">
                <span>{t('login.zermeloLinkingCode')}</span>
                <input
                  required
                  value={linkingCode}
                  onChange={(event) => setLinkingCode(event.target.value)}
                  autoCapitalize="characters"
                  autoCorrect="off"
                  autoComplete="off"
                />
              </label>
            </>
          )}
          {connectionQuery.isError && (
            <p className="settings-inline-error" role="alert">
              {connectionQuery.error instanceof Error
                ? connectionQuery.error.message
                : t('settings.connectionStatusUnavailable')}
            </p>
          )}
          {!nativeAndroid && connectionQuery.data && !canConnect && (
            <p className="onboarding-message" role="note">
              {provider === 'zermelo'
                ? t('login.zermeloBackendNotConfigured')
                : t('login.notAvailable')}
            </p>
          )}
          <button
            type="submit"
            className="theme-builder-action theme-builder-primary"
            disabled={connecting || connectionQuery.isLoading || (!nativeAndroid && connectionQuery.data !== undefined && !canConnect)}
          >
            {t(connecting ? 'login.connecting' : 'login.connect')}
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </form>
      )}
      {error && <p className="settings-inline-error" role="alert">{error}</p>}
      <div className="onboarding-actions">
        {connected && (
          <button type="button" className="theme-builder-action theme-builder-primary" onClick={onContinue}>
            {t('onboarding.continue')}<ArrowRight size={16} aria-hidden="true" />
          </button>
        )}
        <button type="button" className="seed-color-reset" onClick={onSkip}>{t('onboarding.skipLogin')}</button>
      </div>
    </section>
  )
}
