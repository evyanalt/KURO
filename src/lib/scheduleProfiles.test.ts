import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  findProfileBreak,
  findProfilePeriod,
  genericScheduleProfile,
  getScheduleDayDuration,
  getWeekdaySchedule,
  hasProfileTimeConflict,
  parseScheduleProfile,
  serializeScheduleProfile,
  validateScheduleProfile,
} from './scheduleProfiles'

describe('schedule profile format', () => {
  it('accepts and serializes the built-in profile', () => {
    expect(validateScheduleProfile(genericScheduleProfile)).toEqual({ valid: true, errors: [] })
    expect(parseScheduleProfile(serializeScheduleProfile(genericScheduleProfile))).toEqual(genericScheduleProfile)
  })

  it('rejects invalid JSON and unsupported schema versions', () => {
    expect(() => parseScheduleProfile('{')).toThrow('Could not parse schedule profile JSON')
    expect(validateScheduleProfile({ ...genericScheduleProfile, schemaVersion: 2 }).errors)
      .toContain('Unsupported schemaVersion "2"; expected 1')
  })

  it('rejects overlapping period and break ranges', () => {
    const invalid = structuredClone(genericScheduleProfile)
    invalid.weekdays.monday!.breaks![0].start = '09:00'
    expect(validateScheduleProfile(invalid).errors.some((error) => error.includes('overlaps'))).toBe(true)
  })

  it('loads the repository community schedule as unverified user-provided data', () => {
    const profileJson = readFileSync(
      new URL('../../public/community/schedule-profiles/netherlands/haren-lyceum.json', import.meta.url),
      'utf8',
    )
    const profile = parseScheduleProfile(profileJson)
    expect(profile.weekdays.monday?.periods).toHaveLength(8)
    expect(profile.provenance.verification).toBe('unverified')
  })

  it('validates every profile referenced by the community catalogue', () => {
    const catalogue = JSON.parse(readFileSync(
      new URL('../../public/community/schedule-profiles/index.json', import.meta.url),
      'utf8',
    )) as { schemaVersion: number; profiles: { id: string; name: string; path: string }[] }

    expect(catalogue.schemaVersion).toBe(1)
    const profiles = new Map<string, ReturnType<typeof parseScheduleProfile>>()
    for (const entry of catalogue.profiles) {
      const path = entry.path.replace(/^\/community\//, '../../public/community/')
      const profile = parseScheduleProfile(readFileSync(new URL(path, import.meta.url), 'utf8'))
      expect(profile.id).toBe(entry.id)
      expect(profile.name).toBe(entry.name)
      profiles.set(profile.id, profile)
    }

    expect(profiles.get('demo-seven-period-day')?.weekdays.monday?.periods).toHaveLength(7)
    expect(profiles.get('demo-shortened-wednesday')?.weekdays.wednesday?.periods).toHaveLength(4)
    expect(profiles.get('demo-shortened-wednesday')?.weekdays.monday?.periods).toHaveLength(7)
  })
})

describe('schedule profile calculations', () => {
  it('looks up weekday periods and exact profile breaks', () => {
    const monday = getWeekdaySchedule(genericScheduleProfile, new Date(2026, 11, 21, 12))
    expect(findProfilePeriod(monday, 3)?.start).toBe('10:25')
    expect(findProfileBreak(monday, '10:10', '10:25')?.type).toBe('short')
    expect(findProfileBreak(monday, '10:10', '10:30')).toBeUndefined()
    expect(getWeekdaySchedule(genericScheduleProfile, new Date(2026, 11, 20, 12))).toBeUndefined()
  })

  it('calculates the school-day span and detects provider-time conflicts without changing provider times', () => {
    const monday = getWeekdaySchedule(genericScheduleProfile, new Date(2026, 11, 21, 12))!
    const period = findProfilePeriod(monday, 1)!
    expect(getScheduleDayDuration(monday)).toBe(345)
    expect(hasProfileTimeConflict(period, '08:30', '09:20')).toBe(false)
    expect(hasProfileTimeConflict(period, '08:35', '09:25')).toBe(true)
  })
})
