import organizationsUrl from '../providers/somtoday/organisaties.json?url'
import type { ScheduleProfile } from '../models/scheduleProfile'

export interface SomtodaySchool {
  uuid: string
  name: string
  city: string
  alias?: string
  zermeloPortal?: string
}

export interface StoredSomtodaySchool {
  schemaVersion: 1
  uuid: string
  name: string
  city: string
  alias?: string
  zermeloPortal?: string
}

const STORAGE_KEY = 'kuro.somtodaySchool'
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parseSomtodaySchools(value: unknown): SomtodaySchool[] {
  if (!Array.isArray(value) || value.length !== 1 || !isRecord(value[0]) || !Array.isArray(value[0].instellingen)) {
    throw new Error('The bundled Somtoday school list has an unsupported format.')
  }

  const schools = value[0].instellingen.map((entry, index): SomtodaySchool => {
    if (
      !isRecord(entry)
      || typeof entry.uuid !== 'string'
      || !UUID_PATTERN.test(entry.uuid)
      || typeof entry.naam !== 'string'
      || entry.naam.trim() === ''
      || (entry.alias !== undefined && (typeof entry.alias !== 'string' || entry.alias.trim() === ''))
      || (entry.zermeloPortal !== undefined && (typeof entry.zermeloPortal !== 'string' || entry.zermeloPortal.trim() === ''))
      || typeof entry.plaats !== 'string'
    ) {
      throw new Error(`The bundled Somtoday school list contains an invalid entry at index ${index}.`)
    }
    return {
      uuid: entry.uuid.toLowerCase(),
      name: entry.naam.trim(),
      city: entry.plaats.trim(),
      ...(typeof entry.alias === 'string' ? { alias: entry.alias.trim() } : {}),
      ...(typeof entry.zermeloPortal === 'string' ? { zermeloPortal: entry.zermeloPortal.trim() } : {}),
    }
  })

  if (new Set(schools.map((school) => school.uuid)).size !== schools.length) {
    throw new Error('The bundled Somtoday school list contains duplicate UUIDs.')
  }

  return schools.sort((left, right) =>
    left.name.localeCompare(right.name, 'nl-NL') || left.city.localeCompare(right.city, 'nl-NL'),
  )
}

export async function loadSomtodaySchools(): Promise<SomtodaySchool[]> {
  const response = await fetch(organizationsUrl)
  if (!response.ok) {
    throw new Error(`Could not load Somtoday schools (HTTP ${response.status}).`)
  }
  return parseSomtodaySchools(await response.json() as unknown)
}

export function filterSomtodaySchools(
  schools: SomtodaySchool[],
  query: string,
  limit = 12,
): SomtodaySchool[] {
  const normalizedQuery = normalizeSchoolName(query)
  if (!normalizedQuery) return []
  const queryWords = normalizedQuery.split(' ')

  return schools
    .map((school) => {
      const name = normalizeSchoolName(school.name)
      const alias = normalizeSchoolName(school.alias ?? '')
      const city = normalizeSchoolName(school.city)
      const searchText = `${name} ${alias} ${city}`
      return {
        school,
        score: name.startsWith(normalizedQuery)
          ? 0
          : alias.startsWith(normalizedQuery)
            ? 1
            : searchText.startsWith(normalizedQuery) ? 2 : 3,
      }
    })
    .filter(({ school }) => {
      const searchText = normalizeSchoolName(`${school.name} ${school.alias ?? ''} ${school.city}`)
      return queryWords.every((word) => searchText.includes(word))
    })
    .sort((left, right) => left.score - right.score
      || left.school.name.localeCompare(right.school.name, 'nl-NL'))
    .slice(0, limit)
    .map(({ school }) => school)
}

export function normalizeSchoolName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('nl-NL')
    .replace(/&/g, ' en ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

export function findSomtodaySchoolProfile(
  school: SomtodaySchool,
  profiles: ScheduleProfile[],
): ScheduleProfile | undefined {
  return profiles
    .filter((profile) => {
      if (!profile.school) return false
      const profileSchool = normalizeSchoolName(profile.school)
      return [school.name, school.alias]
        .filter((name): name is string => Boolean(name))
        .some((name) => profileSchool === normalizeSchoolName(name))
    })
    .sort((left, right) => profilePriority(left) - profilePriority(right)
      || left.name.localeCompare(right.name, 'nl-NL'))[0]
}

function profilePriority(profile: ScheduleProfile): number {
  if (profile.provenance.verification === 'school-confirmed') return 0
  if (profile.provenance.verification === 'community-reviewed') return 1
  if (profile.provenance.origin === 'custom') return 2
  if (profile.provenance.origin === 'community') return 3
  return 4
}

export function readStoredSomtodaySchool(): { school: StoredSomtodaySchool | null; error: string | null } {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) return { school: null, error: null }

    const value: unknown = JSON.parse(stored)
    if (
      !isRecord(value)
      || value.schemaVersion !== 1
      || typeof value.uuid !== 'string'
      || !UUID_PATTERN.test(value.uuid)
      || typeof value.name !== 'string'
      || value.name.trim() === ''
      || (value.alias !== undefined && (typeof value.alias !== 'string' || value.alias.trim() === ''))
      || (value.zermeloPortal !== undefined && (typeof value.zermeloPortal !== 'string' || value.zermeloPortal.trim() === ''))
      || typeof value.city !== 'string'
    ) {
      throw new Error('Saved Somtoday school selection is invalid.')
    }
    return {
      school: {
        schemaVersion: 1,
        uuid: value.uuid.toLowerCase(),
        name: value.name.trim(),
        city: value.city.trim(),
        ...(typeof value.alias === 'string' ? { alias: value.alias.trim() } : {}),
        ...(typeof value.zermeloPortal === 'string' ? { zermeloPortal: value.zermeloPortal.trim() } : {}),
      },
      error: null,
    }
  } catch (error) {
    return {
      school: null,
      error: error instanceof Error ? error.message : 'Saved Somtoday school selection could not be read.',
    }
  }
}

export function saveStoredSomtodaySchool(school: SomtodaySchool): StoredSomtodaySchool {
  if (
    !UUID_PATTERN.test(school.uuid)
    || !school.name.trim()
    || (school.alias !== undefined && !school.alias.trim())
    || (school.zermeloPortal !== undefined && !school.zermeloPortal.trim())
  ) {
    throw new Error('Cannot save an invalid Somtoday school.')
  }
  const stored: StoredSomtodaySchool = {
    schemaVersion: 1,
    uuid: school.uuid.toLowerCase(),
    name: school.name.trim(),
    city: school.city.trim(),
    ...(school.alias ? { alias: school.alias.trim() } : {}),
    ...(school.zermeloPortal ? { zermeloPortal: school.zermeloPortal.trim() } : {}),
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(stored))
  return stored
}

export function clearStoredSomtodaySchool(): void {
  localStorage.removeItem(STORAGE_KEY)
}
