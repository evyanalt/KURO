import { describe, expect, it } from 'vitest'
import type { Lesson } from '../models/schedule'
import { getConnectedLessonEdges, layOutOverlappingLessons } from './scheduleLayout'

function lesson(id: string, startTime: string, endTime: string): Lesson {
  return {
    id,
    period: 1,
    subject: id,
    teacher: '',
    room: '',
    startTime,
    endTime,
    status: 'scheduled',
  }
}

describe('week schedule connected lesson edges', () => {
  it('connects exact and near-consecutive lessons', () => {
    const edges = getConnectedLessonEdges([
      lesson('first', '08:00', '08:45'),
      lesson('second', '08:50', '09:35'),
    ])

    expect(edges.bottom.has('first')).toBe(true)
    expect(edges.top.has('second')).toBe(true)
  })

  it('does not connect lessons with larger gaps or overlapping times', () => {
    const separated = getConnectedLessonEdges([
      lesson('first', '08:00', '08:45'),
      lesson('later', '09:00', '09:45'),
    ])
    const overlapping = getConnectedLessonEdges([
      lesson('first', '08:00', '09:00'),
      lesson('second', '08:55', '09:45'),
    ])

    expect(separated.top.size).toBe(0)
    expect(separated.bottom.size).toBe(0)
    expect(overlapping.top.size).toBe(0)
    expect(overlapping.bottom.size).toBe(0)
  })

  it('connects consecutive appointments within the same overlap lane only', () => {
    const edges = getConnectedLessonEdges([
      lesson('lane-a', '08:00', '10:00'),
      lesson('lane-b', '08:30', '11:00'),
      lesson('next-a', '10:00', '10:30'),
      lesson('after-a', '10:30', '11:30'),
    ])

    expect(edges.bottom.has('lane-a')).toBe(true)
    expect(edges.top.has('next-a')).toBe(true)
    expect(edges.bottom.has('next-a')).toBe(true)
    expect(edges.top.has('after-a')).toBe(true)
    expect(edges.bottom.has('lane-b')).toBe(false)
    expect(edges.top.has('lane-b')).toBe(false)
  })

  it('places simultaneous lessons in separate columns and connects only their inner horizontal edges', () => {
    const simultaneous = [
      lesson('math', '10:30', '11:20'),
      lesson('art', '10:30', '11:20'),
    ]
    const positioned = layOutOverlappingLessons(simultaneous)
    const edges = getConnectedLessonEdges(simultaneous)

    expect(positioned.map(({ column }) => column)).toEqual([0, 1])
    expect(positioned.every(({ columnCount }) => columnCount === 2)).toBe(true)
    expect(edges.right.has('math')).toBe(true)
    expect(edges.left.has('art')).toBe(true)
    expect(edges.top.size).toBe(0)
    expect(edges.bottom.size).toBe(0)
  })

  it('connects a simultaneous row to the full-width lesson directly below it', () => {
    const lessons = [
      lesson('math', '10:30', '11:20'),
      lesson('art', '10:30', '11:20'),
      lesson('english', '11:20', '12:10'),
    ]
    const edges = getConnectedLessonEdges(lessons)

    expect(edges.bottom.has('math')).toBe(true)
    expect(edges.bottom.has('art')).toBe(true)
    expect(edges.top.has('english')).toBe(true)
    expect(edges.right.has('math')).toBe(true)
    expect(edges.left.has('art')).toBe(true)
  })
})
