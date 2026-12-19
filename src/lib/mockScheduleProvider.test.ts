import { describe, expect, it } from 'vitest'
import { mockScheduleProvider } from './mockScheduleProvider'

describe('mock schedule provider', () => {
  it('returns cancelled, changed, overlapping and empty demo states', async () => {
    const monday = await mockScheduleProvider.getSchedule('2026-12-21')
    expect(monday.ok).toBe(true)
    if (!monday.ok) return
    expect(monday.data.lessons.some((lesson) => lesson.status === 'cancelled')).toBe(true)
    expect(monday.data.lessons.some((lesson) => lesson.status === 'changed')).toBe(true)
    expect(monday.data.lessons.some((lesson) => lesson.status === 'added')).toBe(true)
    expect(monday.data.providerId).toBe('mock')

    const weekend = await mockScheduleProvider.getSchedule('2026-12-20')
    expect(weekend.ok).toBe(true)
    if (weekend.ok) expect(weekend.data.lessons).toEqual([])
  })

  it('returns realistic demo homework', async () => {
    const result = await mockScheduleProvider.getHomeworkRange?.('2026-12-21', '2026-12-25')
    expect(result?.ok).toBe(true)
    if (!result?.ok) return
    expect(result.data.assignments.length).toBeGreaterThan(0)
    expect(result.data.assignments.every((item) => item.providerId === 'mock')).toBe(true)
  })
})
