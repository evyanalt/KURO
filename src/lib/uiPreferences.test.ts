import { describe, expect, it } from 'vitest'
import { defaultNotificationPreferences, parseNotificationPreferences, saveProfileImage } from './uiPreferences'

describe('UI preference validation', () => {
  it('accepts and normalizes notification preferences', () => {
    expect(parseNotificationPreferences(defaultNotificationPreferences)).toEqual(defaultNotificationPreferences)
    expect(parseNotificationPreferences(defaultNotificationPreferences).lessonLeadMinutes).toBe(10)
  })

  it('rejects invalid notification times and intervals', () => {
    expect(() => parseNotificationPreferences({
      ...defaultNotificationPreferences,
      breakLeadMinutes: 7,
    })).toThrow('invalid values')
    expect(() => parseNotificationPreferences({
      ...defaultNotificationPreferences,
      lessonLeadMinutes: '15',
    })).toThrow('invalid values')
    expect(() => parseNotificationPreferences({
      ...defaultNotificationPreferences,
      dailyReminderTime: '25:61',
    })).toThrow('invalid values')
  })

  it('only accepts bounded JPEG profile images', () => {
    expect(() => saveProfileImage('data:image/svg+xml,<svg/>')).toThrow('JPEG image')
    expect(() => saveProfileImage(`data:image/jpeg;base64,${'a'.repeat(700_001)}`)).toThrow('JPEG image')
  })
})
