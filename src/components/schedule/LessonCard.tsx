import { ArrowUpRight, Clock3, MapPin, UserRound } from 'lucide-react'
import type { Lesson } from '../../models/schedule'

interface LessonCardProps {
  lesson: Lesson
}

export function LessonCard({ lesson }: LessonCardProps) {
  const isCancelled = lesson.status === 'cancelled'

  return (
    <article
      className={`lesson-card lesson-card-${lesson.status}`}
      aria-label={`${lesson.subject}, ${lesson.startTime} to ${lesson.endTime}${isCancelled ? ', cancelled' : ''}`}
    >
      <div className="lesson-time">
        <span>{lesson.startTime}</span>
        <span className="time-dash" />
        <span>{lesson.endTime}</span>
      </div>
      <div className="lesson-marker" aria-hidden="true">
        <span />
      </div>
      <div className="lesson-content">
        <div className="lesson-heading">
          <div>
            <div className="lesson-period">PERIOD {lesson.period}</div>
            <h3>{lesson.subject}</h3>
          </div>
          <div className={`lesson-status status-${lesson.status}`}>
            {isCancelled ? 'Cancelled' : lesson.status === 'changed' ? 'Updated' : 'On track'}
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
        50 min
      </div>
    </article>
  )
}
