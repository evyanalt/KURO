import { useState } from 'react'
import { ArrowLeft, ArrowRight, CalendarDays, ChevronDown, Sparkles, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { LessonCard } from '../../components/schedule/LessonCard'
import { useSchedule } from '../../hooks/useSchedule'
import { formatTime } from '../../lib/formatting'
import { usePreferences } from '../../providers/PreferencesProvider'

function toDateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function dateFromKey(key: string) {
  return new Date(`${key}T12:00:00`)
}

function minutesFromTime(time: string) {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

export function SchedulePage() {
  const { locale, t } = usePreferences()
  const [selectedDate, setSelectedDate] = useState(() => toDateKey(new Date()))
  const { data, isLoading, isError, refetch } = useSchedule(selectedDate)
  const selected = dateFromKey(selectedDate)
  const isToday = selectedDate === toDateKey(new Date())
  const lessons = data?.lessons ?? []
  const lessonLabel = lessons.length === 1 ? t('schedule.lesson') : t('schedule.lessons')
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(selected)

  function changeDay(offset: number) {
    const next = dateFromKey(selectedDate)
    next.setDate(next.getDate() + offset)
    setSelectedDate(toDateKey(next))
  }

  return (
    <section className="schedule-page">
      <div className="schedule-topline">
        <div className="page-eyebrow"><span className="eyebrow-dot" />{t('schedule.eyebrow')}</div>
        <Link className="avatar-button" to="/login" aria-label={t('schedule.account')}>
          <span><UserRound size={17} aria-hidden="true" /></span>
        </Link>
      </div>

      <div className="schedule-heading">
        <div>
          <h1>{t('schedule.title')}<span className="title-period">.</span></h1>
          <p className="page-subtitle">{t('schedule.subtitle')}</p>
        </div>
        <div className="day-summary">
          <div className="summary-icon"><CalendarDays size={18} /></div>
          <div>
            <strong>{isLoading ? '—' : lessons.length}</strong>
            <span>{t(isToday ? 'schedule.summaryToday' : 'schedule.summarySelected', {
              lessonLabel,
            })}</span>
          </div>
        </div>
      </div>

      <div className="date-toolbar">
        <div className="date-controls">
          <button className="icon-button" type="button" onClick={() => changeDay(-1)} aria-label={t('schedule.previousDay')}>
            <ArrowLeft size={18} aria-hidden="true" />
          </button>
          <label className="date-picker">
            <CalendarDays size={17} aria-hidden="true" />
            <span>{new Intl.DateTimeFormat(locale, {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            }).format(selected)}</span>
            <ChevronDown size={15} aria-hidden="true" />
            <input
              type="date"
              value={selectedDate}
              onChange={(event) => {
                if (event.target.value) setSelectedDate(event.target.value)
              }}
              aria-label={t('schedule.chooseDate')}
            />
          </label>
          <button className="icon-button" type="button" onClick={() => changeDay(1)} aria-label={t('schedule.nextDay')}>
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
        {!isToday && (
          <button className="today-button" type="button" onClick={() => setSelectedDate(toDateKey(new Date()))}>
            {t('schedule.goToToday')}
          </button>
        )}
        {isToday && (
          <div className="today-indicator"><span />{t('schedule.today')}</div>
        )}
      </div>

      <div className="day-banner">
        <div className="banner-sparkle"><Sparkles size={18} /></div>
        <div>
          <strong>{isToday
            ? t('schedule.greetingToday')
            : t('schedule.greetingDay', { weekday })}</strong>
          <span>{isLoading
            ? t('schedule.greetingLoading')
            : lessons.length
              ? t('schedule.greetingHasLessons')
              : t('schedule.greetingNoLessons')}</span>
        </div>
        <div className="banner-decoration" aria-hidden="true">✳</div>
      </div>

      <div className="timeline-header">
        <h2>{t(isToday ? 'schedule.lessonsTodayHeading' : 'schedule.lessonsDayHeading')}</h2>
        <span>{isLoading ? '—' : `${lessons.length} ${lessonLabel}`}</span>
      </div>

      {isLoading ? (
        <div className="timeline-list" aria-label={t('schedule.loading')} aria-busy="true">
          {[0, 1, 2].map((item) => <div className="lesson-skeleton" key={item}><span /><div><i /><i /></div></div>)}
        </div>
      ) : isError ? (
        <div className="empty-state">
          <div className="empty-icon"><CalendarDays size={23} /></div>
          <h3>{t('schedule.loadError')}</h3>
          <p>{t('schedule.loadErrorDetail')}</p>
          <button className="today-button" type="button" onClick={() => void refetch()}>{t('schedule.tryAgain')}</button>
        </div>
      ) : lessons.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon"><Sparkles size={23} /></div>
          <h3>{t('schedule.emptyTitle')}</h3>
          <p>{t('schedule.emptyDetail')}</p>
        </div>
      ) : (
        <div className="timeline-list">
          {lessons.map((lesson, index) => {
            const previousLesson = lessons[index - 1]
            const gap = previousLesson
              ? minutesFromTime(lesson.startTime) - minutesFromTime(previousLesson.endTime)
              : 0

            return (
              <div className="timeline-entry" key={lesson.id}>
                {gap > 0 && (
                  <div className="gap-row">
                    <span className="gap-time">
                      {previousLesson ? formatTime(previousLesson.endTime, locale) : ''}
                    </span>
                    <span className="gap-marker" />
                    <span className="gap-label">
                      {gap >= 30 ? t('schedule.freePeriod') : t('schedule.passingPeriod')}
                      <span> · {gap} {t('schedule.minutes')}</span>
                    </span>
                  </div>
                )}
                <LessonCard lesson={lesson} />
              </div>
            )
          })}
        </div>
      )}
      <footer className="schedule-footer">{t('schedule.footer')} <span>✳</span></footer>
    </section>
  )
}
