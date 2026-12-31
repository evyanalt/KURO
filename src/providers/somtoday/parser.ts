import type { HomeworkAssignment } from '../../models/homework'
import type { GradeRecord } from '../../models/schoolwork'
import type { Lesson, ScheduleDay, ScheduleWarning } from '../../models/schedule'

type JsonObject = Record<string, unknown>

function object(value: unknown): JsonObject | undefined {
  return typeof value === 'object' && value !== null
    ? value as JsonObject
    : undefined
}

function array(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function text(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const cleaned = value
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(?:p|div|li|ul|ol|h[1-6]|blockquote)\b[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (entity, code: string) => {
      if (code[0] === '#') {
        const hex = code[1]?.toLowerCase() === 'x'
        const point = Number.parseInt(code.slice(hex ? 2 : 1), hex ? 16 : 10)
        return Number.isFinite(point) && point <= 0x10ffff
          ? String.fromCodePoint(point)
          : entity
      }
      return ({
        amp: '&',
        lt: '<',
        gt: '>',
        quot: '"',
        apos: "'",
        nbsp: ' ',
      }[code.toLowerCase()] ?? entity)
    })
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
  return cleaned || undefined
}

function html(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  return value.trim() || undefined
}

function number(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function gradeNumber(value: unknown): number | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined
  const parsed = typeof value === 'number' ? value : Number(value.replace(',', '.'))
  return Number.isFinite(parsed) ? parsed : undefined
}

function nestedObject(record: JsonObject | undefined, ...keys: string[]): JsonObject | undefined {
  let current = record
  for (const key of keys) {
    current = object(current?.[key])
    if (!current) return undefined
  }
  return current
}

function parseDateTime(value: unknown): { date: string; time: string; iso: string } | undefined {
  const raw = text(value)
  if (!raw) return undefined
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return { date: raw, time: '00:00', iso: `${raw}T00:00:00` }
  }
  const date = new Date(raw)
  if (!Number.isFinite(date.getTime())) return undefined
  const isoMatch = raw.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/)
  if (isoMatch) return {
    date: isoMatch[1],
    time: isoMatch[2],
    iso: raw,
  }
  const iso = date.toISOString()
  return {
    date: iso.slice(0, 10),
    time: `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`,
    iso,
  }
}

function itemId(item: JsonObject): string | undefined {
  const links = item.links
  if (Array.isArray(links)) {
    const id = links.find((link) => text(object(link)?.id as unknown))?.id
      ?? links.find((link) => object(link)?.id !== undefined)?.id
    if (typeof id === 'number' || typeof id === 'string') return String(id)
  }
  if (object(links)?.items) {
    for (const link of array(object(links)?.items)) {
      const id = object(link)?.id
      if (typeof id === 'number' || typeof id === 'string') return String(id)
    }
  }
  return text(item.UUID) ?? text(item.uuid)
}

export function parseSomtodayLesson(
  value: unknown,
  accountId: string,
  timezone: string,
): Lesson | undefined {
  const item = object(value)
  if (!item) return undefined
  const start = parseDateTime(item.beginDatumTijd)
  const end = parseDateTime(item.eindDatumTijd)
  if (!start || !end) return undefined

  const additional = object(item.additionalObjects)
  const subjectObject = object(additional?.vak) ?? object(item.vak)
  const subject = text(subjectObject?.naam) ?? text(item.afkorting) ?? 'Les'
  const teacherValue = additional?.docentAfkortingen ?? item.docentAfkortingen
  const teachers = typeof teacherValue === 'string'
    ? [teacherValue]
    : array(teacherValue).map(text).filter((value): value is string => Boolean(value))
  const teacher = teachers.join(', ') || 'Onbekende docent'
  const room = text(item.locatie) ?? ''
  const period = number(item.beginLesuur)
  const statusValue = text(item.afspraakStatus)?.toUpperCase()
  const status = statusValue?.includes('GEANNULEERD')
    || statusValue?.includes('CANCEL')
    || statusValue?.includes('UITGEVAL')
    ? 'cancelled'
    : statusValue?.includes('GEWIJZIG')
      ? 'changed'
      : 'scheduled'
  const providerId = itemId(item)
  const fallbackId = `${start.iso}-${end.iso}-${subject}`

  return {
    id: providerId ? `somtoday:${accountId}:${providerId}` : `somtoday:${accountId}:${fallbackId}`,
    period: period ?? 0,
    subject,
    teacher,
    room,
    startTime: start.time,
    endTime: end.time,
    status,
    note: text(item.omschrijving) ?? text(item.titel),
    teachers,
    rooms: room ? [room] : [],
    groups: [],
    source: 'somtoday',
    providerId,
    providerReference: {
      providerId: 'somtoday',
      accountId,
      providerAppointmentId: providerId,
    },
    startAt: start.iso,
    endAt: end.iso,
    timezone,
  }
}

export function parseSomtodayTimetable(
  items: unknown[],
  startDate: string,
  endDate: string,
  accountId: string,
  timezone: string,
): ScheduleDay[] {
  const lessonsByDate = new Map<string, Lesson[]>()
  for (const value of items) {
    const lesson = parseSomtodayLesson(value, accountId, timezone)
    if (!lesson) continue
    const date = lesson.startAt?.slice(0, 10)
    if (!date) continue
    lessonsByDate.set(date, [...(lessonsByDate.get(date) ?? []), lesson])
  }

  const days: ScheduleDay[] = []
  const start = new Date(`${startDate}T12:00:00`)
  const end = new Date(`${endDate}T12:00:00`)
  while (start <= end) {
    const date = [
      start.getFullYear(),
      String(start.getMonth() + 1).padStart(2, '0'),
      String(start.getDate()).padStart(2, '0'),
    ].join('-')
    days.push({
      date,
      lessons: (lessonsByDate.get(date) ?? [])
        .sort((left, right) => left.startTime.localeCompare(right.startTime)),
      providerId: 'somtoday',
    })
    start.setDate(start.getDate() + 1)
  }
  return days
}

function firstDate(item: JsonObject): string | undefined {
  const assignment = object(item.swiToekenning)
  const studyItem = object(assignment?.studiewijzerItem)
  const candidates = [
    item.inleverDatumTijd,
    item.datumTijd,
    item.datum,
    item.beginDatumTijd,
    item.eindDatumTijd,
    assignment?.inleverDatumTijd,
    assignment?.datumTijd,
    assignment?.datum,
    assignment?.beginDatumTijd,
    assignment?.eindDatumTijd,
    studyItem?.inleverDatumTijd,
    studyItem?.datumTijd,
    studyItem?.datum,
  ]
  for (const candidate of candidates) {
    const parsed = parseDateTime(candidate)
    if (parsed) return parsed.date
  }
  return undefined
}

export function parseSomtodayHomework(
  items: unknown[],
  accountId: string,
  startDate: string,
  endDate: string,
): HomeworkAssignment[] {
  const assignments = new Map<string, HomeworkAssignment>()
  for (const value of items) {
    const item = object(value)
    if (!item) continue
    const assignment = object(item.swiToekenning)
    const studyItem = object(assignment?.studiewijzerItem) ?? object(item.studiewijzerItem)
    const dueDate = firstDate(item)
    if (!dueDate || dueDate < startDate || dueDate > endDate) continue
    const subjectObject = nestedObject(item, 'additionalObjects', 'lesgroep', 'vak')
      ?? nestedObject(assignment, 'additionalObjects', 'lesgroep', 'vak')
      ?? nestedObject(item, 'lesgroep', 'vak')
    const subject = text(subjectObject?.naam) ?? text(subjectObject?.afkorting)
    const title = text(studyItem?.onderwerp)
      ?? text(item.onderwerp)
      ?? text(subject)
      ?? 'Huiswerk'
    const description = html(studyItem?.omschrijving)
      ?? html(item.omschrijving)
      ?? html(assignment?.omschrijving)
      ?? ''
    const providerId = itemId(item) ?? itemId(assignment ?? {}) ?? `${dueDate}:${title}`
    const completionItems = array(nestedObject(item, 'additionalObjects', 'swigemaaktVinkjes')?.items)
    const completionValues = completionItems
      .map((entry) => object(entry)?.gemaakt)
      .filter((value): value is boolean => typeof value === 'boolean')
    const made = typeof item.gemaakt === 'boolean'
      ? item.gemaakt
      : completionValues.length > 0
        ? completionValues.some(Boolean)
        : null
    const dueTime = parseDateTime(
      item.inleverDatumTijd
      ?? item.datumTijd
      ?? assignment?.inleverDatumTijd
      ?? assignment?.datumTijd,
    )?.time
    const id = `somtoday:${accountId}:${providerId}`
    assignments.set(id, {
      id,
      providerId: 'somtoday',
      accountId,
      providerAssignmentId: providerId,
      title,
      description,
      subject,
      dueDate,
      dueAt: dueTime && dueTime !== '00:00'
        ? `${dueDate}T${dueTime}:00`
        : undefined,
      completed: made,
      completionSource: 'provider',
      updatedAt: new Date().toISOString(),
    })
  }
  return [...assignments.values()].sort((left, right) =>
    (left.dueAt ?? left.dueDate ?? '').localeCompare(right.dueAt ?? right.dueDate ?? ''),
  )
}

export function parseSomtodayGrades(
  items: unknown[],
  accountId: string,
): GradeRecord[] {
  const grades = new Map<string, GradeRecord>()
  for (const value of items) {
    const item = object(value)
    if (!item || item.teltNietmee === true || item.toetsNietGemaakt === true) continue
    const type = text(item.type) ?? ''
    if (/gemiddelde|berekendrapportcijfer/i.test(type)) continue
    const score = gradeNumber(item.geldendResultaat ?? item.resultaat)
    if (score === undefined || score < 0 || score > 10) continue
    const subjectObject = object(item.vak)
      ?? nestedObject(item, 'additionalObjects', 'vak')
    const subject = text(subjectObject?.naam) ?? text(subjectObject?.afkorting)
    if (!subject) continue
    const enteredAt = parseDateTime(item.datumInvoer)
    if (!enteredAt) continue
    const providerId = itemId(item)
    if (!providerId) continue
    const title = text(item.toetssoortnaam)
      ?? text(nestedObject(item, 'additionalObjects', 'resultaatkolom')?.naam)
      ?? text(item.omschrijving)
      ?? (type || 'Resultaat')
    const providerWeight = gradeNumber(item.gewicht) ?? gradeNumber(item.weging)
    const weight = providerWeight !== undefined && providerWeight > 0 && providerWeight <= 100
      ? providerWeight
      : 1
    const grade: GradeRecord = {
      id: `somtoday:${accountId}:${providerId}`,
      subject,
      title,
      score,
      maxScore: 10,
      weight,
      date: enteredAt.date,
      source: 'somtoday',
      providerId,
    }
    grades.set(grade.id, grade)
  }
  return [...grades.values()].sort((first, second) =>
    second.date.localeCompare(first.date) || first.subject.localeCompare(second.subject),
  )
}

export function partialWarning(
  endpoint: string,
  status: number,
): ScheduleWarning {
  return {
    code: 'PARTIAL_DATA',
    section: 'homework',
    message: `${endpoint} could not be loaded (HTTP ${status}).`,
  }
}
