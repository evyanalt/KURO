import { useState, type ChangeEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Bell, Camera, Info, Languages, LayoutGrid, Link2, Monitor, Moon, Palette, RotateCcw, Sun, UserRound, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { usePreferences } from '../../providers/PreferencesProvider'
import { defaultSeedColor } from '../../lib/theme'
import { isAndroidNative, somtodayBridge } from '../../providers/capacitor/SomtodayBridge'
import { zermeloBridge } from '../../providers/capacitor/ZermeloBridge'
import { getSomtodayWebStatus } from '../../providers/somtoday/webProvider'
import { getZermeloWebStatus } from '../../providers/zermelo/webProvider'
import { clearStoredSomtodaySchool } from '../../lib/somtodaySchools'
import {
  defaultNotificationPreferences,
  readNotificationPreferences,
  readProfileImage,
  removeProfileImage,
  saveNotificationPreferences,
  saveProfileImage,
  type NotificationPreferences,
} from '../../lib/uiPreferences'
import { ScheduleProfilesPanel } from './ScheduleProfilesPanel'
import { useNotifications } from '../../providers/NotificationProvider'

export function SettingsPage() {
  const {
    language,
    seedColor,
    setLanguage,
    resetAppearance,
    setSeedColor,
    setSystemColors,
    setTheme,
    systemColors,
    systemColorsAvailable,
    systemColorsError,
    t,
    theme,
  } = usePreferences()
  const notificationDelivery = useNotifications()
  const nativeAndroid = isAndroidNative()
  const somtodayConnectionQuery = useQuery({
    queryKey: ['somtoday-connection'],
    queryFn: async () => {
      const status = nativeAndroid ? await somtodayBridge.getStatus() : await getSomtodayWebStatus()
      return { connected: status.connected, schoolName: status.schoolName }
    },
    retry: false,
  })
  const zermeloConnectionQuery = useQuery({
    queryKey: ['zermelo-connection'],
    queryFn: async () => {
      const status = nativeAndroid ? await zermeloBridge.getStatus() : await getZermeloWebStatus()
      return {
        connected: status.connected,
        displayName: status.displayName,
        portal: status.portal,
      }
    },
    retry: false,
  })
  const [notificationState, setNotificationState] = useState(readNotificationPreferences)
  const notificationPreferences = notificationState.preferences
  const notificationError = notificationState.error
  const [profileState, setProfileState] = useState(readProfileImage)
  const profileImage = profileState.image
  const profileError = profileState.error
  const [profileNotice, setProfileNotice] = useState('')
  const [resetNotice, setResetNotice] = useState('')
  const [resetError, setResetError] = useState('')
  const connectedProviders = [
    somtodayConnectionQuery.data?.connected ? {
      name: 'Somtoday',
      detail: somtodayConnectionQuery.data.schoolName,
    } : null,
    zermeloConnectionQuery.data?.connected ? {
      name: 'Zermelo',
      detail: zermeloConnectionQuery.data.displayName || zermeloConnectionQuery.data.portal,
    } : null,
  ].filter((provider) => provider !== null)
  const connectionChecking = somtodayConnectionQuery.isLoading || zermeloConnectionQuery.isLoading
  const connectionErrors = [somtodayConnectionQuery, zermeloConnectionQuery]
    .filter((query) => query.isError)
    .map((query) => query.error instanceof Error ? query.error.message : t('settings.connectionStatusUnavailable'))
  const providerName = connectedProviders.length > 1
    ? t('settings.multipleConnectedProviders')
    : connectedProviders[0]?.name ?? t('settings.demoProvider')
  const connectedProviderDetails = connectedProviders.length > 1
    ? connectedProviders.map((provider) => `${provider.name}: ${provider.detail || t('login.connected')}`).join(' · ')
    : connectedProviders[0]?.detail || t('login.connected')
  const providerDetail = connectedProviders.length > 0
    ? connectedProviderDetails
    : connectionChecking
      ? t('login.checking')
      : connectionErrors.length > 0
        ? t('settings.connectionStatusUnavailable')
        : t('settings.demoProviderDetail')
  const connectionStatus = connectionChecking
    ? t('login.checking')
    : connectionErrors.length > 0 && connectedProviders.length === 0
      ? t('settings.connectionStatusUnavailable')
      : connectedProviders.length > 0
        ? t('login.connected')
        : t('settings.notConnected')
  const connectionStatusClass = connectionChecking
    ? 'checking'
    : connectionErrors.length > 0 && connectedProviders.length === 0
      ? 'unavailable'
      : connectedProviders.length > 0
        ? 'connected'
        : 'disconnected'
  const notificationPermissionLabels = {
    checking: t('settings.notificationsPermissionChecking'),
    granted: t('settings.notificationsPermissionGranted'),
    prompt: t('settings.notificationsPermissionPrompt'),
    denied: t('settings.notificationsPermissionDenied'),
    unsupported: t('settings.notificationsUnsupported'),
  }

  function updateNotificationPreferences(next: NotificationPreferences) {
    try {
      saveNotificationPreferences(next)
      setNotificationState({ preferences: next, error: null })
      window.dispatchEvent(new Event('kuro-notification-preferences-changed'))
    } catch (error) {
      setNotificationState((current) => ({
        ...current,
        error: error instanceof Error ? error.message : t('settings.saveError'),
      }))
    }
  }

  async function handleProfilePicture(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    setProfileState((current) => ({ ...current, error: null }))
    setProfileNotice('')
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 8_000_000) {
      setProfileState((current) => ({ ...current, error: t('settings.profileImageInvalid') }))
      return
    }
    const objectUrl = URL.createObjectURL(file)
    try {
      const image = new Image()
      image.src = objectUrl
      await image.decode()
      const scale = Math.min(1, 512 / Math.max(image.naturalWidth, image.naturalHeight))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
      const context = canvas.getContext('2d')
      if (!context) throw new Error(t('settings.profileImageFailed'))
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      const imageData = canvas.toDataURL('image/jpeg', 0.82)
      saveProfileImage(imageData)
      setProfileState({ image: imageData, error: null })
      setProfileNotice(t('settings.profileImageSaved'))
    } catch (error) {
      setProfileState((current) => ({
        ...current,
        error: error instanceof Error ? error.message : t('settings.profileImageFailed'),
      }))
    } finally {
      URL.revokeObjectURL(objectUrl)
    }
  }

  function clearProfilePicture() {
    try {
      removeProfileImage()
      setProfileState({ image: null, error: null })
      setProfileNotice(t('settings.profileImageRemoved'))
    } catch (error) {
      setProfileState((current) => ({
        ...current,
        error: error instanceof Error ? error.message : t('settings.saveError'),
      }))
    }
  }

  function updateNotification<K extends keyof NotificationPreferences>(
    key: K,
    value: NotificationPreferences[K],
  ) {
    updateNotificationPreferences({ ...notificationPreferences, [key]: value })
  }

  function resetSettings() {
    if (!window.confirm(t('settings.resetConfirm'))) return
    setResetNotice('')
    setResetError('')
    try {
      clearStoredSomtodaySchool()
      saveNotificationPreferences(defaultNotificationPreferences)
      removeProfileImage()
      setLanguage('nl')
      resetAppearance()
      setNotificationState({ preferences: defaultNotificationPreferences, error: null })
      setProfileState({ image: null, error: null })
      setProfileNotice('')
      window.dispatchEvent(new Event('kuro-notification-preferences-changed'))
      setResetNotice(t('settings.resetSuccess'))
    } catch (error) {
      setResetError(error instanceof Error ? error.message : t('settings.saveError'))
    }
  }

  return (
    <section className="settings-page" aria-labelledby="settings-title">
      <header className="page-header">
        <div>
          <span className="page-kicker">{t('settings.eyebrow')}</span>
          <h1 id="settings-title">{t('settings.title')}</h1>
        </div>
      </header>
      <p className="page-subtitle">{t('settings.subtitle')}</p>

      <section className="settings-section">
        <div className="settings-section-heading">
          <span><Info size={20} aria-hidden="true" /></span>
          <div>
            <h2>{t('settings.info')}</h2>
            <p>{t('settings.infoHint')}</p>
          </div>
        </div>
        <Link to="/settings/info" className="theme-builder-action">
          {t('settings.openInfo')}
        </Link>
      </section>

      {isAndroidNative() && (
        <section className="settings-section widget-settings-link">
          <div className="settings-section-heading">
            <span><LayoutGrid size={20} aria-hidden="true" /></span>
            <div>
              <h2>{t('widgets.title')}</h2>
              <p>{t('widgets.subtitle')}</p>
            </div>
          </div>
          <Link to="/widgets" className="theme-builder-action">{t('widgets.manage')}</Link>
        </section>
      )}

      <section className="settings-section settings-profile-section">
        <div className="settings-section-heading">
          <span><UserRound size={20} aria-hidden="true" /></span>
          <div>
            <h2>{t('settings.profilePicture')}</h2>
            <p>{t('settings.profilePictureHint')}</p>
          </div>
        </div>
        <div className="profile-picture-control">
          <div className="profile-picture-preview" role="img" aria-label={t('settings.profilePicture')}>
            {profileImage ? <img src={profileImage} alt="" /> : <UserRound size={25} aria-hidden="true" />}
          </div>
          <label className="theme-builder-action profile-picture-upload">
            <Camera size={16} aria-hidden="true" />{t('settings.chooseProfilePicture')}
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => void handleProfilePicture(event)} aria-label={t('settings.chooseProfilePicture')} />
          </label>
          {profileImage && (
            <button type="button" className="seed-color-reset" onClick={clearProfilePicture}>
              <X size={15} aria-hidden="true" />{t('settings.removeProfilePicture')}
            </button>
          )}
        </div>
        {profileError && <p className="settings-inline-error" role="alert">{profileError}</p>}
        {profileNotice && <p className="settings-inline-notice" role="status">{profileNotice}</p>}
      </section>

      <section className="settings-section settings-provider-section">
        <div className="settings-section-heading">
          <span><Link2 size={20} aria-hidden="true" /></span>
          <div>
            <h2>{t('settings.account')}</h2>
            <p>{t('settings.accountHint')}</p>
          </div>
        </div>
        <div className="provider-status">
          <span className={`provider-status-dot provider-status-dot-${connectionStatusClass}`} />
          <div><strong>{providerName}</strong><span>{providerDetail}</span></div>
          <span className={`provider-status-badge provider-status-badge-${connectionStatusClass}`}>{connectionStatus}</span>
          <Link to="/login" className="theme-builder-action">{t('settings.providerDetails')}</Link>
        </div>
        {connectionErrors.length > 0 && (
          <p className="settings-inline-error" role="alert">{connectionErrors.join(' ')}</p>
        )}
        <div className="theme-builder-actions">
          <Link to="/settings/school" className="theme-builder-action">{t('settings.manageSomtodaySchool')}</Link>
        </div>
      </section>

      <section className="settings-section settings-notifications-section">
        <div className="settings-section-heading">
          <span><Bell size={20} aria-hidden="true" /></span>
          <div>
            <h2>{t('settings.notifications')}</h2>
            <p>{t('settings.notificationsHint')}</p>
          </div>
        </div>
        <div className="notification-preferences">
          <NotificationToggle
            checked={notificationPreferences.beforeLesson}
            label={t('settings.notifyBeforeLesson')}
            onChange={(value) => updateNotification('beforeLesson', value)}
          />
          <label className="notification-select">
            <span>{t('settings.lessonLeadTime')}</span>
            <select disabled={!notificationPreferences.beforeLesson} value={notificationPreferences.lessonLeadMinutes} onChange={(event) => updateNotification('lessonLeadMinutes', Number(event.target.value))}>
              {[5, 10, 15, 30].map((minutes) => <option key={minutes} value={minutes}>{t('settings.minutesBefore', { count: minutes })}</option>)}
            </select>
          </label>
          <NotificationToggle
            checked={notificationPreferences.beforeBreakEnds}
            label={t('settings.notifyBeforeBreakEnds')}
            onChange={(value) => updateNotification('beforeBreakEnds', value)}
          />
          <label className="notification-select">
            <span>{t('settings.breakLeadTime')}</span>
            <select disabled={!notificationPreferences.beforeBreakEnds} value={notificationPreferences.breakLeadMinutes} onChange={(event) => updateNotification('breakLeadMinutes', Number(event.target.value))}>
              {[5, 10, 15, 30].map((minutes) => <option key={minutes} value={minutes}>{t('settings.minutesBefore', { count: minutes })}</option>)}
            </select>
          </label>
          <NotificationToggle
            checked={notificationPreferences.atBreakEnd}
            label={t('settings.notifyBreakEnd')}
            onChange={(value) => updateNotification('atBreakEnd', value)}
          />
          <NotificationToggle
            checked={notificationPreferences.scheduleChanges}
            label={t('settings.notifyScheduleChanges')}
            onChange={(value) => updateNotification('scheduleChanges', value)}
          />
          <NotificationToggle
            checked={notificationPreferences.dailyReminder}
            label={t('settings.notifyDailyReminder')}
            onChange={(value) => updateNotification('dailyReminder', value)}
          />
          <label className="notification-select">
            <span>{t('settings.dailyReminderTime')}</span>
            <input type="time" disabled={!notificationPreferences.dailyReminder} value={notificationPreferences.dailyReminderTime} onChange={(event) => updateNotification('dailyReminderTime', event.target.value)} />
          </label>
        </div>
        <p className="settings-capability-note">{t('settings.notificationsNotActive')}</p>
        <div className="theme-builder-actions notification-permission-actions">
          <p className="settings-notification-status" role="status">
            {notificationPermissionLabels[notificationDelivery.permission]}
          </p>
          {notificationDelivery.permission === 'prompt' && (
            <button
              type="button"
              className="theme-builder-action theme-builder-primary"
              onClick={() => void notificationDelivery.requestPermission()}
              disabled={notificationDelivery.requestingPermission}
            >
              {notificationDelivery.requestingPermission
                ? t('settings.notificationsRequesting')
                : t('settings.enableNotifications')}
            </button>
          )}
          {isAndroidNative() && notificationDelivery.permission === 'granted' && notificationDelivery.exactAlarmAllowed === false && (
            <>
              <p className="settings-notification-status">{t('settings.notificationsExactAlarmHint')}</p>
              <button
                type="button"
                className="theme-builder-action"
                onClick={() => void notificationDelivery.requestExactAlarmAccess()}
              >
                {t('settings.enableExactAlarms')}
              </button>
            </>
          )}
        </div>
        {notificationError && <p className="settings-inline-error" role="alert">{notificationError}</p>}
        {notificationDelivery.error && (
          <p className="settings-inline-error" role="alert">
            {t('settings.notificationsError', { error: notificationDelivery.error })}
          </p>
        )}
      </section>

      <section className="settings-section">
        <div className="settings-section-heading">
          <span><Languages size={20} aria-hidden="true" /></span>
          <div>
            <h2>{t('settings.language')}</h2>
            <p>{t('settings.languageHint')}</p>
          </div>
        </div>
        <select
          id="language-select"
          className="settings-select"
          value={language}
          onChange={(event) => setLanguage(event.target.value === 'en' ? 'en' : 'nl')}
        >
          <option value="nl">{t('settings.dutch')}</option>
          <option value="en">{t('settings.english')}</option>
        </select>
      </section>

      <section className="settings-section">
        <div className="settings-section-heading">
          <span><Palette size={20} aria-hidden="true" /></span>
          <div>
            <h2>{t('settings.theme')}</h2>
            <p>{t('settings.themeHint')}</p>
          </div>
        </div>
        <div className="theme-choice" role="group" aria-label={t('settings.theme')}>
          <button type="button" className={theme === 'light' ? 'theme-choice-active' : ''} aria-pressed={theme === 'light'} onClick={() => setTheme('light')}>
            <Sun size={18} aria-hidden="true" />
            {t('settings.light')}
          </button>
          <button type="button" className={theme === 'dark' ? 'theme-choice-active' : ''} aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}>
            <Moon size={18} aria-hidden="true" />
            {t('settings.dark')}
          </button>
          <button type="button" className={theme === 'system' ? 'theme-choice-active' : ''} aria-pressed={theme === 'system'} onClick={() => setTheme('system')}>
            <Monitor size={18} aria-hidden="true" />
            {t('settings.system')}
          </button>
        </div>
        {nativeAndroid && (
          <div className="system-colors-control">
            <NotificationToggle
              checked={systemColors}
              label={t('settings.systemColors')}
              onChange={setSystemColors}
            />
            <p className="settings-capability-note">{t('settings.systemColorsHint')}</p>
            {systemColors && systemColorsAvailable === false && (
              <p className={systemColorsError ? 'settings-inline-error' : 'settings-capability-note'} role={systemColorsError ? 'alert' : 'status'}>
                {systemColorsError
                  ? t('settings.systemColorsError')
                  : t('settings.systemColorsUnavailable')}
              </p>
            )}
          </div>
        )}
      </section>

      <section className="settings-section">
        <div className="settings-section-heading">
          <span><Palette size={20} aria-hidden="true" /></span>
          <div>
            <h2>{t('settings.seedColor')}</h2>
            <p>{t('settings.seedColorHint')}</p>
          </div>
        </div>
        <div className="seed-color-control">
          <label className="seed-color-picker">
            <input
              type="color"
              value={seedColor}
              onChange={(event) => setSeedColor(event.target.value)}
              aria-label={t('settings.seedColor')}
            />
            <span>{seedColor.toUpperCase()}</span>
          </label>
          <button
            type="button"
            className="seed-color-reset"
            onClick={() => setSeedColor(defaultSeedColor)}
            disabled={seedColor === defaultSeedColor}
          >
            <RotateCcw size={15} aria-hidden="true" />
            {t('settings.resetSeedColor')}
          </button>
        </div>
      </section>

      <section className="settings-section settings-reset-section">
        <div className="settings-section-heading">
          <span><RotateCcw size={20} aria-hidden="true" /></span>
          <div>
            <h2>{t('settings.resetTitle')}</h2>
            <p>{t('settings.resetDescription')}</p>
          </div>
        </div>
        <div className="settings-reset-action">
          <button type="button" className="theme-builder-action" onClick={resetSettings}>
            <RotateCcw size={15} aria-hidden="true" />{t('settings.resetButton')}
          </button>
          {resetNotice && <p className="settings-inline-notice" role="status">{resetNotice}</p>}
          {resetError && <p className="settings-inline-error" role="alert">{resetError}</p>}
        </div>
      </section>

      <ScheduleProfilesPanel />
    </section>
  )
}

function NotificationToggle({ checked, label, onChange }: { checked: boolean; label: string; onChange: (value: boolean) => void }) {
  return (
    <label className="notification-toggle">
      <span>{label}</span>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
    </label>
  )
}
