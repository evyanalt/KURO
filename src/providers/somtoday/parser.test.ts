import { describe, expect, it } from 'vitest'
import {
  parseSomtodayGrades,
  parseSomtodayHomework,
  parseSomtodayLesson,
  parseSomtodayTimetable,
} from './parser'

describe('Somtoday response parser', () => {
  it('maps timetable fields and preserves cancellation/change status', () => {
    const lesson = parseSomtodayLesson({
      links: [{ id: 8849104409, rel: 'self' }],
      additionalObjects: {
        vak: { naam: 'Wiskunde B' },
        docentAfkortingen: 'Stk',
      },
      locatie: '217',
      beginDatumTijd: '2026-12-21T11:15:00.000+01:00',
      eindDatumTijd: '2026-12-21T12:00:00.000+01:00',
      beginLesuur: 4,
      eindLesuur: 4,
      omschrijving: 'Paragraaf 4',
      afspraakStatus: 'GEANNULEERD',
    }, 'somtoday-account', 'Europe/Amsterdam')

    expect(lesson).toMatchObject({
      subject: 'Wiskunde B',
      teacher: 'Stk',
      room: '217',
      period: 4,
      status: 'cancelled',
      startTime: '11:15',
      endTime: '12:00',
      timezone: 'Europe/Amsterdam',
    })
    expect(lesson?.id).toContain('8849104409')

    const changed = parseSomtodayLesson({
      links: [{ id: 2 }],
      beginDatumTijd: '2026-12-21T09:20:00+01:00',
      eindDatumTijd: '2026-12-21T10:10:00+01:00',
      afspraakStatus: 'GEWIJZIGD',
    }, 'somtoday-account', 'Europe/Amsterdam')
    expect(changed?.status).toBe('changed')
  })

  it('adds empty date days and ignores malformed appointments', () => {
    const days = parseSomtodayTimetable([
      {
        links: [{ id: 1 }],
        beginDatumTijd: '2026-12-21T09:20:00+01:00',
        eindDatumTijd: '2026-12-21T10:10:00+01:00',
        additionalObjects: { vak: { naam: 'Dutch' } },
      },
      { beginDatumTijd: 'missing' },
    ], '2026-12-21', '2026-12-23', 'somtoday-account', 'Europe/Amsterdam')

    expect(days).toHaveLength(3)
    expect(days[0].lessons).toHaveLength(1)
    expect(days[1].lessons).toEqual([])
    expect(days[2].lessons).toEqual([])
  })

  it('maps homework deadlines and completion without requiring optional fields', () => {
    const homework = parseSomtodayHomework([
      {
        links: [{ id: 77 }],
        datumTijd: '2026-12-22T16:00:00.000+01:00',
        gemaakt: true,
        additionalObjects: {
          lesgroep: {
            vak: { naam: 'Engels' },
          },
        },
        studiewijzerItem: {
          onderwerp: 'Vocabulary',
          omschrijving: 'Learn chapter 4.',
        },
      },
      {
        links: [{ id: 78 }],
      },
    ], 'somtoday-account', '2026-12-21', '2026-12-25')

    expect(homework).toHaveLength(1)
    expect(homework[0]).toMatchObject({
      id: 'somtoday:somtoday-account:77',
      title: 'Vocabulary',
      description: 'Learn chapter 4.',
      subject: 'Engels',
      dueDate: '2026-12-22',
      completed: true,
      completionSource: 'provider',
    })
  })

  it('keeps homework completion unknown when the provider omits it', () => {
    const homework = parseSomtodayHomework([
      {
        links: [{ id: 79 }],
        inleverDatumTijd: '2026-12-22T00:00:00',
        onderwerp: 'Read chapter 5',
      },
    ], 'somtoday-account', '2026-12-21', '2026-12-25')

    expect(homework).toHaveLength(1)
    expect(homework[0].completed).toBeNull()
  })

  it('preserves Somtoday homework formatting markup', () => {
    const homework = parseSomtodayHomework([
      {
        links: [{ id: 80 }],
        datumTijd: '2026-12-22T00:00:00',
        studiewijzerItem: {
          onderwerp: '<p>Read chapter 5</p>',
          omschrijving: '<p>Read&nbsp;chapter 5</p><p><strong>Bring</strong> a copy &amp; notes.</p>',
        },
      },
    ], 'somtoday-account', '2026-12-21', '2026-12-25')

    expect(homework[0]).toMatchObject({
      title: 'Read chapter 5',
      description: '<p>Read&nbsp;chapter 5</p><p><strong>Bring</strong> a copy &amp; notes.</p>',
    })
  })

  it('maps individual numeric results and excludes average/non-counting records', () => {
    const grades = parseSomtodayGrades([
      {
        links: [{ id: 101 }],
        resultaat: '6,8',
        geldendResultaat: '7.1',
        datumInvoer: '2026-12-19T13:41:11.805+01:00',
        type: 'Toetskolom',
        teltNietmee: false,
        vak: { naam: 'Wiskunde' },
      },
      {
        links: [{ id: 102 }],
        resultaat: '8.0',
        datumInvoer: '2026-12-19T13:41:11.805+01:00',
        type: 'ToetssoortGemiddeldeKolom',
        vak: { naam: 'Wiskunde' },
      },
      {
        links: [{ id: 103 }],
        resultaat: '9.0',
        datumInvoer: '2026-12-19T13:41:11.805+01:00',
        type: 'Toetskolom',
        teltNietmee: true,
        vak: { naam: 'Wiskunde' },
      },
    ], 'account-1')

    expect(grades).toEqual([{
      id: 'somtoday:account-1:101',
      subject: 'Wiskunde',
      title: 'Toetskolom',
      score: 7.1,
      maxScore: 10,
      weight: 1,
      date: '2026-12-19',
      source: 'somtoday',
      providerId: '101',
    }])
  })
})
