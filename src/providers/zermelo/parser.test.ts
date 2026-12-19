import { describe, expect, it } from 'vitest'
import {
  enumerateDates,
  normalizeZermeloPortal,
  parseZermeloWeek,
  parseZermeloUser,
  zermeloWeekKey,
} from './parser'

const mondayEpoch = Date.UTC(2027, 0, 4) / 1000
const response = {
  response: {
    status: 200,
    data: [{
      appointments: [
        {
          id: 101,
          version: 3,
          start: mondayEpoch,
          end: mondayEpoch + 3600,
          subjects: [{ name: 'Wiskunde' }, { name: 'Natuurkunde' }],
          teachers: [{ abbreviation: 'JD' }],
          locations: [{ name: 'B1.02' }],
          groups: [{ name: '5A' }],
          startTimeSlotName: '2',
          schedulerRemark: 'Lokaal gewijzigd',
          cancelled: false,
        },
        {
          id: 102,
          start: mondayEpoch + 3600,
          end: mondayEpoch + 7200,
          subjects: [{ name: 'Engels' }],
          cancelled: true,
        },
      ],
    }],
  },
}

describe('Zermelo response normalization', () => {
  it('accepts portal slugs and rejects URL fragments or host injection', () => {
    expect(normalizeZermeloPortal('  Noord-College ')).toBe('noord-college')
    expect(normalizeZermeloPortal('school.zportal.nl')).toBeUndefined()
    expect(normalizeZermeloPortal('school/path')).toBeUndefined()
  })

  it('maps lesson details, cancellation, and empty days without inventing fields', () => {
    const days = parseZermeloWeek(
      response,
      '2027-01-04',
      '2027-01-06',
      'zermelo:noord-college',
      'Europe/Amsterdam',
    )

    expect(days).toHaveLength(3)
    expect(days?.[0].lessons).toHaveLength(2)
    expect(days?.[0].lessons[0]).toMatchObject({
      subject: 'Wiskunde',
      subjects: ['Wiskunde', 'Natuurkunde'],
      teacher: 'JD',
      room: 'B1.02',
      groups: ['5A'],
      period: 2,
      status: 'scheduled',
      note: 'Lokaal gewijzigd',
      providerReference: {
        providerId: 'zermelo',
        providerAppointmentId: '101',
        providerVersion: '3',
      },
    })
    expect(days?.[0].lessons[1].status).toBe('cancelled')
    expect(days?.[1].lessons).toEqual([])
  })

  it('rejects malformed response envelopes and user records', () => {
    expect(parseZermeloWeek({}, '2027-01-04', '2027-01-04', 'a', 'UTC')).toBeUndefined()
    expect(parseZermeloUser({ response: { data: [{ code: 'abc' }] } })).toBeUndefined()
    expect(parseZermeloUser({
      response: { status: 200, data: [{ code: 'student', isEmployee: false }] },
    })).toEqual({ userType: 'student', displayName: 'student' })
  })

  it('enumerates inclusive local calendar dates and ISO week-year boundaries', () => {
    expect(enumerateDates('2026-12-31', '2027-01-02')).toEqual([
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ])
    expect(zermeloWeekKey('2026-12-28')).toBe('202653')
    expect(zermeloWeekKey('2027-01-04')).toBe('202701')
    expect(zermeloWeekKey('2027-02-30')).toBeUndefined()
  })
})
