import {
  Atom,
  BookOpen,
  BookOpenText,
  Calculator,
  FlaskConical,
  Languages,
  Landmark,
  type LucideIcon,
} from 'lucide-react'
import subjectIconDefinitions from '../data/subject-icons.json'

const iconComponents: Record<string, LucideIcon> = {
  Atom,
  BookOpenText,
  Calculator,
  FlaskConical,
  Languages,
  Landmark,
}

export function getSubjectIcon(subject?: string) {
  const normalizedSubject = subject?.trim().toLocaleLowerCase()
  const definition = subjectIconDefinitions.find((entry) =>
    entry.subjects.some((name) => name.toLocaleLowerCase() === normalizedSubject),
  )
  const Icon = (definition && iconComponents[definition.icon]) || BookOpen
  return <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
}
