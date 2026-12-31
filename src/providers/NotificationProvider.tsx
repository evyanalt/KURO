import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useCommunityScheduleProfiles } from '../hooks/useCommunityScheduleProfiles'
import { createScheduleRepository } from '../hooks/useSchedule'
import {
  createScheduleFingerprints,
  createScheduleNotifications,
  findChangedScheduleDates,
  readScheduleFingerprints,
  saveScheduleFingerprints,
  type PlannedNotification,
} from '../lib/notifications'
import { readNotificationPreferences } from '../lib/uiPreferences'
import { genericScheduleProfile } from '../lib/scheduleProfiles'
import type { NotificationPreferences } from '../lib/uiPreferences'
import { getActiveProviderId } from './activeProvider'
import { getScheduleProvider } from './registry'
import { usePreferences } from './PreferencesProvider'
import { useScheduleProfiles } from './ScheduleProfilesProvider'

export type NotificationPermission = 'checking' | 'granted' | 'prompt' | 'denied' | 'unsupported'

interface NotificationContextValue {
  permission: NotificationPermission
  exactAlarmAllowed: boolean | null
  requestingPermission: boolean
  error: string | null
  requestPermission: () => Promise<void>
  requestExactAlarmAccess: () => Promise<void>
}

const NotificationContext = createContext<NotificationContextValue | null>(null)

function isAndroid() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
}

function localPermission(): NotificationPermission {
  if (isAndroid()) return 'checking'
  if (typeof Notification === 'undefined' || typeof Notification.requestPermission !== 'function') {
    return 'unsupported'
  }
  if (Notification.permission === 'granted') return 'granted'
  if (Notification.permission === 'denied') return 'denied'
  return 'prompt'
}

function hasEnabledPreference(preferences: NotificationPreferences) {
  return preferences.beforeLesson
    || preferences.beforeBreakEnds
    || preferences.atBreakEnd
    || preferences.scheduleChanges
    || preferences.dailyReminder
}

function currentRange() {
  const start = new Date()
  const end = new Date(start)
  end.setDate(end.getDate() + 21)
  const dateKey = (date: Date) => [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
  return { startDate: dateKey(start), endDate: dateKey(end) }
}

function isKuroNotification(value: unknown): value is { kuroNotification: true } {
  return typeof value === 'object'
    && value !== null
    && 'kuroNotification' in value
    && value.kuroNotification === true
}

async function reconcilePendingNotifications(notifications: PlannedNotification[]) {
  const pending = await LocalNotifications.getPending()
  const existing = pending.notifications.filter((notification) => isKuroNotification(notification.extra))
  const existingIds = new Set(existing.map((notification) => notification.id))
  const desiredIds = new Set(notifications.map((notification) => notification.id))
  const additions = notifications.filter((notification) => !existingIds.has(notification.id))

  if (isAndroid()) {
    await LocalNotifications.createChannel({
      id: 'kuro-schedule',
      name: 'Roosterherinneringen',
      description: 'Les-, pauze- en roosterherinneringen van KURO',
      importance: 4,
    })
  }
  if (additions.length > 0) await LocalNotifications.schedule({ notifications: additions })

  const removals = existing
    .filter((notification) => !desiredIds.has(notification.id))
    .map(({ id }) => ({ id }))
  if (removals.length > 0) await LocalNotifications.cancel({ notifications: removals })
}

function createScheduleChangeNotifications(
  dates: string[],
  fingerprints: Record<string, string>,
  translate: ReturnType<typeof usePreferences>['t'],
  locale: string,
  now = new Date(),
): PlannedNotification[] {
  return dates.map((date) => {
    const formattedDate = new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(new Date(`${date}T12:00:00`))
    return {
      id: notificationId(`schedule-change:${date}:${fingerprints[date]}`),
      title: translate('notifications.scheduleChangeTitle'),
      body: translate('notifications.scheduleChangeBody', { date: formattedDate }),
      schedule: { at: new Date(now.getTime() + 5_000), allowWhileIdle: true },
      extra: { kuroNotification: true, date, kind: 'schedule-change' as const },
      channelId: 'kuro-schedule',
    }
  })
}

function notificationId(key: string) {
  let hash = 2166136261
  for (let index = 0; index < key.length; index += 1) {
    hash ^= key.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0) % 2_000_000_000 + 1
}

function NotificationRuntime({
  permission,
  preferences,
  setError,
}: {
  permission: NotificationPermission
  preferences: NotificationPreferences
  setError: (error: string | null) => void
}) {
  const { language, locale, t } = usePreferences()
  const { customProfiles, selectedProfileId } = useScheduleProfiles()
  const communityQuery = useCommunityScheduleProfiles()
  const [providerId, setProviderId] = useState(getActiveProviderId)
  const [range, setRange] = useState(currentRange)
  const taskRevision = useRef(0)
  const taskQueue = useRef<Promise<void>>(Promise.resolve())
  const profile = [
    ...customProfiles,
    ...(communityQuery.data ?? []),
    genericScheduleProfile,
  ].find((item) => item.id === selectedProfileId) ?? genericScheduleProfile
  const enabled = permission === 'granted'
    && providerId !== 'mock'
    && hasEnabledPreference(preferences)
  const scheduleQuery = useQuery({
    queryKey: ['notification-schedule', providerId, range.startDate, range.endDate],
    queryFn: async () => {
      const provider = getScheduleProvider(providerId)
      if (await provider.getConnectionState?.() !== 'connected') return []
      const result = await createScheduleRepository(providerId).getRange(range.startDate, range.endDate)
      if (!result.data) throw new Error(result.error?.message ?? 'The timetable is unavailable.')
      return result.data
    },
    enabled,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  })

  useEffect(() => {
    const updateProvider = (event: Event) => {
      if (event instanceof CustomEvent) {
        const value: unknown = event.detail
        if (value === 'somtoday' || value === 'zermelo' || value === 'mock') setProviderId(value)
      }
    }
    window.addEventListener('kuro-provider-changed', updateProvider)
    const timer = window.setInterval(() => {
      const next = currentRange()
      setRange((current) => current.startDate === next.startDate ? current : next)
    }, 60_000)
    return () => {
      window.removeEventListener('kuro-provider-changed', updateProvider)
      window.clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    const revision = ++taskRevision.current
    let active = true
    taskQueue.current = taskQueue.current.then(async () => {
      if (!active || taskRevision.current !== revision) return
      if (permission === 'checking') return
      if (permission !== 'granted' || providerId === 'mock' || !hasEnabledPreference(preferences)) {
        await reconcilePendingNotifications([])
        if (active) setError(null)
        return
      }
      if (scheduleQuery.isError) {
        throw scheduleQuery.error
      }
      if (!scheduleQuery.data) return

      const days = scheduleQuery.data
      const existingState = readScheduleFingerprints()
      const previous = existingState[providerId] ?? {}
      const freshDays = days.filter((day) => day.freshness !== 'stale' && day.freshness !== 'unavailable')
      const current = createScheduleFingerprints(freshDays)
      const changedDates = preferences.scheduleChanges
        ? findChangedScheduleDates(previous, current)
        : []
      const planned = createScheduleNotifications(days, profile, preferences, t)
      const changes = createScheduleChangeNotifications(changedDates, current, t, locale)
      await reconcilePendingNotifications([...planned, ...changes])

      if (freshDays.length > 0) {
        const oldestDate = new Date()
        oldestDate.setDate(oldestDate.getDate() - 2)
        const cutoff = [
          oldestDate.getFullYear(),
          String(oldestDate.getMonth() + 1).padStart(2, '0'),
          String(oldestDate.getDate()).padStart(2, '0'),
        ].join('-')
        const nextState = { ...existingState }
        const providerFingerprints = {
          ...previous,
          ...current,
        }
        for (const date of Object.keys(providerFingerprints)) {
          if (date < cutoff || date > range.endDate) {
            delete providerFingerprints[date]
          }
        }
        nextState[providerId] = providerFingerprints
        saveScheduleFingerprints(nextState)
      }
      if (active) setError(null)
    }).catch((error: unknown) => {
      if (active) {
        const message = error instanceof Error ? error.message : 'Notification delivery failed.'
        setError(message)
        console.error('KURO notification scheduling failed.', error)
      }
    })
    return () => {
      active = false
    }
  }, [
    language,
    locale,
    permission,
    preferences,
    profile,
    providerId,
    range.endDate,
    scheduleQuery.data,
    scheduleQuery.error,
    scheduleQuery.isError,
    setError,
    t,
  ])

  return null
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [permission, setPermission] = useState<NotificationPermission>('checking')
  const [exactAlarmAllowed, setExactAlarmAllowed] = useState<boolean | null>(null)
  const [requestingPermission, setRequestingPermission] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [preferences, setPreferences] = useState(() => readNotificationPreferences().preferences)

  useEffect(() => {
    let active = true
    const refreshPermission = async () => {
      try {
        if (isAndroid()) {
          const result = await LocalNotifications.checkPermissions()
          const exact = await LocalNotifications.checkExactNotificationSetting()
          if (!active) return
          setPermission(result.display === 'granted'
            ? 'granted'
            : result.display === 'denied' ? 'denied' : 'prompt')
          setExactAlarmAllowed(exact.exact_alarm === 'granted')
        } else {
          setPermission(localPermission())
        }
      } catch (caught) {
        if (!active) return
        setPermission('unsupported')
        setError(caught instanceof Error ? caught.message : 'Notification permission is unavailable.')
      }
    }
    void refreshPermission()
    const permissionChanged = () => {
      if (!isAndroid()) setPermission(localPermission())
    }
    const preferenceChanged = () => {
      setPreferences(readNotificationPreferences().preferences)
    }
    const focus = () => void refreshPermission()
    window.addEventListener('kuro-notification-permission-changed', permissionChanged)
    window.addEventListener('kuro-notification-preferences-changed', preferenceChanged)
    window.addEventListener('focus', focus)
    const appStateListener = isAndroid()
      ? App.addListener('appStateChange', ({ isActive }) => {
        if (isActive) void refreshPermission()
      })
      : null
    return () => {
      active = false
      window.removeEventListener('kuro-notification-permission-changed', permissionChanged)
      window.removeEventListener('kuro-notification-preferences-changed', preferenceChanged)
      window.removeEventListener('focus', focus)
      if (appStateListener) void appStateListener.then((listener) => listener.remove())
    }
  }, [])

  async function requestPermission() {
    setRequestingPermission(true)
    setError(null)
    try {
      const result = isAndroid()
        ? await LocalNotifications.requestPermissions()
        : typeof Notification === 'undefined'
          ? { display: 'denied' as const }
          : { display: await Notification.requestPermission() }
      setPermission(result.display === 'granted' ? 'granted' : result.display === 'denied' ? 'denied' : 'prompt')
      if (isAndroid()) {
        const exact = await LocalNotifications.checkExactNotificationSetting()
        setExactAlarmAllowed(exact.exact_alarm === 'granted')
      }
      window.dispatchEvent(new Event('kuro-notification-permission-changed'))
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Notification permission could not be requested.'
      setError(message)
    } finally {
      setRequestingPermission(false)
    }
  }

  async function requestExactAlarmAccess() {
    if (!isAndroid()) return
    setError(null)
    try {
      const result = await LocalNotifications.changeExactNotificationSetting()
      setExactAlarmAllowed(result.exact_alarm === 'granted')
      window.dispatchEvent(new Event('kuro-notification-permission-changed'))
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Exact alarm access could not be opened.'
      setError(message)
    }
  }

  const value = useMemo<NotificationContextValue>(() => ({
    permission,
    exactAlarmAllowed,
    requestingPermission,
    error,
    requestPermission,
    requestExactAlarmAccess,
  }), [error, exactAlarmAllowed, permission, requestingPermission])

  return (
    <NotificationContext.Provider value={value}>
      {children}
      <NotificationRuntime
        permission={permission}
        preferences={preferences}
        setError={setError}
      />
      <NotificationRouteHandler />
    </NotificationContext.Provider>
  )
}

function NotificationRouteHandler() {
  const navigate = useNavigate()

  useEffect(() => {
    const listener = LocalNotifications.addListener('localNotificationActionPerformed', (action) => {
      const extra: unknown = action.notification.extra
      const date = typeof extra === 'object' && extra !== null && 'date' in extra
        ? extra.date
        : null
      navigate(typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)
        ? `/schedule?date=${date}`
        : '/schedule')
    })
    return () => {
      void listener.then((handle) => handle.remove())
    }
  }, [navigate])

  return null
}

export function useNotifications() {
  const context = useContext(NotificationContext)
  if (!context) throw new Error('useNotifications must be used within NotificationProvider')
  return context
}
