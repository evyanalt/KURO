import { ArrowUpRight, Clock3, MapPin, UserRound } from 'lucide-react'
import type { Lesson } from '../../models/schedule'
import { durationInMinutes, formatTime } from '../../lib/formatting'
import { usePreferences } from '../../providers/PreferencesProvider'

interface LessonCardProps {
  lesson: Lesson
}

export function LessonCard({ lesson }: LessonCardProps) {
  const { locale, t } = usePreferences()
  const startTime = formatTime(lesson.startTime, locale)
  const endTime = formatTime(lesson.endTime, locale)
  const duration = durationInMinutes(lesson.startTime, lesson.endTime)
  const statusKey = lesson.status === 'cancelled'
    ? 'lesson.cancelled'
    : lesson.status === 'changed'
      ? 'lesson.changed'
      : 'lesson.scheduled'

  return (
    <article
      className={`lesson-card lesson-card-${lesson.status}`}
      aria-label={t('lesson.accessibleLabel', {
        subject: lesson.subject,
        startTime,
        endTime,
        status: t(statusKey),
      })}
    >
      <div className="lesson-time">
        <span>{startTime}</span>
        <span className="time-dash" />
        <span>{endTime}</span>
      </div>
      <div className="lesson-marker" aria-hidden="true">
        <span />
      </div>
      <div className="lesson-content">
        <div className="lesson-heading">
          <div>
            <div className="lesson-period">{t('lesson.period', { period: lesson.period })}</div>
            <h3>{lesson.subject}</h3>
          </div>
          <div className={`lesson-status status-${lesson.status}`}>
            {t(statusKey)}
          </div>
        </div>
        <div className="lesson-details">
          <span><UserRound size={15} aria-hidden="true" />{lesson.teacher}</span>
          <span><MapPin size={15} aria-hidden="true" />{lesson.room}</span>
        </div>
        {lesson.note && (
          <div className={`lesson-note lesson-note-${lesson.status}`}>
            {lesson.status === 'changed' && <ArrowUpRight size={14} aria-hidden="true" />}
            {lesson.note}
          </div>
        )}
      </div>
      <div className="lesson-duration">
        <Clock3 size={14} aria-hidden="true" />
        {duration} {t('schedule.minutes')}
      </div>
    </article>
  )
}
