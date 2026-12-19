import type { Lesson } from '../models/schedule'

export interface PositionedLesson {
  lesson: Lesson
  column: number
  columnCount: number
  groupId: number
}

function minutes(time: string) {
  const [hours, minutesPart] = time.split(':').map(Number)
  return hours * 60 + minutesPart
}

export function layOutOverlappingLessons(lessons: Lesson[]): PositionedLesson[] {
  const ordered = [...lessons].sort(
    (a, b) => minutes(a.startTime) - minutes(b.startTime) || minutes(b.endTime) - minutes(a.endTime),
  )
  const positioned: PositionedLesson[] = []

  let group: Lesson[] = []
  let groupEnd = -1
  let groupId = 0

  function flushGroup() {
    if (group.length === 0) return

    const columnEnds: number[] = []
    const assigned = new Map<string, number>()

    for (const lesson of group) {
      const start = minutes(lesson.startTime)
      let column = columnEnds.findIndex((end) => end <= start)
      if (column === -1) column = columnEnds.length
      columnEnds[column] = minutes(lesson.endTime)
      assigned.set(lesson.id, column)
    }

    const columnCount = Math.max(1, columnEnds.length)
    for (const lesson of group) {
      positioned.push({
        lesson,
        column: assigned.get(lesson.id) ?? 0,
        columnCount,
        groupId,
      })
    }

    group = []
    groupEnd = -1
    groupId += 1
  }

  for (const lesson of ordered) {
    const start = minutes(lesson.startTime)
    if (group.length > 0 && start >= groupEnd) {
      flushGroup()
    }

    group.push(lesson)
    groupEnd = Math.max(groupEnd, minutes(lesson.endTime))
  }

  flushGroup()
  return positioned
}
