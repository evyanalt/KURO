export type SchoolworkSource = 'local' | 'somtoday' | 'zermelo'

export interface HomeworkAssignment {
  id: string
  title: string
  subject: string
  dueDate: string
  description: string
  completed: boolean
  source: SchoolworkSource
  providerId?: string
}

export interface GradeRecord {
  id: string
  subject: string
  title: string
  score: number
  maxScore: number
  weight: number
  date: string
  source: SchoolworkSource
  providerId?: string
}

export interface GradeSnapshot {
  modelSchemaVersion: 1
  snapshotId: string
  providerId: 'somtoday'
  accountId: string
  fetchedAt: string
  completeness: 'full' | 'partial'
  warnings: import('./schedule').ScheduleWarning[]
  grades: GradeRecord[]
}

export interface SchoolworkState {
  schemaVersion: 1
  homework: HomeworkAssignment[]
  grades: GradeRecord[]
}
