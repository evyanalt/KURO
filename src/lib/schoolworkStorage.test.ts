import { describe, expect, it } from 'vitest'
import {
  calculateWeightedAverage,
  emptySchoolworkState,
  parseSchoolworkState,
  validateGrade,
  validateHomework,
} from './schoolworkStorage'

describe('local schoolwork data', () => {
  it('validates homework and grade entries before storing them', () => {
    expect(validateHomework({
      title: 'Read chapter 3',
      subject: 'Biology',
      dueDate: '2026-12-20',
      description: '',
    })).toEqual({
      title: 'Read chapter 3',
      subject: 'Biology',
      dueDate: '2026-12-20',
      description: '',
    })
    expect(validateGrade({
      subject: 'Math',
      title: 'Algebra test',
      score: 8,
      maxScore: 10,
      weight: 2,
      date: '2026-12-19',
    }).score).toBe(8)
    expect(() => validateHomework({
      title: '',
      subject: 'Biology',
      dueDate: '2026-02-30',
      description: '',
    })).toThrow()
    expect(() => validateGrade({
      subject: 'Math',
      title: 'Algebra test',
      score: 11,
      maxScore: 10,
      weight: 1,
      date: '2026-12-19',
    })).toThrow()
  })

  it('parses versioned schoolwork state and rejects duplicate IDs', () => {
    const state = {
      ...emptySchoolworkState(),
      homework: [{
        id: 'local-1',
        title: 'Read chapter 3',
        subject: 'Biology',
        dueDate: '2026-12-20',
        description: '',
        completed: false,
        source: 'local',
      }],
    }
    expect(parseSchoolworkState(state)).toEqual(state)
    expect(() => parseSchoolworkState({
      ...state,
      grades: [{
        id: 'local-1',
        title: 'Test',
        subject: 'Biology',
        score: 8,
        maxScore: 10,
        weight: 1,
        date: '2026-12-19',
        source: 'local',
      }],
    })).toThrow('duplicate IDs')
  })

  it('calculates weighted averages on a ten-point scale', () => {
    expect(calculateWeightedAverage([
      { score: 8, maxScore: 10, weight: 2 },
      { score: 6, maxScore: 10, weight: 1 },
    ])).toBeCloseTo(7.333, 2)
    expect(calculateWeightedAverage([])).toBeNull()
  })
})
