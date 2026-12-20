import { describe, expect, it } from 'vitest'
import {
  filterSomtodaySchools,
  findSomtodaySchoolProfile,
  normalizeSchoolName,
  parseSomtodaySchools,
  type SomtodaySchool,
} from './somtodaySchools'
import { genericScheduleProfile } from './scheduleProfiles'

const schools: SomtodaySchool[] = [
  { uuid: '11111111-1111-1111-1111-111111111111', name: 'Élan College', city: 'Utrecht', alias: 'Elan Lyceum', zermeloPortal: 'elan' },
  { uuid: '22222222-2222-2222-2222-222222222222', name: 'College Noord', city: 'Groningen' },
]

describe('Somtoday school data', () => {
  it('parses the organizations registry and rejects invalid or duplicate UUIDs', () => {
    expect(parseSomtodaySchools([{
      instellingen: [
        {
          uuid: schools[0].uuid,
          naam: schools[0].name,
          alias: schools[0].alias,
          zermeloPortal: schools[0].zermeloPortal,
          plaats: schools[0].city,
        },
      ],
    }])).toEqual([schools[0]])

    expect(() => parseSomtodaySchools([{
      instellingen: [
        { uuid: schools[0].uuid, naam: 'A', plaats: '' },
        { uuid: schools[0].uuid, naam: 'B', plaats: '' },
      ],
    }])).toThrow(/duplicate UUIDs/)
    expect(() => parseSomtodaySchools([])).toThrow(/unsupported format/)
  })

  it('searches school names and cities without accents or punctuation', () => {
    expect(normalizeSchoolName('Élan & College')).toBe('elan en college')
    expect(filterSomtodaySchools(schools, 'elan utrecht')).toEqual([schools[0]])
    expect(filterSomtodaySchools(schools, 'elan lyceum')).toEqual([schools[0]])
    expect(filterSomtodaySchools(schools, 'groningen')).toEqual([schools[1]])
    expect(filterSomtodaySchools(schools, '')).toEqual([])
  })

  it('matches only an exact normalized school name', () => {
    const school = { ...schools[0], name: 'Openbaar Onderwijs Groningen', alias: 'Harens Lyceum' }
    const matchingProfile = {
      ...genericScheduleProfile,
      id: 'elan-profile',
      name: 'Élan timetable',
      school: 'Harens Lyceum',
      provenance: { origin: 'community' as const, verification: 'community-reviewed' as const },
    }
    const unrelatedProfile = { ...matchingProfile, id: 'openbaar-onderwijs', school: 'Openbaar Onderwijs' }

    expect(findSomtodaySchoolProfile(school, [unrelatedProfile, matchingProfile])).toBe(matchingProfile)
    expect(findSomtodaySchoolProfile(school, [unrelatedProfile])).toBeUndefined()
  })
})
