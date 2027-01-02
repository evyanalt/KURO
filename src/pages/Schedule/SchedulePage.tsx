import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  CalendarDays,
  Check,
  Columns3,
  Clock3,
  Circle,
  List,
  RefreshCw,
  UserRound,
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { LessonCard } from '../../components/schedule/LessonCard'
import { HomeworkDetailsDialog, type HomeworkDetails } from '../../components/schoolwork/HomeworkDetailsDialog'
import { HomeworkDescription } from '../../components/schoolwork/HomeworkDescription'
import { useScheduleRange } from '../../hooks/useSchedule'
import { useCommunityScheduleProfiles } from '../../hooks/useCommunityScheduleProfiles'
import { formatTime } from '../../lib/formatting'
import { getScheduleSnapshot } from '../../lib/scheduleSnapshot'
import {
  findProfileBreak,
  findProfilePeriod,
  genericScheduleProfile,
  getWeekdaySchedule,
} from '../../lib/scheduleProfiles'
import { getConnectedLessonEdges, layOutOverlappingLessons } from '../../lib/scheduleLayout'
import { usePreferences } from '../../providers/PreferencesProvider'
import { useScheduleProfiles } from '../../providers/ScheduleProfilesProvider'
import { getActiveProviderId } from '../../providers/activeProvider'
import { getScheduleProvider } from '../../providers/registry'
import { isAndroidNative } from '../../providers/capacitor/SomtodayBridge'
import type { ScheduleProfile } from '../../models/scheduleProfile'
import { getSubjectIcon } from '../../lib/subjectIcons'

function toDateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function dateFromKey(key: string) {
  return new Date(`${key}T12:00:00`)
}

function startOfWeek(date: Date) {
  const start = new Date(date)
  const offset = start.getDay() === 0 ? -6 : 1 - start.getDay()
  start.setDate(start.getDate() + offset)
  return start
}

function minutesFromTime(time: string) {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

function formatUpdatedTime(timestamp: number, locale: string) {
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' })
    .format(new Date(timestamp))
}

export function SchedulePage() {
  const { locale, t } = usePreferences()
  const [searchParams] = useSearchParams()
  const routeDate = searchParams.get('date')
  const parsedRouteDate = routeDate ? dateFromKey(routeDate) : null
  const validRouteDate = routeDate && /^\d{4}-\d{2}-\d{2}$/.test(routeDate)
    && parsedRouteDate !== null
    && !Number.isNaN(parsedRouteDate.getTime())
    && toDateKey(parsedRouteDate) === routeDate
    ? routeDate
    : null
  const [selectedDate, setSelectedDate] = useState(() => validRouteDate ?? toDateKey(new Date()))
  const [view, setView] = useState<'day' | 'week'>('day')
  const [now, setNow] = useState(() => new Date())
  const [refreshFailed, setRefreshFailed] = useState(false)
  const [selectedHomework, setSelectedHomework] = useState<HomeworkDetails | null>(null)

  useEffect(() => {
    if (validRouteDate) setSelectedDate(validRouteDate)
  }, [validRouteDate])

  const selected = dateFromKey(selectedDate)
  const weekStart = startOfWeek(selected)
  const weekEnd = new Date(weekStart)
  weekEnd.setDate(weekEnd.getDate() + 6)
  const weekDates = Array.from({ length: 5 }, (_, index) => {
    const date = new Date(weekStart)
    date.setDate(date.getDate() + index)
    return toDateKey(date)
  })
  const weekScheduleQuery = useScheduleRange(toDateKey(weekStart), toDateKey(weekEnd))
  const activeProviderId = getActiveProviderId()
  const homeworkProvider = getScheduleProvider(activeProviderId)
  const homeworkConnectionQuery = useQuery({
    queryKey: ['schedule-homework-connection', activeProviderId],
    queryFn: async () => homeworkProvider.getConnectionState
      ? homeworkProvider.getConnectionState()
      : 'disconnected',
    enabled: homeworkProvider.capabilities.homework,
    retry: false,
  })
  const homeworkQuery = useQuery({
    queryKey: ['schedule-homework', activeProviderId, toDateKey(weekStart), toDateKey(weekEnd)],
    queryFn: async () => {
      if (!homeworkProvider.getHomeworkRange) {
        throw new Error('The active provider does not support homework.')
      }
      const result = await homeworkProvider.getHomeworkRange(toDateKey(weekStart), toDateKey(weekEnd))
      if (!result.ok) throw new Error(result.error.message)
      return result.data
    },
    enabled: homeworkProvider.capabilities.homework
      && homeworkConnectionQuery.data === 'connected'
      && Boolean(homeworkProvider.getHomeworkRange),
    retry: false,
  })
  const weekData = weekScheduleQuery.data
  const isWeekLoading = weekScheduleQuery.isLoading
  const isWeekError = weekScheduleQuery.isError
  const isWeekFetching = weekScheduleQuery.isFetching
  const isLoading = isWeekLoading
  const isError = isWeekError
  const isFetching = isWeekFetching
  const dataUpdatedAt = weekScheduleQuery.dataUpdatedAt
  const { customProfiles, selectedProfileId } = useScheduleProfiles()
  const communityProfilesQuery = useCommunityScheduleProfiles()
  const activeProfile: ScheduleProfile = [
    ...customProfiles,
    ...(communityProfilesQuery.data ?? []),
    genericScheduleProfile,
  ].find((profile) => profile.id === selectedProfileId) ?? genericScheduleProfile
  const dayProfile = getWeekdaySchedule(activeProfile, selected)
  const weekScheduleByDate = new Map(
    (weekScheduleQuery.data ?? []).map((day) => [day.date, day]),
  )
  const data = weekScheduleByDate.get(selectedDate)
  const lessons = data?.lessons ?? []
  const homeworkForDate = (homeworkQuery.data?.assignments ?? []).filter((assignment) =>
    (assignment.dueDate ?? assignment.dueAt?.slice(0, 10)) === selectedDate)
  const positionedLessons = layOutOverlappingLessons(lessons)
  const isToday = selectedDate === toDateKey(new Date())
  const lessonLabel = lessons.length === 1 ? t('schedule.lesson') : t('schedule.lessons')
  const isCached = data?.freshness === 'stale'
  const weekIsCached = Boolean(weekData?.some((day) => day.freshness === 'stale'))
  const isLocallyPending = data?.syncStatus === 'pending'
  const weekIsLocallyPending = Boolean(weekData?.some((day) => day.syncStatus === 'pending'))
  const weekIsPartial = Boolean(weekData?.some((day) => day.partial))
  const snapshot = isToday && !isLoading && (!isError || Boolean(data))
    ? getScheduleSnapshot(dayProfile, lessons, now)
    : undefined

  function getPulseMessage() {
    if (!snapshot) return ''
    if (snapshot.kind === 'lesson') {
      const current = snapshot.currentLessons[0]
      const period = current.period == null
        ? undefined
        : findProfilePeriod(dayProfile, current.period)
      return t('schedule.pulseLesson', {
        subject: snapshot.currentLessons.map((lesson) =>
          lesson.subject ?? t('lesson.unknownSubject'),
        ).join(', '),
        period: period?.name || (current.period == null
          ? t('lesson.periodUnknown')
          : t('lesson.period', { period: current.period })),
      })
    }
    if (snapshot.kind === 'break') {
      return t('schedule.pulseBreak', { name: snapshot.currentBreakName ?? t('schedule.freePeriod') })
    }
    if (snapshot.kind === 'upcoming' || snapshot.kind === 'between') {
      if (snapshot.nextLesson) {
        return t('schedule.pulseNextLesson', {
          subject: snapshot.nextLesson.subject ?? t('lesson.unknownSubject'),
          minutes: snapshot.minutesUntilNextLesson ?? 0,
        })
      }
      if (snapshot.kind === 'between') return t('schedule.pulseBetween')
    }
    if (snapshot.kind === 'profile-period' && snapshot.currentProfilePeriod) {
      const { number, name } = snapshot.currentProfilePeriod
      return t('schedule.pulseProfilePeriod', {
        period: name || t('lesson.period', { period: number }),
      })
    }
    if (snapshot.kind === 'profile-upcoming' && snapshot.nextProfilePeriod) {
      const { number, name } = snapshot.nextProfilePeriod
      return t('schedule.pulseProfileNext', {
        period: name || t('lesson.period', { period: number }),
        minutes: snapshot.minutesUntilNextPeriod ?? 0,
      })
    }
    return t(snapshot.kind === 'ended' ? 'schedule.pulseEnded' : 'schedule.pulseNoLessons')
  }

  useEffect(() => {
    if (!isToday) return
    const timer = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(timer)
  }, [isToday])

  function changeDay(offset: number) {
    const next = dateFromKey(selectedDate)
    next.setDate(next.getDate() + offset)
    setSelectedDate(toDateKey(next))
  }

  function changeWeek(offset: number) {
    const next = new Date(weekStart)
    next.setDate(next.getDate() + offset * 7)
    setSelectedDate(toDateKey(next))
  }

  async function refreshCurrentView() {
    setRefreshFailed(false)
    try {
      const startDate = toDateKey(weekStart)
      const endDate = toDateKey(weekEnd)
      const providerId = getActiveProviderId()
      if (isAndroidNative()) {
        await getScheduleProvider(providerId).refresh?.(startDate, endDate)
      }
      if (homeworkConnectionQuery.data === 'connected' && homeworkProvider.getHomeworkRange) {
        await homeworkQuery.refetch()
      }
      const result = await weekScheduleQuery.refetch()
      setRefreshFailed(result.isError)
    } catch {
      setRefreshFailed(true)
    }
  }

  return (
    <section className={`schedule-page${view === 'week' ? ' schedule-page-week' : ''}`}>
      <header className="page-header">
        <div>
          <h1>{t('schedule.title')}</h1>
        </div>
        <Link className="account-button" to="/login" aria-label={t('schedule.account')}>
          <UserRound size={20} strokeWidth={1.8} aria-hidden="true" />
        </Link>
      </header>

      <div className="schedule-toolbar">
        <div className="date-navigation">
          <button type="button" onClick={() => view === 'week' ? changeWeek(-1) : changeDay(-1)} aria-label={t('schedule.previousDay')}>
            <ArrowLeft size={18} aria-hidden="true" />
          </button>
          <label className="date-control">
            <CalendarDays size={17} aria-hidden="true" />
            <span>{new Intl.DateTimeFormat(locale, {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
            }).format(selected)}</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(event) => event.target.value && setSelectedDate(event.target.value)}
              aria-label={t('schedule.chooseDate')}
            />
          </label>
          <button type="button" onClick={() => view === 'week' ? changeWeek(1) : changeDay(1)} aria-label={t('schedule.nextDay')}>
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="schedule-actions">
          <button
            className="today-button"
            type="button"
            onClick={() => void refreshCurrentView()}
            disabled={isFetching || isWeekFetching}
            aria-label={t(isFetching || isWeekFetching ? 'schedule.refreshing' : 'schedule.refresh')}
          >
            <RefreshCw size={15} aria-hidden="true" />
            <span>{t(isFetching || isWeekFetching ? 'schedule.refreshing' : 'schedule.refresh')}</span>
          </button>
          {!isToday && (
            <button className="today-button" type="button" onClick={() => setSelectedDate(toDateKey(new Date()))}>
              {t('schedule.goToToday')}
            </button>
          )}
          <div className="view-switch" role="group" aria-label={t('schedule.chooseDate')}>
            <button type="button" className={view === 'day' ? 'view-switch-active' : ''} aria-pressed={view === 'day'} onClick={() => setView('day')}>
              <List size={16} aria-hidden="true" />
              <span>{t('schedule.dayView')}</span>
            </button>
            <button type="button" className={view === 'week' ? 'view-switch-active' : ''} aria-pressed={view === 'week'} onClick={() => setView('week')}>
              <Columns3 size={16} aria-hidden="true" />
              <span>{t('schedule.weekView')}</span>
            </button>
          </div>
        </div>
      </div>

      {refreshFailed && (
        <p className="schedule-refresh-status schedule-refresh-status-stale" role="alert">
          {t('schedule.loadErrorDetail')}
        </p>
      )}

      {view === 'day' && data && (
        <div className={`schedule-refresh-status${isError || isCached || isLocallyPending ? ' schedule-refresh-status-stale' : ''}`} role="status">
          <div className="schedule-refresh-copy">
            <span>
              {isLocallyPending
                ? t('schedule.localPending')
                : isError || isCached
                ? t('schedule.staleUpdatedAt', { time: formatUpdatedTime(dataUpdatedAt, locale) })
                : isFetching
                  ? t('schedule.refreshing')
                  : t('schedule.lastUpdated', { time: formatUpdatedTime(dataUpdatedAt, locale) })}
            </span>
            {isLocallyPending && (
              <span>
                {data?.warnings?.find((warning) => warning.code === 'STALE_DATA')?.message
                  ?? t('schedule.staleDetail')}
              </span>
            )}
            {(isError || isCached) && !isLocallyPending && (
              <span>
                {data?.warnings?.find((warning) => warning.code === 'STALE_DATA')?.message
                  ?? t('schedule.staleDetail')}
              </span>
            )}
          </div>
          {(isError || isCached || isFetching || isLocallyPending) && (
            <button type="button" onClick={() => void refreshCurrentView()} disabled={isFetching}>
              <RefreshCw size={14} aria-hidden="true" />
              {t(isFetching ? 'schedule.refreshing' : 'schedule.refresh')}
            </button>
          )}
        </div>
      )}

      {view === 'week' && (isWeekLoading || isWeekError || isWeekFetching || weekIsCached || weekIsLocallyPending || weekIsPartial) && (
        <div className={`schedule-refresh-status${isWeekError || weekIsCached || weekIsLocallyPending ? ' schedule-refresh-status-stale' : ''}`} role={isWeekError && !weekData ? 'alert' : 'status'}>
          <div className="schedule-refresh-copy">
            <span>
              {weekIsLocallyPending
                ? t('schedule.localPending')
                : isWeekError
                ? weekData
                  ? t('schedule.weekStaleUpdatedAt', {
                    time: formatUpdatedTime(weekScheduleQuery.dataUpdatedAt, locale),
                  })
                  : t('schedule.loadError')
                : weekIsCached
                  ? t('schedule.weekStaleUpdatedAt', {
                    time: formatUpdatedTime(weekScheduleQuery.dataUpdatedAt, locale),
                  })
                : isWeekLoading
                  ? t('schedule.weekLoading')
                  : t('schedule.refreshing')}
            </span>
            {weekIsLocallyPending && <span>{t('schedule.staleDetail')}</span>}
            {(isWeekError || weekIsCached || weekIsPartial) && weekData && !weekIsLocallyPending && (
              <span>
                {weekIsPartial
                  ? t('schedule.partialDetail')
                  : weekData.flatMap((day) => day.warnings ?? [])
                    .find((warning) => warning.code === 'STALE_DATA')?.message
                    ?? t('schedule.staleDetail')}
              </span>
            )}
            {isWeekError && !weekData && <span>{t('schedule.loadErrorDetail')}</span>}
          </div>
          {(!isWeekLoading || weekData) && (
            <button type="button" onClick={() => void refreshCurrentView()} disabled={isWeekFetching}>
              <RefreshCw size={14} aria-hidden="true" />
              {t(isWeekFetching ? 'schedule.refreshing' : 'schedule.refresh')}
            </button>
          )}
        </div>
      )}

      {snapshot && (
        <aside className="schedule-pulse">
          <div className="schedule-pulse-icon"><Clock3 size={19} aria-hidden="true" /></div>
          <div className="schedule-pulse-copy">
            <span>{t('schedule.pulseTitle')}</span>
            <strong>{getPulseMessage()}</strong>
            {snapshot.schoolEnd && (
              <small>{t(snapshot.schoolEndSource === 'provider'
                ? 'schedule.pulseProviderEnd'
                : 'schedule.pulseProfileEnd', {
                time: formatTime(snapshot.schoolEnd, locale),
              })}</small>
            )}
          </div>
          <span className="schedule-pulse-time">{formatTime(
            `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
            locale,
          )}</span>
        </aside>
      )}

      {view === 'week' ? (
        <section className="week-view" aria-label={t('schedule.weekLabel', {
          date: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }).format(weekStart),
        })}>
          <div className="week-header-spacer" />
          {weekDates.map((date) => {
            const day = dateFromKey(date)
            return (
              <button
                type="button"
                className={`week-day-heading${date === selectedDate ? ' week-day-heading-active' : ''}`}
                key={date}
                onClick={() => {
                  setSelectedDate(date)
                  setView('day')
                }}
              >
                <span>{new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(day)}</span>
                <strong>{new Intl.DateTimeFormat(locale, { day: 'numeric' }).format(day)}</strong>
              </button>
            )
          })}

          <div className="week-time-axis" aria-hidden="true">
            {['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00'].map((time) => (
              <span key={time}>{formatTime(time, locale)}</span>
            ))}
          </div>

          {weekDates.map((date, dayIndex) => {
            const dayLessons = weekScheduleByDate.get(date)?.lessons ?? []
            const connectedEdges = getConnectedLessonEdges(dayLessons)

            return (
              <div className="week-day" key={date}>
                {layOutOverlappingLessons(dayLessons).map(({ lesson, column, columnCount }) => {
                  const connectedBefore = connectedEdges.top.has(lesson.id)
                  const connectedAfter = connectedEdges.bottom.has(lesson.id)
                  const topInset = connectedBefore ? 2 : 0
                  const bottomInset = connectedAfter ? 2 : 0
                  const top = ((minutesFromTime(lesson.startTime) - 480) / 60) * 72
                  const height = ((minutesFromTime(lesson.endTime) - minutesFromTime(lesson.startTime)) / 60) * 72
                  const connectedClasses = [
                    connectedBefore && 'week-lesson-connected-before',
                    connectedAfter && 'week-lesson-connected-after',
                    connectedEdges.left.has(lesson.id) && 'week-lesson-overlap-left',
                    connectedEdges.right.has(lesson.id) && 'week-lesson-overlap-right',
                  ].filter(Boolean).join(' ')

                  return (
                    <button
                      type="button"
                      className={`week-lesson week-lesson-${lesson.status}${connectedClasses ? ` ${connectedClasses}` : ''}`}
                      style={{
                        top: `${Math.max(0, top + topInset)}px`,
                        height: `${Math.max(40, height - topInset - bottomInset)}px`,
                        left: `calc(${column * (100 / columnCount)}% + 3px)`,
                        width: `calc(${100 / columnCount}% - 6px)`,
                      }}
                      key={lesson.id}
                      onClick={() => {
                        setSelectedDate(weekDates[dayIndex])
                        setView('day')
                      }}
                    >
                      <span>{formatTime(lesson.startTime, locale)}</span>
                      <strong>{lesson.subject ?? t('lesson.unknownSubject')}</strong>
                      {lesson.room && <small>{lesson.room}</small>}
                    </button>
                  )
                })}
              </div>
            )
          })}
        </section>
      ) : (
        <>
          {homeworkForDate.length > 0 && (
            <details className="schedule-homework">
              <summary>
                <BookOpenCheck size={17} aria-hidden="true" />
                <span>{t('homework.scheduleTitle', { count: homeworkForDate.length })}</span>
                <span className="schedule-homework-chevron" aria-hidden="true" />
              </summary>
              <ul>
                {homeworkForDate.map((assignment) => (
                  <li key={assignment.id}>
                    <span className="schedule-homework-subject">{getSubjectIcon(assignment.subject)}</span>
                    <div>
                      <button
                        type="button"
                        className="homework-item-title"
                        onClick={() => setSelectedHomework({
                          title: assignment.title,
                          subject: assignment.subject,
                          dueDate: assignment.dueDate ?? assignment.dueAt?.slice(0, 10),
                          description: assignment.description,
                          descriptionIsHtml: true,
                          completed: assignment.completed,
                        })}
                        aria-label={t('homework.openDetails', { title: assignment.title })}
                      >
                        {assignment.title}
                      </button>
                      {assignment.subject && <span>{assignment.subject}</span>}
                      {assignment.description && <HomeworkDescription html={assignment.description} />}
                    </div>
                    {assignment.completed === true
                      ? <Check className="schedule-homework-completed" size={17} aria-label={t('homework.completed')} />
                      : assignment.completed === false
                        ? <Circle size={17} aria-label={t('homework.incomplete')} />
                        : null}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {homeworkQuery.isError && homeworkConnectionQuery.data === 'connected' && (
            <p className="schedule-homework-error" role="status">{t('homework.providerLoadError')}</p>
          )}
          <HomeworkDetailsDialog assignment={selectedHomework} onClose={() => setSelectedHomework(null)} />
          <div className="timeline-heading">
            <h2>{t(isToday ? 'schedule.lessonsTodayHeading' : 'schedule.lessonsDayHeading')}</h2>
            <span>{isLoading ? '—' : `${lessons.length} ${lessonLabel}`}</span>
          </div>

          {isLoading ? (
            <div className="timeline-loading" aria-label={t('schedule.loading')} aria-busy="true">
              {[0, 1, 2].map((item) => <div className="lesson-skeleton" key={item} />)}
            </div>
          ) : isError && !data ? (
            <div className="empty-state">
              <h3>{t('schedule.loadError')}</h3>
              <p>{t('schedule.loadErrorDetail')}</p>
              <button type="button" onClick={() => void weekScheduleQuery.refetch()}>{t('schedule.tryAgain')}</button>
            </div>
          ) : lessons.length === 0 ? (
            <div className="empty-state empty-state-calm">
              <h3>{t('schedule.emptyTitle')}</h3>
              <p>{t('schedule.emptyDetail')}</p>
            </div>
          ) : (
            <div className="timeline">
              {Array.from(new Set(positionedLessons.map((item) => item.groupId))).map((groupId) => {
                const group = positionedLessons.filter((item) => item.groupId === groupId)
                const previousGroups = positionedLessons.filter((item) => item.groupId === groupId - 1)
                const previous = previousGroups
                  .map((item) => item.lesson)
                  .sort((a, b) => minutesFromTime(b.endTime) - minutesFromTime(a.endTime))[0]
                const first = group[0].lesson
                const gap = previous
                  ? minutesFromTime(first.startTime) - minutesFromTime(previous.endTime)
                  : 0
                const profileBreak = previous && gap > 0
                  ? findProfileBreak(dayProfile, previous.endTime, first.startTime)
                  : undefined

                return (
                  <div className="timeline-entry" key={groupId}>
                    {gap > 0 && (
                      <div className="free-period">
                        <span>{previous ? formatTime(previous.endTime, locale) : ''}</span>
                        <i />
                        <strong>{profileBreak?.name ?? (gap >= 30 ? t('schedule.freePeriod') : t('schedule.passingPeriod'))}</strong>
                        <small>{gap} {t('schedule.minutes')}</small>
                      </div>
                    )}
                    <div
                      className="lesson-row"
                      style={group.length > 1 ? { gridTemplateColumns: `repeat(${group[0].columnCount}, minmax(0, 1fr))` } : undefined}
                    >
                      {group.map(({ lesson, column }) => {
                        const connectedEdge = group.length === 2
                          ? column === 0
                            ? 'lesson-card-connected-left'
                            : 'lesson-card-connected-right'
                          : undefined

                        return (
                          <LessonCard
                            lesson={lesson}
                            profilePeriod={lesson.period == null
                              ? undefined
                              : findProfilePeriod(dayProfile, lesson.period)}
                            className={connectedEdge}
                            key={lesson.id}
                          />
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}
    </section>
  )
}
