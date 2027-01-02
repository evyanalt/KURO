import { useMemo, useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { BookOpenCheck, Check, Circle, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { AnimatedList, type AnimatedListItem } from '../../components/schoolwork/AnimatedList'
import { HomeworkDescription } from '../../components/schoolwork/HomeworkDescription'
import { HomeworkDetailsDialog, type HomeworkDetails } from '../../components/schoolwork/HomeworkDetailsDialog'
import { getSubjectIcon } from '../../lib/subjectIcons'
import type { HomeworkAssignment as ProviderHomeworkAssignment } from '../../models/homework'
import type { HomeworkAssignment as LocalHomeworkAssignment } from '../../models/schoolwork'
import { usePreferences } from '../../providers/PreferencesProvider'
import { useSchoolwork } from '../../providers/SchoolworkProvider'
import {
  isAndroidNative,
  somtodayBridge,
} from '../../providers/capacitor/SomtodayBridge'
import { getSomtodayHomeworkPage, getSomtodayWebStatus } from '../../providers/somtoday/webProvider'
import { getNativeHomeworkResource } from '../../providers/capacitor/nativeSomtodayProvider'
import { getActiveProviderId } from '../../providers/activeProvider'
import { createScheduleRepository } from '../../hooks/useSchedule'

type HomeworkFilter = 'open' | 'completed'

function todayKey() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function dateOffsetKey(offset: number) {
  const date = new Date()
  date.setDate(date.getDate() + offset)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

type HomeworkListEntry = AnimatedListItem & {
  assignment: LocalHomeworkAssignment | ProviderHomeworkAssignment
  subject: string
  dueDate?: string
  completed?: boolean | null
}

export function HomeworkPage() {
  const { locale, t } = usePreferences()
  const queryClient = useQueryClient()
  const { homework, addHomework, toggleHomework, deleteHomework, storageError } = useSchoolwork()
  const [filter, setFilter] = useState<HomeworkFilter>('open')
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState('')
  const [dueDate, setDueDate] = useState(todayKey)
  const [description, setDescription] = useState('')
  const [formError, setFormError] = useState('')
  const [homeworkRefreshError, setHomeworkRefreshError] = useState('')
  const [loadingMoreHomework, setLoadingMoreHomework] = useState(false)
  const [loadMoreHomeworkError, setLoadMoreHomeworkError] = useState('')
  const [selectedAssignment, setSelectedAssignment] = useState<HomeworkDetails | null>(null)
  const nowKey = todayKey()
  const tomorrowKey = dateOffsetKey(1)
  const nativeAndroid = isAndroidNative()
  const activeProviderId = getActiveProviderId()
  const connectionQuery = useQuery({
    queryKey: ['somtoday-connection'],
    queryFn: async () => nativeAndroid
      ? somtodayBridge.getStatus()
      : getSomtodayWebStatus(),
    retry: false,
  })
  const rangeEnd = new Date()
  rangeEnd.setDate(rangeEnd.getDate() + 21)
  const rangeEndKey = [
    rangeEnd.getFullYear(),
    String(rangeEnd.getMonth() + 1).padStart(2, '0'),
    String(rangeEnd.getDate()).padStart(2, '0'),
  ].join('-')
  const providerHomeworkQuery = useQuery({
    queryKey: ['somtoday-homework', nowKey, rangeEndKey],
    queryFn: async () => {
      if (nativeAndroid) {
        const resource = await getNativeHomeworkResource(nowKey, rangeEndKey)
        if (!resource.snapshot) throw new Error(resource.error || t('homework.providerLoadError'))
        return {
          snapshot: resource.snapshot,
          freshness: resource.freshness === 'cached' ? 'stale' as const : 'fresh' as const,
          lastSuccessfulUpdate: resource.lastSuccessfulUpdate,
          error: resource.error,
        }
      }
      const result = await createScheduleRepository('somtoday').getHomework(nowKey, rangeEndKey)
      if (!result.data) throw new Error(result.error?.message ?? t('homework.providerLoadError'))
      return {
        snapshot: result.data,
        freshness: result.freshness,
        lastSuccessfulUpdate: result.lastSuccessfulUpdate,
        error: result.error?.message,
      }
    },
    enabled: Boolean(connectionQuery.data?.connected),
  })
  const openCount = homework.filter((assignment) => !assignment.completed).length
  const overdueCount = homework.filter((assignment) => !assignment.completed && assignment.dueDate < nowKey).length
  const filteredHomework = useMemo(() => homework
    .filter((assignment) => filter === 'open' ? !assignment.completed : assignment.completed)
    .sort((first, second) => first.dueDate.localeCompare(second.dueDate)), [filter, homework])
  const localTomorrow = filteredHomework.filter((assignment) =>
    !assignment.completed && assignment.dueDate === tomorrowKey)
  const localRemaining = filteredHomework.filter((assignment) =>
    !localTomorrow.includes(assignment))
  const providerAssignments = providerHomeworkQuery.data?.snapshot.assignments ?? []
  const providerTomorrow = providerAssignments.filter((assignment) =>
    assignment.completed !== true && (assignment.dueDate ?? assignment.dueAt?.slice(0, 10)) === tomorrowKey)
  const providerRemaining = providerAssignments.filter((assignment) =>
    !providerTomorrow.includes(assignment))

  function localListEntry(assignment: LocalHomeworkAssignment): HomeworkListEntry {
    return {
      ...assignment,
      subject: assignment.subject,
      dueDate: assignment.dueDate,
      assignment,
    }
  }

  function providerListEntry(assignment: ProviderHomeworkAssignment): HomeworkListEntry {
    return {
      id: assignment.id,
      title: assignment.title,
      description: assignment.description,
      subject: assignment.subject ?? '',
      dueDate: assignment.dueDate ?? assignment.dueAt?.slice(0, 10),
      completed: assignment.completed,
      assignment,
    }
  }

  function openHomeworkDetails(entry: HomeworkListEntry, isLocal: boolean) {
    setSelectedAssignment({
      title: entry.title,
      subject: entry.subject,
      dueDate: entry.dueDate,
      description: entry.description,
      descriptionIsHtml: !isLocal,
      completed: entry.completed,
    })
  }

  function renderHomeworkEntry(entry: HomeworkListEntry, isLocal: boolean) {
    const assignment = entry.assignment
    const date = entry.dueDate
      ? formatDate(entry.dueDate)
      : t('homework.noDeadline')
    const overdue = isLocal && !entry.completed && Boolean(entry.dueDate && entry.dueDate < nowKey)
    const detail = [
      entry.subject,
      entry.dueDate ? t(overdue ? 'homework.overdue' : 'homework.due', { date }) : date,
    ].filter(Boolean).join(' · ')

    return (
      <div className={`homework-animated-content${entry.completed ? ' homework-item-completed' : ''}${!isLocal && entry.completed == null ? ' homework-unknown-completion' : ''}`}>
        {isLocal ? (
          <button
            className="homework-check"
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              toggleHomework(assignment.id)
            }}
            aria-label={t(entry.completed ? 'homework.markOpen' : 'homework.markDone', { title: entry.title })}
          >
            {entry.completed ? <Check size={17} aria-hidden="true" /> : <Circle size={17} aria-hidden="true" />}
          </button>
        ) : entry.completed !== null && entry.completed !== undefined ? (
          <span className="homework-check" aria-hidden="true">
            {entry.completed === true ? <Check size={17} /> : entry.completed === false ? <Circle size={17} /> : null}
          </span>
        ) : null}
        <span className="homework-subject-icon">{getSubjectIcon(entry.subject)}</span>
        <div className="homework-item-copy">
          <button
            className="homework-item-title"
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              openHomeworkDetails(entry, isLocal)
            }}
            aria-label={t('homework.openDetails', { title: entry.title })}
          >
            {entry.title}
          </button>
          <span className={overdue ? 'homework-date-overdue' : undefined}>{detail}</span>
          {entry.description && (isLocal
            ? <p>{entry.description}</p>
            : <HomeworkDescription html={entry.description} />)}
        </div>
        {isLocal && (
          <button
            className="schoolwork-delete"
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              deleteHomework(assignment.id)
            }}
            aria-label={t('homework.delete', { title: entry.title })}
          >
            <Trash2 size={16} aria-hidden="true" />
          </button>
        )}
      </div>
    )
  }

  function submitHomework(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError('')
    try {
      addHomework({ title, subject, dueDate, description })
      setTitle('')
      setSubject('')
      setDueDate(todayKey())
      setDescription('')
    } catch (error) {
      setFormError(error instanceof Error ? error.message : t('schoolwork.saveError'))
    }
  }

  function formatDate(value: string) {
    return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(`${value}T12:00:00`))
  }

  async function refreshSomtodayHomework() {
    setHomeworkRefreshError('')
    try {
      if (nativeAndroid) {
        const result = await somtodayBridge.refresh({ startDate: nowKey, endDate: rangeEndKey })
        setHomeworkRefreshError(result.homework.error ?? '')
      } else {
        const result = await createScheduleRepository('somtoday')
          .refreshHomework(nowKey, rangeEndKey)
        setHomeworkRefreshError(result.error?.message ?? '')
      }
      const refreshed = await providerHomeworkQuery.refetch()
      if (refreshed.isError && refreshed.error instanceof Error) {
        setHomeworkRefreshError(refreshed.error.message)
      }
    } catch (error) {
      setHomeworkRefreshError(error instanceof Error ? error.message : t('homework.providerLoadError'))
    }
  }

  async function loadMoreSomtodayHomework() {
    const snapshot = providerHomeworkQuery.data?.snapshot
    const cursor = snapshot?.nextPage
    if (!snapshot || !cursor || loadingMoreHomework) return
    setLoadingMoreHomework(true)
    setLoadMoreHomeworkError('')
    try {
      let assignments: ProviderHomeworkAssignment[]
      let nextPage: typeof snapshot.nextPage
      if (nativeAndroid) {
        const resource = await somtodayBridge.loadMoreHomework({
          startDate: nowKey,
          endDate: rangeEndKey,
          ...cursor,
        })
        if (!resource.snapshot) {
          setLoadMoreHomeworkError(resource.error || t('homework.providerLoadError'))
          return
        }
        if (resource.error) setLoadMoreHomeworkError(resource.error)
        assignments = resource.snapshot.assignments
        nextPage = resource.snapshot.nextPage
      } else {
        const result = await getSomtodayHomeworkPage(nowKey, rangeEndKey, cursor)
        if (!result.ok) {
          setLoadMoreHomeworkError(result.error.message)
          return
        }
        assignments = result.data.assignments
        nextPage = result.data.nextPage
      }
      queryClient.setQueryData<typeof providerHomeworkQuery.data>(
        ['somtoday-homework', nowKey, rangeEndKey],
        (current) => current && ({
          ...current,
          snapshot: {
            ...current.snapshot,
            assignments: [...new Map([
              ...current.snapshot.assignments,
              ...assignments,
            ].map((assignment) => [assignment.id, assignment])).values()],
            nextPage,
          },
        }),
      )
    } catch (error) {
      setLoadMoreHomeworkError(error instanceof Error ? error.message : t('homework.providerLoadError'))
    } finally {
      setLoadingMoreHomework(false)
    }
  }

  return (
    <section className="schoolwork-page" aria-labelledby="homework-title">
      <header className="page-header">
        <div>
          <span className="page-kicker">{t('homework.eyebrow')}</span>
          <h1 id="homework-title">{t('homework.title')}</h1>
        </div>
        <span className="header-icon"><BookOpenCheck size={21} aria-hidden="true" /></span>
      </header>
      <p className="page-subtitle">{t('homework.subtitle')}</p>

      <div className="schoolwork-summary">
        <article className="schoolwork-summary-card">
          <span>{t('homework.openCount')}</span>
          <strong>{openCount}</strong>
        </article>
        <article className={`schoolwork-summary-card${overdueCount > 0 ? ' schoolwork-summary-overdue' : ''}`}>
          <span>{t('homework.overdueCount')}</span>
          <strong>{overdueCount}</strong>
        </article>
      </div>

      {storageError && <p className="theme-library-error" role="alert">{t('schoolwork.storageError', { error: storageError })}</p>}

      {activeProviderId === 'zermelo' && (
        <p className="login-status-note" role="note">{t('login.zermeloHomeworkUnsupported')}</p>
      )}

      {connectionQuery.data?.connected && (
        <section className="schoolwork-panel somtoday-homework-panel">
          <div className="schoolwork-panel-heading">
            <div>
              <h2>{t('homework.somtodayTitle')}</h2>
              <p>{t('homework.somtodayHint')}</p>
            </div>
            <div className="somtoday-homework-actions">
              {providerHomeworkQuery.data?.freshness === 'stale' && (
                <span className="provider-status-badge">{t('schedule.staleDetail')}</span>
              )}
              <button
                type="button"
                onClick={() => void refreshSomtodayHomework()}
                disabled={providerHomeworkQuery.isFetching}
                aria-label={t(providerHomeworkQuery.isFetching ? 'schedule.refreshing' : 'schedule.refresh')}
              >
                <RefreshCw size={15} aria-hidden="true" />
                <span>{t(providerHomeworkQuery.isFetching ? 'schedule.refreshing' : 'schedule.refresh')}</span>
              </button>
            </div>
          </div>
          {providerHomeworkQuery.isLoading ? (
            <p role="status">{t('schedule.weekLoading')}</p>
          ) : providerHomeworkQuery.isError || !providerHomeworkQuery.data?.snapshot ? (
            <p className="schoolwork-form-error" role="alert">
              {providerHomeworkQuery.data?.error || homeworkRefreshError || t('homework.providerLoadError')}
            </p>
          ) : providerHomeworkQuery.data.snapshot.assignments.length === 0
            && !providerHomeworkQuery.data.snapshot.nextPage ? (
            <div className="schoolwork-empty">
              <BookOpenCheck size={22} aria-hidden="true" />
              <p>{t('homework.empty.open')}</p>
            </div>
          ) : (
            <>
              {providerHomeworkQuery.data.snapshot.assignments.length === 0 && (
                <p className="profile-message">{t('homework.empty.open')}</p>
              )}
              {providerTomorrow.length > 0 && (
                <section className="homework-next-day" aria-labelledby="somtoday-next-day-title">
                  <h3 id="somtoday-next-day-title">{t('homework.nextDay')}</h3>
                  <div className="homework-next-day-list">
                    {providerTomorrow.map((assignment) => {
                      const entry = providerListEntry(assignment)
                      return (
                        <article className="homework-next-day-item" key={assignment.id}>
                          {renderHomeworkEntry(entry, false)}
                        </article>
                      )
                    })}
                  </div>
                </section>
              )}
              {providerRemaining.length > 0 && (
                <AnimatedList
                  items={providerRemaining.map(providerListEntry)}
                  renderItem={(entry) => renderHomeworkEntry(entry, false)}
                  onItemSelect={(entry) => openHomeworkDetails(entry, false)}
                  itemClassName="homework-animated-provider"
                />
              )}
              {loadMoreHomeworkError && (
                <p className="schoolwork-form-error" role="alert">{loadMoreHomeworkError}</p>
              )}
              {providerHomeworkQuery.data.snapshot.nextPage && (
                <div className="homework-load-more">
                  <button type="button" onClick={() => void loadMoreSomtodayHomework()} disabled={loadingMoreHomework}>
                    {loadingMoreHomework ? t('schedule.weekLoading') : t('homework.loadMore')}
                  </button>
                </div>
              )}
            </>
          )}
          {(homeworkRefreshError || providerHomeworkQuery.data?.error) && providerHomeworkQuery.data?.snapshot && (
            <p className="schedule-refresh-status schedule-refresh-status-stale" role="status">
              {homeworkRefreshError || providerHomeworkQuery.data.error}
            </p>
          )}
        </section>
      )}

      <div className="schoolwork-layout">
        <section className="schoolwork-panel">
          <div className="schoolwork-panel-heading">
            <div>
              <h2>{t('homework.listTitle')}</h2>
              <p>{t('homework.localNotice')}</p>
            </div>
            <div className="theme-mode-tabs" role="group" aria-label={t('homework.filter')}>
              {(['open', 'completed'] as const).map((value) => (
                <button key={value} type="button" className={filter === value ? 'theme-mode-active' : ''} aria-pressed={filter === value} onClick={() => setFilter(value)}>
                  {t(`homework.filter.${value}`)}
                </button>
              ))}
            </div>
          </div>
          {filteredHomework.length === 0 ? (
            <div className="schoolwork-empty">
              <BookOpenCheck size={22} aria-hidden="true" />
              <p>{t(`homework.empty.${filter}`)}</p>
            </div>
          ) : (
            <>
              {localTomorrow.length > 0 && (
                <section className="homework-next-day" aria-labelledby="local-next-day-title">
                  <h3 id="local-next-day-title">{t('homework.nextDay')}</h3>
                  <div className="homework-next-day-list">
                    {localTomorrow.map((assignment) => (
                      <article className="homework-next-day-item" key={assignment.id}>
                        {renderHomeworkEntry(localListEntry(assignment), true)}
                      </article>
                    ))}
                  </div>
                </section>
              )}
              {localRemaining.length > 0 && (
                <AnimatedList
                  items={localRemaining.map(localListEntry)}
                  renderItem={(entry) => renderHomeworkEntry(entry, true)}
                  onItemSelect={(entry) => openHomeworkDetails(entry, true)}
                  itemClassName="homework-animated-local"
                />
              )}
            </>
          )}
        </section>

        <form className="schoolwork-panel schoolwork-form" onSubmit={submitHomework}>
          <div className="schoolwork-panel-heading">
            <div>
              <h2>{t('homework.addTitle')}</h2>
              <p>{t('homework.formHint')}</p>
            </div>
            <Plus size={19} aria-hidden="true" />
          </div>
          <label className="builder-field">
            <span>{t('schoolwork.title')}</span>
            <input required maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} />
          </label>
          <label className="builder-field">
            <span>{t('schoolwork.subject')}</span>
            <input required maxLength={80} value={subject} onChange={(event) => setSubject(event.target.value)} />
          </label>
          <label className="builder-field">
            <span>{t('homework.dueDate')}</span>
            <input type="date" required value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
          </label>
          <label className="builder-field">
            <span>{t('homework.description')}</span>
            <textarea maxLength={1000} rows={3} value={description} onChange={(event) => setDescription(event.target.value)} />
          </label>
          {formError && <p className="schoolwork-form-error" role="alert">{t('schoolwork.saveErrorDetail', { error: formError })}</p>}
          <button type="submit" className="theme-builder-action theme-builder-primary">
            <Plus size={16} aria-hidden="true" />{t('homework.add')}
          </button>
        </form>
      </div>
      <HomeworkDetailsDialog assignment={selectedAssignment} onClose={() => setSelectedAssignment(null)} />
    </section>
  )
}
