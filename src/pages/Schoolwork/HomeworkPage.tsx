import { useMemo, useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BookOpenCheck, Check, Circle, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { usePreferences } from '../../providers/PreferencesProvider'
import { useSchoolwork } from '../../providers/SchoolworkProvider'
import {
  getNativeHomeworkResource,
} from '../../providers/capacitor/nativeSomtodayProvider'
import { isAndroidNative, somtodayBridge } from '../../providers/capacitor/SomtodayBridge'

type HomeworkFilter = 'open' | 'completed'

function todayKey() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function HomeworkPage() {
  const { locale, t } = usePreferences()
  const { homework, addHomework, toggleHomework, deleteHomework, storageError } = useSchoolwork()
  const [filter, setFilter] = useState<HomeworkFilter>('open')
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState('')
  const [dueDate, setDueDate] = useState(todayKey)
  const [description, setDescription] = useState('')
  const [formError, setFormError] = useState('')
  const [homeworkRefreshError, setHomeworkRefreshError] = useState('')
  const nowKey = todayKey()
  const nativeAndroid = isAndroidNative()
  const connectionQuery = useQuery({
    queryKey: ['native-connection'],
    queryFn: () => somtodayBridge.getStatus(),
    enabled: nativeAndroid,
  })
  const rangeEnd = new Date()
  rangeEnd.setDate(rangeEnd.getDate() + 21)
  const rangeEndKey = [
    rangeEnd.getFullYear(),
    String(rangeEnd.getMonth() + 1).padStart(2, '0'),
    String(rangeEnd.getDate()).padStart(2, '0'),
  ].join('-')
  const nativeHomeworkQuery = useQuery({
    queryKey: ['native-homework', nowKey],
    queryFn: () => getNativeHomeworkResource(nowKey, rangeEndKey),
    enabled: nativeAndroid && Boolean(connectionQuery.data?.connected),
  })
  const openCount = homework.filter((assignment) => !assignment.completed).length
  const overdueCount = homework.filter((assignment) => !assignment.completed && assignment.dueDate < nowKey).length
  const filteredHomework = useMemo(() => homework
    .filter((assignment) => filter === 'open' ? !assignment.completed : assignment.completed)
    .sort((first, second) => first.dueDate.localeCompare(second.dueDate)), [filter, homework])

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

  async function refreshNativeHomework() {
    setHomeworkRefreshError('')
    try {
      const result = await somtodayBridge.refresh({ startDate: nowKey, endDate: rangeEndKey })
      setHomeworkRefreshError(result.homework.error ?? '')
      await nativeHomeworkQuery.refetch()
    } catch (error) {
      setHomeworkRefreshError(error instanceof Error ? error.message : t('homework.providerLoadError'))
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

      {nativeAndroid && connectionQuery.data?.connected && (
        <section className="schoolwork-panel native-homework-panel">
          <div className="schoolwork-panel-heading">
            <div>
              <h2>{t('homework.somtodayTitle')}</h2>
              <p>{t('homework.somtodayHint')}</p>
            </div>
            <div className="native-homework-actions">
              {nativeHomeworkQuery.data?.freshness === 'cached' && (
                <span className="provider-status-badge">{t('schedule.staleDetail')}</span>
              )}
              <button
                type="button"
                onClick={() => void refreshNativeHomework()}
                disabled={nativeHomeworkQuery.isFetching}
                aria-label={t(nativeHomeworkQuery.isFetching ? 'schedule.refreshing' : 'schedule.refresh')}
              >
                <RefreshCw size={15} aria-hidden="true" />
                <span>{t(nativeHomeworkQuery.isFetching ? 'schedule.refreshing' : 'schedule.refresh')}</span>
              </button>
            </div>
          </div>
          {nativeHomeworkQuery.isLoading ? (
            <p role="status">{t('schedule.weekLoading')}</p>
          ) : nativeHomeworkQuery.isError || !nativeHomeworkQuery.data?.snapshot ? (
            <p className="schoolwork-form-error" role="alert">
              {nativeHomeworkQuery.data?.error || homeworkRefreshError || t('homework.providerLoadError')}
            </p>
          ) : nativeHomeworkQuery.data.snapshot.assignments.length === 0 ? (
            <div className="schoolwork-empty">
              <BookOpenCheck size={22} aria-hidden="true" />
              <p>{t('homework.empty.open')}</p>
            </div>
          ) : (
            <ul className="schoolwork-list">
              {nativeHomeworkQuery.data.snapshot.assignments.map((assignment) => {
                const dueDate = assignment.dueDate ?? assignment.dueAt?.slice(0, 10)
                return (
                  <li className={`homework-item${assignment.completed === true ? ' homework-item-completed' : ''}`} key={assignment.id}>
                    <span className="homework-check" aria-hidden="true">
                      {assignment.completed === true
                        ? <Check size={17} />
                        : assignment.completed === false
                          ? <Circle size={17} />
                          : null}
                    </span>
                    <div className="homework-item-copy">
                      <strong>{assignment.title}</strong>
                      <span>
                        {[assignment.subject, dueDate ? t('homework.due', { date: formatDate(dueDate) }) : t('homework.noDeadline')]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                      {assignment.description && <p>{assignment.description}</p>}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
          {(homeworkRefreshError || nativeHomeworkQuery.data?.error) && nativeHomeworkQuery.data?.snapshot && (
            <p className="schedule-refresh-status schedule-refresh-status-stale" role="status">
              {homeworkRefreshError || nativeHomeworkQuery.data.error}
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
            <ul className="schoolwork-list">
              {filteredHomework.map((assignment) => {
                const overdue = !assignment.completed && assignment.dueDate < nowKey
                return (
                  <li className={`homework-item${assignment.completed ? ' homework-item-completed' : ''}${overdue ? ' homework-item-overdue' : ''}`} key={assignment.id}>
                    <button className="homework-check" type="button" onClick={() => toggleHomework(assignment.id)} aria-label={t(assignment.completed ? 'homework.markOpen' : 'homework.markDone', { title: assignment.title })}>
                      {assignment.completed ? <Check size={17} aria-hidden="true" /> : <Circle size={17} aria-hidden="true" />}
                    </button>
                    <div className="homework-item-copy">
                      <strong>{assignment.title}</strong>
                      <span>{assignment.subject} · {t(overdue ? 'homework.overdue' : 'homework.due', { date: formatDate(assignment.dueDate) })}</span>
                      {assignment.description && <p>{assignment.description}</p>}
                    </div>
                    <button className="schoolwork-delete" type="button" onClick={() => deleteHomework(assignment.id)} aria-label={t('homework.delete', { title: assignment.title })}>
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </li>
                )
              })}
            </ul>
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
    </section>
  )
}
