import type { Lesson } from '../models/schedule'

export interface PositionedLesson {
  lesson: Lesson
  column: number
  columnCount: number
  groupId: number
}

export interface ConnectedLessonEdges {
  top: Set<string>
  bottom: Set<string>
  left: Set<string>
  right: Set<string>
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

export function getConnectedLessonEdges(lessons: Lesson[]): ConnectedLessonEdges {
  const positioned = layOutOverlappingLessons(lessons)
  const groups = new Map<number, PositionedLesson[]>()
  const edges: ConnectedLessonEdges = {
    top: new Set(),
    bottom: new Set(),
    left: new Set(),
    right: new Set(),
  }

  for (const item of positioned) {
    const group = groups.get(item.groupId) ?? []
    group.push(item)
    groups.set(item.groupId, group)
  }

  function connect(previous: Lesson, current: Lesson) {
    const gap = minutes(current.startTime) - minutes(previous.endTime)
    if (gap < 0 || gap > 5) return
    edges.bottom.add(previous.id)
    edges.top.add(current.id)
  }

  const orderedGroups = [...groups.values()].sort((a, b) => a[0].groupId - b[0].groupId)

  for (const group of orderedGroups) {
    const lanes = new Map<number, Lesson[]>()
    for (const { lesson, column } of group) {
      const lane = lanes.get(column) ?? []
      lane.push(lesson)
      lanes.set(column, lane)
    }

    for (const lane of lanes.values()) {
      lane.sort((a, b) => minutes(a.startTime) - minutes(b.startTime))
      for (let index = 1; index < lane.length; index += 1) {
        connect(lane[index - 1], lane[index])
      }
    }

    for (const item of group) {
      for (const neighbor of group) {
        const overlaps = minutes(item.lesson.startTime) < minutes(neighbor.lesson.endTime)
          && minutes(neighbor.lesson.startTime) < minutes(item.lesson.endTime)
        if (!overlaps) continue
        if (neighbor.column === item.column - 1) edges.left.add(item.lesson.id)
        if (neighbor.column === item.column + 1) edges.right.add(item.lesson.id)
      }
    }
  }

  for (let index = 1; index < orderedGroups.length; index += 1) {
    const previousGroup = orderedGroups[index - 1]
    const currentGroup = orderedGroups[index]
    const previousEnd = Math.max(...previousGroup.map(({ lesson }) => minutes(lesson.endTime)))
    const currentStart = Math.min(...currentGroup.map(({ lesson }) => minutes(lesson.startTime)))
    const groupGap = currentStart - previousEnd
    if (groupGap < 0 || groupGap > 5) continue

    for (const { lesson } of previousGroup) {
      const gap = currentStart - minutes(lesson.endTime)
      if (gap >= 0 && gap <= 5) edges.bottom.add(lesson.id)
    }
    for (const { lesson } of currentGroup) {
      const gap = minutes(lesson.startTime) - previousEnd
      if (gap >= 0 && gap <= 5) edges.top.add(lesson.id)
    }
  }

  return edges
}
