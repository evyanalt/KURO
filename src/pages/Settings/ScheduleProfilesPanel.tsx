import { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react'
import type {
  BreakType,
  ScheduleBreak,
  SchedulePeriod,
  ScheduleProfile,
  Weekday,
  WeekdaySchedule,
} from '../../models/scheduleProfile'
import { weekdays } from '../../models/scheduleProfile'
import { useCommunityScheduleProfiles } from '../../hooks/useCommunityScheduleProfiles'
import {
  genericScheduleProfile,
  getScheduleDayDuration,
  minutesAfterMidnight,
  parseScheduleProfile,
  serializeScheduleProfile,
} from '../../lib/scheduleProfiles'
import { usePreferences } from '../../providers/PreferencesProvider'
import { useScheduleProfiles } from '../../providers/ScheduleProfilesProvider'
import type { TranslationKey } from '../../lib/translations'

type Translate = (key: TranslationKey, values?: Record<string, string | number>) => string

function dayName(day: Weekday, t: Translate) {
  const keys: Record<Weekday, TranslationKey> = {
    monday: 'profiles.monday',
    tuesday: 'profiles.tuesday',
    wednesday: 'profiles.wednesday',
    thursday: 'profiles.thursday',
    friday: 'profiles.friday',
    saturday: 'profiles.saturday',
    sunday: 'profiles.sunday',
  }
  return t(keys[day])
}

function profilePeriods(profile: ScheduleProfile) {
  return Object.values(profile.weekdays).reduce(
    (max, schedule) => Math.max(max, schedule?.periods.length ?? 0),
    0,
  )
}

function profileBreaks(profile: ScheduleProfile) {
  return Object.values(profile.weekdays).reduce(
    (max, schedule) => Math.max(max, schedule?.breaks?.length ?? 0),
    0,
  )
}

function cloneDay(schedule: WeekdaySchedule): WeekdaySchedule {
  return {
    periods: schedule.periods.map((period) => ({ ...period })),
    breaks: (schedule.breaks ?? []).map((breakItem) => ({ ...breakItem })),
  }
}

function dayTemplate(profile: ScheduleProfile): WeekdaySchedule {
  const available = Object.values(profile.weekdays).find((schedule) => schedule !== undefined)
  return cloneDay(available ?? genericScheduleProfile.weekdays.monday!)
}

function uniqueCustomId() {
  return `custom-${Date.now().toString(36)}`
}

function verificationLabel(profile: ScheduleProfile, t: Translate) {
  switch (profile.provenance.verification) {
    case 'school-confirmed':
      return t('profiles.schoolConfirmed')
    case 'community-reviewed':
      return t('profiles.communityReviewed')
    default:
      return t('profiles.unverified')
  }
}

export function ScheduleProfilesPanel() {
  const { t } = usePreferences()
  const {
    customProfiles,
    deleteCustomProfile,
    resetProfile,
    saveCustomProfile,
    selectProfile,
    selectedProfileId,
    storageError,
  } = useScheduleProfiles()
  const communityQuery = useCommunityScheduleProfiles()
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<ScheduleProfile | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const profiles = [
    genericScheduleProfile,
    ...(communityQuery.data ?? []),
    ...customProfiles,
  ]
  const selectedProfile = profiles.find((profile) => profile.id === selectedProfileId)
    ?? genericScheduleProfile
  const filteredProfiles = profiles.filter((profile) => {
    const text = `${profile.name} ${profile.school ?? ''} ${profile.description ?? ''}`.toLocaleLowerCase()
    return text.includes(search.toLocaleLowerCase())
  })

  function chooseProfile(profile: ScheduleProfile) {
    setError(null)
    setNotice(selectProfile(profile.id) ? profile.name : null)
  }

  function removeProfile(profile: ScheduleProfile) {
    if (profile.provenance.origin !== 'custom') return
    if (!window.confirm(t('profiles.confirmDelete', { name: profile.name }))) return

    const wasSelected = profile.id === selectedProfileId
    if (!deleteCustomProfile(profile.id)) {
      setError(t('profiles.storageError'))
      return
    }

    if (editing?.id === profile.id) setEditing(null)
    setError(null)
    setNotice(t('profiles.deleted', {
      name: profile.name,
      fallback: wasSelected ? t('profiles.default') : selectedProfile.name,
    }))
  }

  function beginCreate() {
    setError(null)
    setNotice(null)
    setEditing({
      ...genericScheduleProfile,
      id: uniqueCustomId(),
      name: t('profiles.create'),
      school: undefined,
      description: '',
      author: undefined,
      provenance: { origin: 'custom', verification: 'unverified' },
      weekdays: Object.fromEntries(
        Object.entries(genericScheduleProfile.weekdays).map(([day, schedule]) => [day, schedule ? cloneDay(schedule) : schedule]),
      ),
    })
  }

  function beginEdit(source = selectedProfile) {
    setError(null)
    setNotice(null)
    setEditing({
      ...source,
      id: source.provenance.origin === 'custom' ? source.id : uniqueCustomId(),
      name: source.provenance.origin === 'custom'
        ? source.name
        : `${source.name} copy`,
      provenance: { origin: 'custom', verification: 'unverified' },
      author: undefined,
      weekdays: Object.fromEntries(
        Object.entries(source.weekdays).map(([day, schedule]) => [day, schedule ? cloneDay(schedule) : schedule]),
      ),
    })
  }

  function saveProfile(profile: ScheduleProfile) {
    try {
      const validated = parseScheduleProfile(JSON.stringify(profile))
      if (!saveCustomProfile(validated)) {
        setError(t('profiles.storageError'))
        return
      }
      setEditing(null)
      setError(null)
      setNotice(validated.name)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : t('profiles.storageError'))
    }
  }

  function exportProfile(profile: ScheduleProfile) {
    try {
      const file = new Blob([serializeScheduleProfile(profile)], { type: 'application/json' })
      const url = URL.createObjectURL(file)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `${profile.id}.json`
      anchor.click()
      URL.revokeObjectURL(url)
      setError(null)
    } catch (exportError) {
      const detail = exportError instanceof Error ? exportError.message : 'Unknown export error'
      setError(`${t('profiles.exportError')} ${detail}`)
    }
  }

  async function importProfile(file: File | undefined) {
    if (!file) return
    try {
      const profile = parseScheduleProfile(await file.text())
      saveProfile({
        ...profile,
        provenance: {
          origin: 'custom',
          verification: 'unverified',
          note: profile.provenance.note,
        },
        author: profile.author,
      })
    } catch (importError) {
      setError(t('profiles.importError', {
        error: importError instanceof Error ? importError.message : 'Invalid profile',
      }))
    }
  }

  return (
    <section className="profile-settings" aria-labelledby="profile-settings-title">
      <header className="profile-section-heading">
        <div>
          <span className="page-kicker">{t('settings.scheduleProfiles')}</span>
          <h2 id="profile-settings-title">{t('settings.scheduleProfiles')}</h2>
          <p>{t('settings.scheduleProfilesDetail')}</p>
        </div>
        <button className="profile-primary-action" type="button" onClick={beginCreate}>
          <Plus size={17} aria-hidden="true" />
          {t('profiles.create')}
        </button>
      </header>

      <label className="profile-search">
        <Search size={17} aria-hidden="true" />
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('profiles.search')} />
      </label>

      {communityQuery.isError && (
        <p className="profile-message profile-message-error" role="alert">
          {t('profiles.catalogueError')} {communityQuery.error.message}
        </p>
      )}
      {storageError && <p className="profile-message profile-message-error" role="alert">{storageError}</p>}
      {error && <p className="profile-message profile-message-error" role="alert">{error}</p>}
      {notice && <p className="profile-message" role="status">{t('profiles.selected')}: {notice}</p>}

      <div className="profile-layout">
        <div className="profile-list">
          {filteredProfiles.length === 0 && <p className="profile-no-results">{t('profiles.noResults')}</p>}
          {filteredProfiles.map((profile) => {
            const active = profile.id === selectedProfileId
            const firstDay = Object.values(profile.weekdays).find((schedule) => schedule !== undefined)
            return (
              <article className={`profile-option${active ? ' profile-option-active' : ''}`} key={profile.id}>
                <button className="profile-option-select" type="button" onClick={() => chooseProfile(profile)}>
                  <span className="profile-option-check">{active && <Check size={16} aria-hidden="true" />}</span>
                  <span className="profile-option-copy">
                    <strong>{profile.name}</strong>
                    <small>{profile.school ?? t('profiles.default')}</small>
                    <span>{t('profiles.periodCount', { count: profilePeriods(profile) })} · {t('profiles.breakCount', { count: profileBreaks(profile) })}</span>
                  </span>
                </button>
                <div className="profile-option-actions">
                  {active && <span className="profile-selected-label">{t('profiles.selected')}</span>}
                  <button type="button" title={t('profiles.export')} aria-label={`${t('profiles.export')}: ${profile.name}`} onClick={() => exportProfile(profile)}>
                    <Download size={15} aria-hidden="true" />
                  </button>
                  {profile.provenance.origin === 'custom' && (
                    <button type="button" title={t('profiles.edit')} aria-label={`${t('profiles.edit')}: ${profile.name}`} onClick={() => beginEdit(profile)}>
                      <Pencil size={15} aria-hidden="true" />
                    </button>
                  )}
                  {profile.provenance.origin === 'custom' && (
                    <button
                      className="profile-delete-action"
                      type="button"
                      title={t('profiles.delete')}
                      aria-label={`${t('profiles.delete')}: ${profile.name}`}
                      onClick={() => removeProfile(profile)}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  )}
                  {!active && (
                    <button className="profile-select-text" type="button" onClick={() => chooseProfile(profile)}>
                      {t('profiles.select')}
                    </button>
                  )}
                </div>
                {profile.provenance.note && (
                  <small className="profile-source-note">
                    {verificationLabel(profile, t)} · {profile.provenance.note}
                  </small>
                )}
                {firstDay && <span className="profile-day-count">{Object.keys(profile.weekdays).length} {t('profiles.weekdaysCount')}</span>}
              </article>
            )
          })}
        </div>

        <aside className="profile-summary">
          <div className="profile-summary-top">
            <div>
              <span className="profile-summary-kicker">{t('profiles.selected')}</span>
              <h3>{selectedProfile.name}</h3>
            </div>
            <button type="button" onClick={() => exportProfile(selectedProfile)} aria-label={t('profiles.export')}>
              <Download size={17} aria-hidden="true" />
            </button>
          </div>
          <p>{selectedProfile.description || t('profiles.genericNote')}</p>
          <dl>
            <div><dt>{t('profiles.defaultDuration')}</dt><dd>{selectedProfile.settings.defaultLessonDuration} min</dd></div>
            <div><dt>{t('profiles.periods')}</dt><dd>{profilePeriods(selectedProfile)}</dd></div>
            <div><dt>{t('profiles.breaks')}</dt><dd>{profileBreaks(selectedProfile)}</dd></div>
          </dl>
          <div className="profile-summary-actions">
            <button type="button" onClick={() => beginEdit()}><Pencil size={15} aria-hidden="true" />{t('profiles.edit')}</button>
            <button type="button" onClick={() => {
              setEditing(null)
              setNotice(resetProfile() ? t('profiles.default') : null)
            }}><RotateCcw size={15} aria-hidden="true" />{t('profiles.reset')}</button>
          </div>
          <label className="profile-import-button">
            <Upload size={15} aria-hidden="true" />
            {t('profiles.import')}
            <input
              type="file"
              accept=".json,application/json"
              onChange={(event) => {
                void importProfile(event.target.files?.[0])
                event.currentTarget.value = ''
              }}
            />
          </label>
        </aside>
      </div>

      {editing && (
        <ProfileEditor
          profile={editing}
          onChange={setEditing}
          onSave={saveProfile}
          onCancel={() => setEditing(null)}
          t={t}
        />
      )}
    </section>
  )
}

function ProfileEditor({
  profile,
  onChange,
  onSave,
  onCancel,
  t,
}: {
  profile: ScheduleProfile
  onChange: (profile: ScheduleProfile) => void
  onSave: (profile: ScheduleProfile) => void
  onCancel: () => void
  t: Translate
}) {
  const [day, setDay] = useState<Weekday>('monday')
  const daySchedule = profile.weekdays[day]
  const duration = daySchedule ? getScheduleDayDuration(daySchedule) : 0
  const timeline = daySchedule
    ? [
        ...daySchedule.periods.map((period) => ({ kind: 'period' as const, start: period.start, end: period.end, period })),
        ...(daySchedule.breaks ?? []).map((breakItem) => ({ kind: 'break' as const, start: breakItem.start, end: breakItem.end, breakItem })),
      ].sort((a, b) => minutesAfterMidnight(a.start) - minutesAfterMidnight(b.start))
    : []

  function updateProfile<K extends keyof ScheduleProfile>(key: K, value: ScheduleProfile[K]) {
    onChange({ ...profile, [key]: value })
  }

  function updateDay(schedule: WeekdaySchedule | undefined) {
    const weekdaysNext = { ...profile.weekdays }
    if (schedule) weekdaysNext[day] = schedule
    else delete weekdaysNext[day]
    onChange({ ...profile, weekdays: weekdaysNext })
  }

  function updatePeriod(index: number, patch: Partial<SchedulePeriod>) {
    if (!daySchedule) return
    const periods = daySchedule.periods.map((period, periodIndex) =>
      periodIndex === index ? { ...period, ...patch } : period,
    )
    updateDay({ ...daySchedule, periods })
  }

  function movePeriod(index: number, direction: -1 | 1) {
    if (!daySchedule) return
    const target = index + direction
    if (target < 0 || target >= daySchedule.periods.length) return
    const periods = [...daySchedule.periods]
    ;[periods[index], periods[target]] = [periods[target], periods[index]]
    updateDay({ ...daySchedule, periods: periods.map((period, position) => ({ ...period, number: position + 1 })) })
  }

  function addPeriod() {
    if (!daySchedule) return
    const previous = daySchedule.periods[daySchedule.periods.length - 1]
    const start = previous?.end ?? profile.settings.schoolStart ?? '08:30'
    const endMinutes = minutesAfterMidnight(start) + profile.settings.defaultLessonDuration
    if (endMinutes >= 24 * 60) return
    const end = `${String(Math.floor(endMinutes / 60)).padStart(2, '0')}:${String(endMinutes % 60).padStart(2, '0')}`
    updateDay({
      ...daySchedule,
      periods: [...daySchedule.periods, { number: daySchedule.periods.length + 1, start, end }],
    })
  }

  function addBreak() {
    if (!daySchedule) return
    const previous = daySchedule.periods[1] ?? daySchedule.periods[0]
    const start = previous?.end ?? '10:00'
    const startMinutes = minutesAfterMidnight(start)
    const endMinutes = Math.min(startMinutes + 15, 23 * 60 + 59)
    const end = `${String(Math.floor(endMinutes / 60)).padStart(2, '0')}:${String(endMinutes % 60).padStart(2, '0')}`
    updateDay({
      ...daySchedule,
      breaks: [...(daySchedule.breaks ?? []), { name: t('profiles.breakShort'), start, end, type: 'short' }],
    })
  }

  function updateBreak(index: number, patch: Partial<ScheduleBreak>) {
    if (!daySchedule) return
    const breaks = (daySchedule.breaks ?? []).map((breakItem, breakIndex) =>
      breakIndex === index ? { ...breakItem, ...patch } : breakItem,
    )
    updateDay({ ...daySchedule, breaks })
  }

  function moveBreak(index: number, direction: -1 | 1) {
    if (!daySchedule) return
    const breaks = [...(daySchedule.breaks ?? [])]
    const target = index + direction
    if (target < 0 || target >= breaks.length) return
    ;[breaks[index], breaks[target]] = [breaks[target], breaks[index]]
    updateDay({ ...daySchedule, breaks })
  }

  const field = (label: string, value: string | number, onValue: (value: string) => void, type = 'text') => (
    <label className="profile-field">
      <span>{label}</span>
      <input type={type} value={value} onChange={(event) => onValue(event.target.value)} />
    </label>
  )

  return (
    <section className="profile-editor" aria-labelledby="profile-editor-title">
      <header className="profile-editor-header">
        <div>
          <span className="page-kicker">{t('profiles.edit')}</span>
          <h3 id="profile-editor-title">{profile.name}</h3>
        </div>
        <div>
          <button type="button" onClick={onCancel}>{t('profiles.cancel')}</button>
          <button className="profile-primary-action" type="button" onClick={() => onSave(profile)}>{t('profiles.save')}</button>
        </div>
      </header>

      <div className="profile-editor-general">
        {field(t('profiles.name'), profile.name, (name) => updateProfile('name', name))}
        {field(t('profiles.school'), profile.school ?? '', (school) => updateProfile('school', school || undefined))}
        {field(t('profiles.defaultDuration'), profile.settings.defaultLessonDuration, (durationValue) => {
          const defaultLessonDuration = Number(durationValue)
          updateProfile('settings', { ...profile.settings, defaultLessonDuration })
        }, 'number')}
        {field(t('profiles.schoolStart'), profile.settings.schoolStart ?? '', (schoolStart) => {
          updateProfile('settings', { ...profile.settings, schoolStart: schoolStart || undefined })
        }, 'time')}
        {field(t('profiles.schoolEnd'), profile.settings.schoolEnd ?? '', (schoolEnd) => {
          updateProfile('settings', { ...profile.settings, schoolEnd: schoolEnd || undefined })
        }, 'time')}
        {field(t('profiles.description'), profile.description ?? '', (description) => updateProfile('description', description || undefined))}
      </div>

      <div className="profile-weekday-tabs" role="tablist" aria-label={t('profiles.weekday')}>
        {weekdays.map((weekday) => (
          <button type="button" role="tab" aria-selected={day === weekday} className={day === weekday ? 'profile-weekday-active' : ''} key={weekday} onClick={() => setDay(weekday)}>
            {dayName(weekday, t)}
          </button>
        ))}
      </div>

      {daySchedule ? (
        <div className="profile-editor-grid">
          <div className="profile-editor-lists">
            <div className="profile-editor-subheading">
              <h4>{t('profiles.periods')}</h4>
              <button type="button" onClick={addPeriod}><Plus size={15} aria-hidden="true" />{t('profiles.addPeriod')}</button>
            </div>
            {daySchedule.periods.map((period, index) => (
              <div className="profile-edit-row period-edit-row" key={`period-${index}`}>
                <strong>{period.number}</strong>
                <label><span>{t('profiles.start')}</span><input type="time" value={period.start} onChange={(event) => updatePeriod(index, { start: event.target.value })} /></label>
                <label><span>{t('profiles.end')}</span><input type="time" value={period.end} onChange={(event) => updatePeriod(index, { end: event.target.value })} /></label>
                <label><span>{t('profiles.periodName')}</span><input value={period.name ?? ''} onChange={(event) => updatePeriod(index, { name: event.target.value || undefined })} /></label>
                <label><span>{t('profiles.periodDescription')}</span><input value={period.description ?? ''} onChange={(event) => updatePeriod(index, { description: event.target.value || undefined })} /></label>
                <label className="profile-optional-toggle">
                  <input type="checkbox" checked={period.optional ?? false} onChange={(event) => updatePeriod(index, { optional: event.target.checked || undefined })} />
                  <span>{t('profiles.optional')}</span>
                </label>
                <div className="profile-row-actions">
                  <button type="button" disabled={index === 0} title={t('profiles.moveUp')} aria-label={t('profiles.moveUp')} onClick={() => movePeriod(index, -1)}><ArrowUp size={15} aria-hidden="true" /></button>
                  <button type="button" disabled={index === daySchedule.periods.length - 1} title={t('profiles.moveDown')} aria-label={t('profiles.moveDown')} onClick={() => movePeriod(index, 1)}><ArrowDown size={15} aria-hidden="true" /></button>
                  <button type="button" disabled={daySchedule.periods.length === 1} title={t('profiles.remove')} aria-label={t('profiles.remove')} onClick={() => updateDay({
                    ...daySchedule,
                    periods: daySchedule.periods.filter((_, periodIndex) => periodIndex !== index)
                      .map((item, position) => ({ ...item, number: position + 1 })),
                  })}><Trash2 size={15} aria-hidden="true" /></button>
                </div>
              </div>
            ))}

            <div className="profile-editor-subheading profile-break-heading">
              <h4>{t('profiles.breaks')}</h4>
              <button type="button" onClick={addBreak}><Plus size={15} aria-hidden="true" />{t('profiles.addBreak')}</button>
            </div>
            {(daySchedule.breaks ?? []).map((breakItem, index) => (
              <div className="profile-edit-row break-edit-row" key={`break-${index}`}>
                <label><span>{t('profiles.breakName')}</span><input value={breakItem.name} onChange={(event) => updateBreak(index, { name: event.target.value })} /></label>
                <label><span>{t('profiles.start')}</span><input type="time" value={breakItem.start} onChange={(event) => updateBreak(index, { start: event.target.value })} /></label>
                <label><span>{t('profiles.end')}</span><input type="time" value={breakItem.end} onChange={(event) => updateBreak(index, { end: event.target.value })} /></label>
                <label><span>{t('profiles.breakDescription')}</span><input value={breakItem.description ?? ''} onChange={(event) => updateBreak(index, { description: event.target.value || undefined })} /></label>
                <label><span>{t('profiles.breakType')}</span>
                  <select value={breakItem.type ?? 'other'} onChange={(event) => updateBreak(index, { type: event.target.value as BreakType })}>
                    <option value="short">{t('profiles.breakShort')}</option>
                    <option value="lunch">{t('profiles.breakLunch')}</option>
                    <option value="other">{t('profiles.breakOther')}</option>
                  </select>
                </label>
                <div className="profile-row-actions">
                  <button type="button" disabled={index === 0} title={t('profiles.moveUp')} aria-label={t('profiles.moveUp')} onClick={() => moveBreak(index, -1)}><ArrowUp size={15} aria-hidden="true" /></button>
                  <button type="button" disabled={index === (daySchedule.breaks?.length ?? 0) - 1} title={t('profiles.moveDown')} aria-label={t('profiles.moveDown')} onClick={() => moveBreak(index, 1)}><ArrowDown size={15} aria-hidden="true" /></button>
                  <button type="button" title={t('profiles.remove')} aria-label={t('profiles.remove')} onClick={() => updateDay({
                    ...daySchedule,
                    breaks: (daySchedule.breaks ?? []).filter((_, breakIndex) => breakIndex !== index),
                  })}><Trash2 size={15} aria-hidden="true" /></button>
                </div>
              </div>
            ))}
          </div>

          <aside className="profile-live-preview">
            <h4>{t('profiles.preview')}</h4>
            {duration > 0 && <p>{t('profiles.dayDuration', { duration })}</p>}
            <div className="profile-preview-timeline">
              {timeline.map((item, index) => (
                <div className={`profile-preview-item profile-preview-${item.kind}`} key={`${item.kind}-${index}`}>
                  <span>{item.start}</span>
                  <i />
                  <div>
                    <strong>{item.kind === 'period'
                      ? item.period.name || t('lesson.period', { period: item.period.number })
                      : item.breakItem.name}</strong>
                    <small>{item.start}–{item.end}</small>
                  </div>
                </div>
              ))}
            </div>
          </aside>
        </div>
      ) : (
        <div className="profile-empty-day">
          <p>{t('profiles.noSchedule')}</p>
          <button type="button" onClick={() => updateDay(dayTemplate(profile))}>{t('profiles.addDay')}</button>
        </div>
      )}
    </section>
  )
}
