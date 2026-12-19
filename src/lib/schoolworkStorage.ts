import type { GradeRecord, HomeworkAssignment, SchoolworkSource, SchoolworkState } from '../models/schoolwork'

export const SCHOOLWORK_STORAGE_KEY = 'kuro.schoolwork'
const SCHOOLWORK_SOURCES: SchoolworkSource[] = ['local', 'somtoday', 'zermelo']

export const emptySchoolworkState = (): SchoolworkState => ({
  schemaVersion: 1,
  homework: [],
  grades: [],
})

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T12:00:00`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function parseHomework(value: unknown): HomeworkAssignment {
  if (
    !isRecord(value)
    || typeof value.id !== 'string'
    || value.id.length === 0
    || typeof value.title !== 'string'
    || value.title.trim().length === 0
    || value.title.length > 160
    || typeof value.subject !== 'string'
    || value.subject.trim().length === 0
    || value.subject.length > 80
    || !isDate(value.dueDate)
    || typeof value.description !== 'string'
    || value.description.length > 1000
    || typeof value.completed !== 'boolean'
    || !SCHOOLWORK_SOURCES.includes(value.source as SchoolworkSource)
    || (value.providerId !== undefined && typeof value.providerId !== 'string')
  ) {
    throw new Error('Stored homework contains an invalid assignment.')
  }
  return {
    id: value.id,
    title: value.title.trim(),
    subject: value.subject.trim(),
    dueDate: value.dueDate,
    description: value.description,
    completed: value.completed,
    source: value.source as SchoolworkSource,
    ...(typeof value.providerId === 'string' ? { providerId: value.providerId } : {}),
  }
}

function parseGrade(value: unknown): GradeRecord {
  if (
    !isRecord(value)
    || typeof value.id !== 'string'
    || value.id.length === 0
    || typeof value.subject !== 'string'
    || value.subject.trim().length === 0
    || value.subject.length > 80
    || typeof value.title !== 'string'
    || value.title.trim().length === 0
    || value.title.length > 160
    || typeof value.score !== 'number'
    || !Number.isFinite(value.score)
    || value.score < 0
    || typeof value.maxScore !== 'number'
    || !Number.isFinite(value.maxScore)
    || value.maxScore <= 0
    || value.score > value.maxScore
    || typeof value.weight !== 'number'
    || !Number.isFinite(value.weight)
    || value.weight <= 0
    || value.weight > 100
    || !isDate(value.date)
    || !SCHOOLWORK_SOURCES.includes(value.source as SchoolworkSource)
    || (value.providerId !== undefined && typeof value.providerId !== 'string')
  ) {
    throw new Error('Stored grades contain an invalid record.')
  }
  return {
    id: value.id,
    subject: value.subject.trim(),
    title: value.title.trim(),
    score: value.score,
    maxScore: value.maxScore,
    weight: value.weight,
    date: value.date,
    source: value.source as SchoolworkSource,
    ...(typeof value.providerId === 'string' ? { providerId: value.providerId } : {}),
  }
}

export function parseSchoolworkState(value: unknown): SchoolworkState {
  if (
    !isRecord(value)
    || value.schemaVersion !== 1
    || !Array.isArray(value.homework)
    || !Array.isArray(value.grades)
  ) {
    throw new Error('Stored schoolwork has an unsupported format.')
  }
  const homework = value.homework.map(parseHomework)
  const grades = value.grades.map(parseGrade)
  const ids = [...homework, ...grades].map((record) => record.id)
  if (new Set(ids).size !== ids.length) {
    throw new Error('Stored homework and grades contain duplicate IDs.')
  }
  return {
    schemaVersion: 1,
    homework,
    grades,
  }
}

export function calculateWeightedAverage(
  grades: ReadonlyArray<Pick<GradeRecord, 'score' | 'maxScore' | 'weight'>>,
): number | null {
  if (grades.length === 0) return null
  const totalWeight = grades.reduce((total, grade) => total + grade.weight, 0)
  if (totalWeight === 0) return null
  return grades.reduce(
    (total, grade) => total + (grade.score / grade.maxScore) * 10 * grade.weight,
    0,
  ) / totalWeight
}

export function readSchoolworkState(): { state: SchoolworkState; error: string | null } {
  try {
    const stored = window.localStorage.getItem(SCHOOLWORK_STORAGE_KEY)
    return {
      state: stored ? parseSchoolworkState(JSON.parse(stored)) : emptySchoolworkState(),
      error: null,
    }
  } catch (error) {
    return {
      state: emptySchoolworkState(),
      error: error instanceof Error ? error.message : 'Saved schoolwork could not be loaded.',
    }
  }
}

export function validateHomework(value: Omit<HomeworkAssignment, 'id' | 'completed' | 'source'>): Omit<HomeworkAssignment, 'id' | 'completed' | 'source'> {
  const assignment = parseHomework({
    ...value,
    id: 'validation',
    completed: false,
    source: 'local',
  })
  return {
    title: assignment.title,
    subject: assignment.subject,
    dueDate: assignment.dueDate,
    description: assignment.description,
  }
}

export function validateGrade(value: Omit<GradeRecord, 'id' | 'source'>): Omit<GradeRecord, 'id' | 'source'> {
  const grade = parseGrade({ ...value, id: 'validation', source: 'local' })
  return {
    subject: grade.subject,
    title: grade.title,
    score: grade.score,
    maxScore: grade.maxScore,
    weight: grade.weight,
    date: grade.date,
  }
}

export function saveSchoolworkState(state: SchoolworkState) {
  const validated = parseSchoolworkState(state)
  window.localStorage.setItem(SCHOOLWORK_STORAGE_KEY, JSON.stringify(validated))
  return validated
}
