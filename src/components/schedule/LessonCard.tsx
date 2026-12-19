import { Clock3, MapPin, UserRound } from 'lucide-react'
import type { Lesson } from '../../models/schedule'
import type { SchedulePeriod } from '../../models/scheduleProfile'
import { hasProfileTimeConflict } from '../../lib/scheduleProfiles'
import { durationInMinutes, formatTime } from '../../lib/formatting'
import { usePreferences } from '../../providers/PreferencesProvider'

interface LessonCardProps {
  lesson: Lesson
  profilePeriod?: SchedulePeriod
  className?: string
}

export function LessonCard({ lesson, profilePeriod, className }: LessonCardProps) {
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
        : lesson.status === 'moved'
          ? 'lesson.moved'
          : 'lesson.scheduled'

  return (
    <article
      className={['lesson-card', `lesson-card-${lesson.status}`, className].filter(Boolean).join(' ')}
      aria-label={t('lesson.accessibleLabel', {
        subject: lesson.subject ?? t('lesson.unknownSubject'),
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
          <span>{profilePeriod?.name || (lesson.period == null
            ? t('lesson.periodUnknown')
            : t('lesson.period', { period: lesson.period }))}</span>
          <div className={`lesson-status status-${lesson.status}`}>{t(statusKey)}</div>
        </div>
        <h3>{lesson.subject ?? t('lesson.unknownSubject')}</h3>
        <div className="lesson-meta">
          {lesson.teacher && <span><UserRound size={15} aria-hidden="true" />{lesson.teacher}</span>}
          {lesson.room && <span><MapPin size={15} aria-hidden="true" />{lesson.room}</span>}
          <span><Clock3 size={15} aria-hidden="true" />{duration} {t('schedule.minutes')}</span>
        </div>
        {profilePeriod && hasProfileTimeConflict(profilePeriod, lesson.startTime, lesson.endTime) && (
          <p className="profile-time-conflict">
            {t('profiles.profileMismatch', {
              start: formatTime(profilePeriod.start, locale),
              end: formatTime(profilePeriod.end, locale),
            })}
          </p>
        )}
        {lesson.note && <p className="lesson-note">{lesson.note}</p>}
      </div>
    </article>
  )
}
