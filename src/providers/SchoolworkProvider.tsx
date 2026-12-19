import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import type { GradeRecord, HomeworkAssignment, SchoolworkState } from '../models/schoolwork'
import {
  readSchoolworkState,
  saveSchoolworkState,
  validateGrade,
  validateHomework,
} from '../lib/schoolworkStorage'

interface HomeworkInput {
  title: string
  subject: string
  dueDate: string
  description: string
}

interface GradeInput {
  subject: string
  title: string
  score: number
  maxScore: number
  weight: number
  date: string
}

interface SchoolworkContextValue extends SchoolworkState {
  storageError: string | null
  addHomework: (value: HomeworkInput) => void
  toggleHomework: (id: string) => void
  deleteHomework: (id: string) => void
  addGrade: (value: GradeInput) => void
  deleteGrade: (id: string) => void
}

const SchoolworkContext = createContext<SchoolworkContextValue | null>(null)

function createId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function SchoolworkProvider({ children }: { children: ReactNode }) {
  const [stored, setStored] = useState(readSchoolworkState)
  const stateRef = useRef(stored.state)

  const commit = useCallback((next: SchoolworkState) => {
    try {
      const state = saveSchoolworkState(next)
      stateRef.current = state
      setStored({ state, error: null })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Schoolwork could not be saved.'
      setStored((current) => ({ ...current, error: message }))
      throw error
    }
  }, [])

  const addHomework = useCallback((value: HomeworkInput) => {
    const assignment = validateHomework(value)
    commit({
      ...stateRef.current,
      homework: [...stateRef.current.homework, {
        ...assignment,
        id: createId(),
        completed: false,
        source: 'local',
      }],
    })
  }, [commit])

  const toggleHomework = useCallback((id: string) => {
    commit({
      ...stateRef.current,
      homework: stateRef.current.homework.map((item) => item.id === id
        ? { ...item, completed: !item.completed }
        : item),
    })
  }, [commit])

  const deleteHomework = useCallback((id: string) => {
    commit({
      ...stateRef.current,
      homework: stateRef.current.homework.filter((item) => item.id !== id),
    })
  }, [commit])

  const addGrade = useCallback((value: GradeInput) => {
    const grade = validateGrade(value)
    commit({
      ...stateRef.current,
      grades: [...stateRef.current.grades, {
        ...grade,
        id: createId(),
        source: 'local',
      }],
    })
  }, [commit])

  const deleteGrade = useCallback((id: string) => {
    commit({
      ...stateRef.current,
      grades: stateRef.current.grades.filter((grade) => grade.id !== id),
    })
  }, [commit])

  const value = useMemo(() => ({
    ...stored.state,
    storageError: stored.error,
    addHomework,
    toggleHomework,
    deleteHomework,
    addGrade,
    deleteGrade,
  }), [stored, addHomework, toggleHomework, deleteHomework, addGrade, deleteGrade])

  return <SchoolworkContext.Provider value={value}>{children}</SchoolworkContext.Provider>
}

export function useSchoolwork() {
  const value = useContext(SchoolworkContext)
  if (!value) throw new Error('useSchoolwork must be used within SchoolworkProvider.')
  return value
}

export type { GradeInput, HomeworkInput, GradeRecord, HomeworkAssignment }
