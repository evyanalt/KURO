import { useState } from 'react'
import { ArrowLeft, ArrowRight, CalendarDays, ChevronDown, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { LessonCard } from '../../components/schedule/LessonCard'
import { useSchedule } from '../../hooks/useSchedule'

function toDateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function dateFromKey(key: string) {
  return new Date(`${key}T12:00:00`)
}

function formatDate(date: Date, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat('en-GB', options).format(date)
}

function minutesFromTime(time: string) {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

export function SchedulePage() {
  const [selectedDate, setSelectedDate] = useState(() => toDateKey(new Date()))
  const { data, isLoading, isError, refetch } = useSchedule(selectedDate)
  const selected = dateFromKey(selectedDate)
  const isToday = selectedDate === toDateKey(new Date())
  const lessons = data?.lessons ?? []

  function changeDay(offset: number) {
    const next = dateFromKey(selectedDate)
    next.setDate(next.getDate() + offset)
    setSelectedDate(toDateKey(next))
  }

  return (
    <section className="schedule-page">
      <div className="schedule-topline">
        <div className="page-eyebrow"><span className="eyebrow-dot" />YOUR TIMETABLE</div>
        <Link className="avatar-button" to="/login" aria-label="Open account login">
          <span>J</span>
        </Link>
      </div>

      <div className="schedule-heading">
        <div>
          <h1>Your schedule<span className="title-period">.</span></h1>
          <p className="page-subtitle">A little more clarity for the day ahead.</p>
        </div>
        <div className="day-summary">
          <div className="summary-icon"><CalendarDays size={18} /></div>
          <div><strong>{isLoading ? '—' : lessons.length}</strong><span>lessons {isToday ? 'today' : 'on this day'}</span></div>
        </div>
      </div>

      <div className="date-toolbar">
        <div className="date-controls">
          <button className="icon-button" type="button" onClick={() => changeDay(-1)} aria-label="Previous day">
            <ArrowLeft size={17} />
          </button>
          <label className="date-picker">
            <CalendarDays size={17} aria-hidden="true" />
            <span>{formatDate(selected, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
            <ChevronDown size={15} aria-hidden="true" />
            <input
              type="date"
              value={selectedDate}
              onChange={(event) => setSelectedDate(event.target.value)}
              aria-label="Choose schedule date"
            />
          </label>
          <button className="icon-button" type="button" onClick={() => changeDay(1)} aria-label="Next day">
            <ArrowRight size={17} />
          </button>
        </div>
        {!isToday && (
          <button className="today-button" type="button" onClick={() => setSelectedDate(toDateKey(new Date()))}>
            Go to today
          </button>
        )}
        {isToday && (
          <div className="today-indicator"><span /> TODAY</div>
        )}
      </div>

      <div className="day-banner">
        <div className="banner-sparkle"><Sparkles size={18} /></div>
        <div>
          <strong>{isToday ? 'Make it a good one.' : formatDate(selected, { weekday: 'long' }) + ' at a glance.'}</strong>
          <span>{lessons.length ? 'You’ve got this. Your day is all laid out.' : 'A clear day is a good day to reset.'}</span>
        </div>
        <div className="banner-decoration" aria-hidden="true">✳</div>
      </div>

      <div className="timeline-header">
        <h2>Today’s lessons</h2>
        <span>{lessons.length ? `${lessons.length} lessons` : 'Your day'}</span>
      </div>

      {isLoading ? (
        <div className="timeline-list" aria-label="Loading schedule" aria-busy="true">
          {[0, 1, 2].map((item) => <div className="lesson-skeleton" key={item}><span /><div><i /><i /></div></div>)}
        </div>
      ) : isError ? (
        <div className="empty-state">
          <div className="empty-icon"><CalendarDays size={23} /></div>
          <h3>Couldn’t load your schedule</h3>
          <p>Something got in the way. Give it another try.</p>
          <button className="today-button" type="button" onClick={() => void refetch()}>Try again</button>
        </div>
      ) : lessons.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon"><Sparkles size={23} /></div>
          <h3>Nothing on the timetable</h3>
          <p>Enjoy the breathing room. There are no lessons scheduled for this day.</p>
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
                    <span className="gap-time">{previousLesson?.endTime}</span>
                    <span className="gap-marker" />
                    <span className="gap-label">{gap >= 30 ? 'A little breathing room' : 'Passing period'} <span>· {gap} min</span></span>
                  </div>
                )}
                <LessonCard lesson={lesson} />
              </div>
            )
          })}
        </div>
      )}
      <footer className="schedule-footer">Your timetable, at your pace <span>✳</span></footer>
    </section>
  )
}
