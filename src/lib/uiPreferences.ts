export interface NotificationPreferences {
  beforeLesson: boolean
  lessonLeadMinutes: number
  beforeBreakEnds: boolean
  breakLeadMinutes: number
  atBreakEnd: boolean
  scheduleChanges: boolean
  dailyReminder: boolean
  dailyReminderTime: string
}

export const defaultNotificationPreferences: NotificationPreferences = {
  beforeLesson: true,
  lessonLeadMinutes: 10,
  beforeBreakEnds: false,
  breakLeadMinutes: 5,
  atBreakEnd: false,
  scheduleChanges: true,
  dailyReminder: false,
  dailyReminderTime: '07:00',
}

const NOTIFICATION_PREFERENCES_KEY = 'kuro.notificationPreferences'
const PROFILE_IMAGE_KEY = 'kuro.profileImage'
const ALLOWED_LEAD_TIMES = [5, 10, 15, 30]
const PROFILE_IMAGE_PATTERN = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parseNotificationPreferences(value: unknown): NotificationPreferences {
  if (
    !isRecord(value)
    || typeof value.beforeLesson !== 'boolean'
    || typeof value.lessonLeadMinutes !== 'number'
    || !ALLOWED_LEAD_TIMES.includes(value.lessonLeadMinutes)
    || typeof value.beforeBreakEnds !== 'boolean'
    || typeof value.breakLeadMinutes !== 'number'
    || !ALLOWED_LEAD_TIMES.includes(value.breakLeadMinutes)
    || typeof value.atBreakEnd !== 'boolean'
    || typeof value.scheduleChanges !== 'boolean'
    || typeof value.dailyReminder !== 'boolean'
    || typeof value.dailyReminderTime !== 'string'
    || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value.dailyReminderTime)
  ) {
    throw new Error('Notification preferences contain invalid values.')
  }
  return {
    beforeLesson: value.beforeLesson,
    lessonLeadMinutes: value.lessonLeadMinutes,
    beforeBreakEnds: value.beforeBreakEnds,
    breakLeadMinutes: value.breakLeadMinutes,
    atBreakEnd: value.atBreakEnd,
    scheduleChanges: value.scheduleChanges,
    dailyReminder: value.dailyReminder,
    dailyReminderTime: value.dailyReminderTime,
  }
}

export function readNotificationPreferences(): { preferences: NotificationPreferences; error: string | null } {
  try {
    const stored = localStorage.getItem(NOTIFICATION_PREFERENCES_KEY)
    return {
      preferences: stored ? parseNotificationPreferences(JSON.parse(stored)) : defaultNotificationPreferences,
      error: null,
    }
  } catch (error) {
    return {
      preferences: defaultNotificationPreferences,
      error: error instanceof Error ? error.message : 'Notification preferences could not be loaded.',
    }
  }
}

export function saveNotificationPreferences(value: NotificationPreferences) {
  const parsed = parseNotificationPreferences(value)
  localStorage.setItem(NOTIFICATION_PREFERENCES_KEY, JSON.stringify(parsed))
}

export function readProfileImage(): { image: string | null; error: string | null } {
  try {
    const value = localStorage.getItem(PROFILE_IMAGE_KEY)
    if (!value) return { image: null, error: null }
    if (value.length > 700_000 || !PROFILE_IMAGE_PATTERN.test(value)) {
      return { image: null, error: 'Saved profile picture is invalid or exceeds the supported size limit.' }
    }
    return { image: value, error: null }
  } catch (error) {
    return {
      image: null,
      error: error instanceof Error ? error.message : 'Saved profile picture could not be loaded.',
    }
  }
}

export function saveProfileImage(value: string) {
  if (value.length > 700_000 || !PROFILE_IMAGE_PATTERN.test(value)) {
    throw new Error('Profile picture must be a JPEG image smaller than 512 KB.')
  }
  localStorage.setItem(PROFILE_IMAGE_KEY, value)
}

export function removeProfileImage() {
  localStorage.removeItem(PROFILE_IMAGE_KEY)
}
