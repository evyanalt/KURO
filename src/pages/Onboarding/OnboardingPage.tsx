import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, Bell, Check, MessageCircle, Monitor, Palette, School, Star, Sun, Moon } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import logoUrl from '../../../media/brand/logo-reactcompat.svg?url'
import somtodayLogoUrl from '../../../media/brand/somtoday.svg?url'
import zermeloLogoUrl from '../../../media/brand/zermelo.svg?url'
import { AnimatedBackground } from '../../components/common/AnimatedBackground'
import MetallicPaint from '../../components/onboarding/MetallicPaint.jsx'
import SpecularButton from '../../components/onboarding/SpecularButton.jsx'
import { animatedBackgroundEffectIds } from '../../lib/kuroTheme'
import {
  completeOnboarding,
  type OnboardingProviderId,
} from '../../lib/onboarding'
import {
  filterSomtodaySchools,
  findSomtodaySchoolProfile,
  loadSomtodaySchools,
  readStoredSomtodaySchool,
  saveStoredSomtodaySchool,
  type SomtodaySchool,
  type StoredSomtodaySchool,
} from '../../lib/somtodaySchools'
import { genericScheduleProfile } from '../../lib/scheduleProfiles'
import {
  readNotificationPreferences,
  saveNotificationPreferences,
  type NotificationPreferences,
} from '../../lib/uiPreferences'
import { isAndroidNative } from '../../providers/capacitor/SomtodayBridge'
import { useNotifications } from '../../providers/NotificationProvider'
import { usePreferences } from '../../providers/PreferencesProvider'
import { useScheduleProfiles } from '../../providers/ScheduleProfilesProvider'
import { useThemeLibrary } from '../../providers/ThemeLibraryProvider'
import { useCommunityScheduleProfiles } from '../../hooks/useCommunityScheduleProfiles'
import { setActiveProviderId, getActiveProviderId } from '../../providers/activeProvider'
import { OnboardingLoginStep } from './OnboardingLoginStep'
import './OnboardingPage.css'

const STEPS = ['welcome', 'school', 'provider', 'notifications', 'appearance', 'login', 'complete'] as const
type OnboardingStep = typeof STEPS[number]
const STEP_COPY = {
  school: ['onboarding.schoolTitle', 'onboarding.schoolDescription'],
  provider: ['onboarding.providerTitle', 'onboarding.providerDescription'],
  notifications: ['onboarding.notificationsTitle', 'onboarding.notificationsDescription'],
  appearance: ['onboarding.appearanceTitle', 'onboarding.appearanceDescription'],
  login: ['onboarding.loginTitle', 'onboarding.loginDescription'],
} as const

function isStep(value: string | null): value is OnboardingStep {
  return value !== null && STEPS.includes(value as OnboardingStep)
}

export function OnboardingPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { customKuroThemes } = useThemeLibrary()
  const {
    animatedBackground,
    language,
    paletteColors,
    persistAnimatedBackground,
    resolvedTheme,
    setAnimatedBackground,
    setLanguage,
    setSeedColor,
    setSystemColors,
    setTheme,
    seedColor,
    systemColors,
    systemColorsAvailable,
    systemColorsError,
    t,
    theme,
    applyKuroTheme,
  } = usePreferences()
  const notificationDelivery = useNotifications()
  const { customProfiles, selectProfile, selectedProfileId, storageError } = useScheduleProfiles()
  const communityQuery = useCommunityScheduleProfiles()
  const reduceMotion = useReducedMotion()
  const requestedStep = searchParams.get('step')
  const [step, setStep] = useState<OnboardingStep>(() => isStep(requestedStep) ? requestedStep : 'welcome')
  const [introFinished, setIntroFinished] = useState(Boolean(reduceMotion))
  const [provider, setProvider] = useState<OnboardingProviderId | null>(() => {
    const active = getActiveProviderId()
    return active === 'somtoday' || active === 'zermelo' ? active : null
  })
  const [schools, setSchools] = useState<SomtodaySchool[]>([])
  const [schoolSearch, setSchoolSearch] = useState('')
  const [schoolsLoading, setSchoolsLoading] = useState(false)
  const initialSchool = useMemo(() => readStoredSomtodaySchool(), [])
  const [selectedSchool, setSelectedSchool] = useState<StoredSomtodaySchool | null>(initialSchool.school)
  const [schoolError, setSchoolError] = useState<string | null>(initialSchool.error)
  const [schoolProfileError, setSchoolProfileError] = useState<string | null>(null)
  const [schoolProfileNotice, setSchoolProfileNotice] = useState('')
  const [pendingProfileSchool, setPendingProfileSchool] = useState<SomtodaySchool | null>(null)
  const [profileLookupAttempted, setProfileLookupAttempted] = useState(false)
  const [notificationState, setNotificationState] = useState(readNotificationPreferences)
  const [finishError, setFinishError] = useState('')
  const [preferenceError, setPreferenceError] = useState('')
  const notificationPreferences = notificationState.preferences
  const currentStepIndex = STEPS.indexOf(step)
  const visibleSteps = STEPS.slice(1, -1)
  const permissionLabel = {
    checking: t('settings.notificationsPermissionChecking'),
    granted: t('settings.notificationsPermissionGranted'),
    prompt: t('settings.notificationsPermissionPrompt'),
    denied: t('settings.notificationsPermissionDenied'),
    unsupported: t('settings.notificationsUnsupported'),
  }[notificationDelivery.permission]
  const stepCopy = step === 'welcome' || step === 'complete' ? null : STEP_COPY[step]
  const schoolMatches = useMemo(
    () => filterSomtodaySchools(schools, schoolSearch),
    [schoolSearch, schools],
  )

  useEffect(() => {
    if (step !== 'welcome' || introFinished) return
    if (reduceMotion) {
      setIntroFinished(true)
      return
    }
    const timer = window.setTimeout(() => setIntroFinished(true), 1750)
    return () => window.clearTimeout(timer)
  }, [introFinished, reduceMotion, step])

  useEffect(() => {
    if (step !== 'school') return
    let active = true
    setSchoolsLoading(true)
    void loadSomtodaySchools().then((items) => {
      if (!active) return
      setSchools(items)
      setSchoolsLoading(false)
    }).catch((error: unknown) => {
      if (!active) return
      setSchoolError(error instanceof Error ? error.message : t('settings.schoolListLoadError'))
      setSchoolsLoading(false)
    })
    return () => { active = false }
  }, [step, t])

  useEffect(() => {
    if (!pendingProfileSchool || communityQuery.isLoading) return
    const profiles = [genericScheduleProfile, ...(communityQuery.data ?? []), ...customProfiles]
    const profile = findSomtodaySchoolProfile(pendingProfileSchool, profiles)
    if (profile) {
      if (profile.id !== selectedProfileId && !selectProfile(profile.id)) {
        setSchoolProfileError(storageError ?? t('settings.schoolProfileSaveError'))
        setSchoolProfileNotice('')
      } else {
        setSchoolProfileNotice(t('settings.schoolProfileSelected', { profile: profile.name }))
      }
    } else {
      setSchoolProfileNotice(t(communityQuery.isError
        ? 'settings.schoolProfileNotFoundWithLoadError'
        : 'settings.schoolProfileNotFound'))
    }
    setPendingProfileSchool(null)
  }, [
    communityQuery.data,
    communityQuery.isError,
    communityQuery.isLoading,
    customProfiles,
    pendingProfileSchool,
    selectProfile,
    selectedProfileId,
    storageError,
    t,
  ])

  useEffect(() => {
    setStep(isStep(requestedStep) ? requestedStep : 'welcome')
  }, [requestedStep])

  function goToStep(next: OnboardingStep) {
    setFinishError('')
    setStep(next)
    setSearchParams({ step: next })
  }

  function finishSetup() {
    setFinishError('')
    try {
      persistAnimatedBackground(animatedBackground)
      completeOnboarding()
      navigate('/schedule', { replace: true })
    } catch (error) {
      setFinishError(t('onboarding.finishError', {
        error: error instanceof Error ? error.message : t('settings.saveError'),
      }))
    }
  }

  function skipStep() {
    const nextStep = STEPS[currentStepIndex + 1]
    if (nextStep) goToStep(nextStep)
  }

  function chooseSchool(school: SomtodaySchool) {
    setSchoolError(null)
    setSchoolProfileError(null)
    setSchoolProfileNotice('')
    try {
      setSelectedSchool(saveStoredSomtodaySchool(school))
      setPendingProfileSchool(school)
      setProfileLookupAttempted(true)
    } catch (error) {
      setSchoolError(error instanceof Error ? error.message : t('settings.schoolSaveError'))
    }
  }

  function updateNotification<K extends keyof NotificationPreferences>(
    key: K,
    value: NotificationPreferences[K],
  ) {
    const next = { ...notificationPreferences, [key]: value }
    try {
      saveNotificationPreferences(next)
      setNotificationState({ preferences: next, error: null })
      window.dispatchEvent(new Event('kuro-notification-preferences-changed'))
      setPreferenceError('')
    } catch (error) {
      setPreferenceError(t('onboarding.preferencesSaveError', {
        error: error instanceof Error ? error.message : t('settings.saveError'),
      }))
    }
  }

  function chooseBackground(value: string) {
    if (value === 'none') {
      setAnimatedBackground({ ...animatedBackground, enabled: false })
      return
    }
    const effect = animatedBackgroundEffectIds.find((candidate) => candidate === value)
    if (effect) setAnimatedBackground({ ...animatedBackground, effect, enabled: true })
  }

  return (
    <main className="onboarding-page">
      <AnimatedBackground
        config={animatedBackground}
        paletteColors={paletteColors}
        lightMode={resolvedTheme === 'light'}
      />
      {step !== 'complete' && (
        <button type="button" className="onboarding-dismiss" onClick={() => goToStep('complete')}>
          {t('onboarding.skipSetup')}
        </button>
      )}
      <div className="onboarding-panel">
        {step === 'welcome' ? (
          <section className="onboarding-welcome" aria-labelledby="onboarding-welcome-title">
            <OnboardingLogo reduceMotion={Boolean(reduceMotion)} />
            <h1 id="onboarding-welcome-title">{t('onboarding.welcomeTitle')}</h1>
            {introFinished && (
              <div className="onboarding-welcome-actions">
                <SpecularButton
                  type="button"
                  size="lg"
                  radius={20}
                  tint="var(--md-sys-color-primary)"
                  tintOpacity={0.13}
                  textColor="var(--color-ink)"
                  lineColor="#b8c2df"
                  baseColor="#606a80"
                  intensity={1.15}
                  idleIntensity={0.3}
                  shineSize={12}
                  shineFade={36}
                  thickness={1.4}
                  glow={0.8}
                  followMouse
                  proximity={220}
                  className="onboarding-next-button"
                  onClick={() => goToStep('school')}
                >
                  {t('onboarding.next')}<ArrowRight size={18} aria-hidden="true" />
                </SpecularButton>
                <label className="onboarding-language">
                  <span>{t('onboarding.language')}</span>
                  <select value={language} onChange={(event) => setLanguage(event.target.value === 'en' ? 'en' : 'nl')}>
                    <option value="nl">{t('settings.dutch')}</option>
                    <option value="en">{t('settings.english')}</option>
                  </select>
                </label>
              </div>
            )}
          </section>
        ) : step === 'complete' ? (
          <motion.section
            className="onboarding-finished"
            aria-labelledby="onboarding-finished-title"
            variants={{
              hidden: {},
              visible: { transition: { staggerChildren: reduceMotion ? 0 : 0.13 } },
            }}
            initial={reduceMotion ? false : 'hidden'}
            animate="visible"
          >
            <motion.div
              className="onboarding-finished-logo"
              variants={{
                hidden: { opacity: 0, y: 18 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.42, ease: 'easeOut' } },
              }}
            >
              <OnboardingLogo reduceMotion={Boolean(reduceMotion)} />
            </motion.div>
            <motion.h1
              id="onboarding-finished-title"
              variants={{
                hidden: { opacity: 0, y: 14 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.38, ease: 'easeOut' } },
              }}
            >
              {t('onboarding.completeTitle')}
            </motion.h1>
            <motion.p
              variants={{
                hidden: { opacity: 0, y: 14 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.38, ease: 'easeOut' } },
              }}
            >
              {t('onboarding.completeDescription')}
            </motion.p>
            <motion.p
              className="onboarding-community-prompt"
              variants={{
                hidden: { opacity: 0, y: 14 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.38, ease: 'easeOut' } },
              }}
            >
              {t('onboarding.communityPrompt')}
            </motion.p>
            <motion.div
              className="onboarding-community-actions"
              variants={{
                hidden: {},
                visible: { transition: { staggerChildren: reduceMotion ? 0 : 0.1 } },
              }}
            >
              <motion.a
                href="https://github.com/evyanalt/KURO"
                target="_blank"
                rel="noopener noreferrer"
                className="theme-builder-action onboarding-community-link"
                variants={{
                  hidden: { opacity: 0, y: 12 },
                  visible: { opacity: 1, y: 0, transition: { duration: 0.34, ease: 'easeOut' } },
                }}
              >
                <Star size={16} aria-hidden="true" />{t('onboarding.starGithub')}
              </motion.a>
              <motion.a
                href="https://discord.gg/2BMdZQ75Nb"
                target="_blank"
                rel="noopener noreferrer"
                className="theme-builder-action onboarding-community-link"
                variants={{
                  hidden: { opacity: 0, y: 12 },
                  visible: { opacity: 1, y: 0, transition: { duration: 0.34, ease: 'easeOut' } },
                }}
              >
                <MessageCircle size={16} aria-hidden="true" />{t('onboarding.joinDiscord')}
              </motion.a>
            </motion.div>
            <motion.button
              type="button"
              className="theme-builder-action theme-builder-primary onboarding-open-app"
              onClick={finishSetup}
              variants={{
                hidden: { opacity: 0, y: 14 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.38, ease: 'easeOut' } },
              }}
            >
              {t('onboarding.openApp')}<ArrowRight size={17} aria-hidden="true" />
            </motion.button>
          </motion.section>
        ) : (
          <motion.div
            key={step}
            className="onboarding-step-motion"
            initial={reduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.24, ease: 'easeOut' }}
          >
            <header className="onboarding-header">
              <span className="page-kicker">{t('onboarding.progress', { current: currentStepIndex, total: visibleSteps.length })}</span>
              <div className="onboarding-progress" aria-hidden="true">
                {visibleSteps.map((item, index) => (
                  <span key={item} className={index < currentStepIndex ? 'onboarding-progress-done' : ''} />
                ))}
              </div>
              <h1>{stepCopy ? t(stepCopy[0]) : ''}</h1>
              <p>{stepCopy ? t(stepCopy[1]) : ''}</p>
            </header>

            {step === 'school' && (
              <section className="onboarding-step-content" aria-label={t('onboarding.schoolTitle')}>
                {selectedSchool && (
                  <p className="onboarding-selected-school">
                    <Check size={17} aria-hidden="true" />
                    <span>{selectedSchool.alias ?? selectedSchool.name}{selectedSchool.city ? ` · ${selectedSchool.city}` : ''}</span>
                  </p>
                )}
                <label className="onboarding-school-search">
                  <School size={18} aria-hidden="true" />
                  <input
                    type="search"
                    value={schoolSearch}
                    onChange={(event) => setSchoolSearch(event.target.value)}
                    autoComplete="off"
                    placeholder={t('onboarding.schoolSearch')}
                    aria-label={t('onboarding.schoolSearch')}
                  />
                </label>
                {schoolSearch.trim() && schoolsLoading && <p className="onboarding-message" role="status">{t('onboarding.schoolLoading')}</p>}
                {schoolSearch.trim() && !schoolsLoading && schoolMatches.length > 0 && (
                  <div className="onboarding-school-results" role="listbox" aria-label={t('onboarding.schoolSearch')}>
                    {schoolMatches.map((school) => (
                      <button
                        type="button"
                        role="option"
                        aria-selected={selectedSchool?.uuid === school.uuid}
                        key={school.uuid}
                        onClick={() => chooseSchool(school)}
                      >
                        <span><strong>{school.alias ?? school.name}</strong><small>{school.alias ? school.name : school.city}</small></span>
                        {selectedSchool?.uuid === school.uuid && <Check size={17} aria-hidden="true" />}
                      </button>
                    ))}
                  </div>
                )}
                {schoolSearch.trim() && !schoolsLoading && !schoolError && schoolMatches.length === 0 && (
                  <p className="onboarding-message" role="status">{t('onboarding.schoolNoResults')}</p>
                )}
                {schoolError && <p className="settings-inline-error" role="alert">{t('onboarding.schoolLoadError', { error: schoolError })}</p>}
                {profileLookupAttempted && communityQuery.isError && <p className="settings-inline-error" role="alert">{t('settings.schoolProfileLoadError')}</p>}
                {schoolProfileError && <p className="settings-inline-error" role="alert">{schoolProfileError}</p>}
                {selectedSchool && !schoolProfileNotice && <p className="settings-inline-notice" role="status">{t('onboarding.schoolSaved')}</p>}
                {schoolProfileNotice && <p className="settings-inline-notice" role="status">{schoolProfileNotice}</p>}
                <div className="onboarding-actions">
                  <button type="button" className="theme-builder-action theme-builder-primary" onClick={skipStep}>
                    {t('onboarding.continue')}<ArrowRight size={16} aria-hidden="true" />
                  </button>
                  <button type="button" className="seed-color-reset" onClick={skipStep}>{t('onboarding.skipStep')}</button>
                </div>
              </section>
            )}

            {step === 'provider' && (
              <section className="onboarding-step-content" aria-label={t('onboarding.providerTitle')}>
                <div className="onboarding-provider-options">
                  {(['somtoday', 'zermelo'] as const).map((providerId) => (
                    <button
                      type="button"
                      key={providerId}
                      className={`onboarding-provider-option${provider === providerId ? ' onboarding-option-selected' : ''}`}
                      aria-pressed={provider === providerId}
                      aria-label={`${providerId === 'somtoday' ? 'Somtoday' : 'Zermelo'}. ${t(`onboarding.${providerId}Description`)}`}
                      onClick={() => {
                        setProvider(providerId)
                        setActiveProviderId(providerId)
                        setPreferenceError('')
                      }}
                    >
                      <span className={`onboarding-provider-mark onboarding-provider-mark-${providerId}`} aria-hidden="true">
                        {providerId === 'somtoday' ? (
                          <img src={somtodayLogoUrl} alt="" />
                        ) : (
                          <svg viewBox="50 0 60 53" focusable="false">
                            <image href={zermeloLogoUrl} width="173.4" height="90" />
                          </svg>
                        )}
                      </span>
                      <span>
                        {providerId === 'somtoday' && <strong>Somtoday</strong>}
                        <small>{t(`onboarding.${providerId}Description`)}</small>
                      </span>
                      {provider === providerId && <Check size={19} aria-hidden="true" />}
                    </button>
                  ))}
                </div>
                <div className="onboarding-actions">
                  <button type="button" className="theme-builder-action theme-builder-primary" disabled={!provider} onClick={() => goToStep('notifications')}>
                    {provider ? t('onboarding.continue') : t('onboarding.chooseProvider')}
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                  <button type="button" className="seed-color-reset" onClick={skipStep}>{t('onboarding.skipProvider')}</button>
                </div>
              </section>
            )}

            {step === 'notifications' && (
              <section className="onboarding-step-content" aria-label={t('onboarding.notificationsTitle')}>
                <div className="onboarding-notification-grid">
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
                  <NotificationToggle checked={notificationPreferences.beforeBreakEnds} label={t('settings.notifyBeforeBreakEnds')} onChange={(value) => updateNotification('beforeBreakEnds', value)} />
                  <label className="notification-select">
                    <span>{t('settings.breakLeadTime')}</span>
                    <select disabled={!notificationPreferences.beforeBreakEnds} value={notificationPreferences.breakLeadMinutes} onChange={(event) => updateNotification('breakLeadMinutes', Number(event.target.value))}>
                      {[5, 10, 15, 30].map((minutes) => <option key={minutes} value={minutes}>{t('settings.minutesBefore', { count: minutes })}</option>)}
                    </select>
                  </label>
                  <NotificationToggle checked={notificationPreferences.atBreakEnd} label={t('settings.notifyBreakEnd')} onChange={(value) => updateNotification('atBreakEnd', value)} />
                  <NotificationToggle checked={notificationPreferences.scheduleChanges} label={t('settings.notifyScheduleChanges')} onChange={(value) => updateNotification('scheduleChanges', value)} />
                  <NotificationToggle checked={notificationPreferences.dailyReminder} label={t('settings.notifyDailyReminder')} onChange={(value) => updateNotification('dailyReminder', value)} />
                  <label className="notification-select">
                    <span>{t('settings.dailyReminderTime')}</span>
                    <input type="time" disabled={!notificationPreferences.dailyReminder} value={notificationPreferences.dailyReminderTime} onChange={(event) => updateNotification('dailyReminderTime', event.target.value)} />
                  </label>
                </div>
                <p className="onboarding-hint"><Bell size={16} aria-hidden="true" />{t('onboarding.notificationsPermission')}</p>
                <div className="onboarding-notification-permission">
                  <span className="settings-notification-status">{permissionLabel}</span>
                  {notificationDelivery.permission === 'prompt' && (
                    <button
                      type="button"
                      className="theme-builder-action"
                      onClick={() => void notificationDelivery.requestPermission()}
                      disabled={notificationDelivery.requestingPermission}
                    >
                      {t(notificationDelivery.requestingPermission ? 'settings.notificationsRequesting' : 'settings.enableNotifications')}
                    </button>
                  )}
                  {notificationDelivery.error && <p className="settings-inline-error" role="alert">{notificationDelivery.error}</p>}
                </div>
                <div className="onboarding-actions">
                  <button type="button" className="theme-builder-action theme-builder-primary" onClick={() => goToStep('appearance')}>
                    {t('onboarding.continue')}<ArrowRight size={16} aria-hidden="true" />
                  </button>
                  <button type="button" className="seed-color-reset" onClick={skipStep}>{t('onboarding.skipStep')}</button>
                </div>
              </section>
            )}

            {step === 'appearance' && (
              <section className="onboarding-step-content" aria-label={t('onboarding.appearanceTitle')}>
                <div className="onboarding-appearance-group">
                  <h2><Monitor size={18} aria-hidden="true" />{t('settings.theme')}</h2>
                  <div className="theme-choice" role="group" aria-label={t('settings.theme')}>
                    <button type="button" className={theme === 'light' ? 'theme-choice-active' : ''} aria-pressed={theme === 'light'} onClick={() => setTheme('light')}>
                      <Sun size={17} aria-hidden="true" />{t('settings.light')}
                    </button>
                    <button type="button" className={theme === 'dark' ? 'theme-choice-active' : ''} aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}>
                      <Moon size={17} aria-hidden="true" />{t('settings.dark')}
                    </button>
                    <button type="button" className={theme === 'system' ? 'theme-choice-active' : ''} aria-pressed={theme === 'system'} onClick={() => setTheme('system')}>
                      <Monitor size={17} aria-hidden="true" />{t('settings.system')}
                    </button>
                  </div>
                </div>
                <label className="onboarding-accent-picker">
                  <span><Palette size={18} aria-hidden="true" />{t('settings.seedColor')}</span>
                  <input type="color" value={seedColor} onChange={(event) => setSeedColor(event.target.value)} aria-label={t('settings.seedColor')} />
                  <strong>{seedColor.toUpperCase()}</strong>
                </label>
                {customKuroThemes.length > 0 && (
                  <div className="onboarding-saved-themes">
                    <h2>{t('onboarding.savedThemes')}</h2>
                    <div>
                      {customKuroThemes.map((savedTheme) => (
                        <button type="button" key={savedTheme.id} onClick={() => applyKuroTheme(savedTheme)}>
                          <span style={{ backgroundColor: savedTheme.seedColor }} />
                          {savedTheme.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <label className="builder-field onboarding-background-choice">
                  <span>{t('onboarding.background')}</span>
                  <select value={animatedBackground.enabled ? animatedBackground.effect : 'none'} onChange={(event) => chooseBackground(event.target.value)}>
                    <option value="none">{t('onboarding.noBackground')}</option>
                    {animatedBackgroundEffectIds.map((effect) => (
                      <option key={effect} value={effect}>{t(`themes.backgrounds.effect.${effect}`)}</option>
                    ))}
                  </select>
                </label>
                {isAndroidNative() && (
                  <div className="onboarding-system-colors">
                    <NotificationToggle checked={systemColors} label={t('settings.systemColors')} onChange={setSystemColors} />
                    <p>{t('onboarding.systemColorsNote')}</p>
                    {systemColors && systemColorsAvailable === false && (
                      <p className={systemColorsError ? 'settings-inline-error' : ''} role={systemColorsError ? 'alert' : 'status'}>
                        {systemColorsError ? t('settings.systemColorsError') : t('settings.systemColorsUnavailable')}
                      </p>
                    )}
                  </div>
                )}
                <div className="onboarding-actions">
                  <button type="button" className="theme-builder-action theme-builder-primary" onClick={() => goToStep('login')}>
                    {t('onboarding.continue')}<ArrowRight size={16} aria-hidden="true" />
                  </button>
                  <button type="button" className="seed-color-reset" onClick={skipStep}>{t('onboarding.skipStep')}</button>
                </div>
              </section>
            )}
            {step === 'login' && (
              <OnboardingLoginStep
                provider={provider}
                school={selectedSchool}
                onContinue={() => goToStep('complete')}
                onSkip={() => goToStep('complete')}
              />
            )}
          </motion.div>
        )}
        {preferenceError && <p className="settings-inline-error onboarding-global-error" role="alert">{preferenceError}</p>}
        {notificationState.error && <p className="settings-inline-error onboarding-global-error" role="alert">{notificationState.error}</p>}
        {finishError && <p className="settings-inline-error onboarding-global-error" role="alert">{finishError}</p>}
        {step !== 'welcome' && step !== 'complete' && (
          <button type="button" className="onboarding-back" onClick={() => goToStep(STEPS[Math.max(0, currentStepIndex - 1)])}>
            <ArrowLeft size={16} aria-hidden="true" />{t('onboarding.backToSetup')}
          </button>
        )}
      </div>
    </main>
  )
}

function OnboardingLogo({ reduceMotion }: { reduceMotion: boolean }) {
  const [metallicAvailable, setMetallicAvailable] = useState(true)
  return (
    <div className="onboarding-logo-frame" role="img" aria-label="KURO">
      <img
        src={logoUrl}
        alt=""
        className={`onboarding-logo-fallback${metallicAvailable ? '' : ' onboarding-logo-static'}`}
      />
      <MetallicPaint
        imageSrc={logoUrl}
        color="#e5e9f4"
        density={2.6}
        softness={0.22}
        dispersion={0.32}
        distortion={0.12}
        edgeBend={0.65}
        angle={62}
        speed={0.55}
        scale={0.82}
        intro={!reduceMotion}
        paused={reduceMotion}
        dpr={1.5}
        onInitError={() => setMetallicAvailable(false)}
        className="onboarding-metallic-logo"
      />
    </div>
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
