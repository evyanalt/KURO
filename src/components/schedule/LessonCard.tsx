import { Clock3, MapPin, UserRound } from 'lucide-react'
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
      : lesson.status === 'added'
        ? 'lesson.added'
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
      <div className="lesson-accent" aria-hidden="true" />
      <div className="lesson-time">
        <strong>{startTime}</strong>
        <span>{endTime}</span>
      </div>
      <div className="lesson-main">
        <div className="lesson-title-row">
          <span>{t('lesson.period', { period: lesson.period })}</span>
          <div className={`lesson-status status-${lesson.status}`}>{t(statusKey)}</div>
        </div>
        <h3>{lesson.subject}</h3>
        <div className="lesson-meta">
          <span><UserRound size={15} aria-hidden="true" />{lesson.teacher}</span>
          <span><MapPin size={15} aria-hidden="true" />{lesson.room}</span>
          <span><Clock3 size={15} aria-hidden="true" />{duration} {t('schedule.minutes')}</span>
        </div>
        {lesson.note && <p className="lesson-note">{lesson.note}</p>}
      </div>
    </article>
  )
}
