import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { HomeworkDescription } from './HomeworkDescription'
import { usePreferences } from '../../providers/PreferencesProvider'

export interface HomeworkDetails {
  title: string
  subject?: string
  dueDate?: string
  description?: string
  descriptionIsHtml?: boolean
  completed?: boolean | null
}

interface HomeworkDetailsDialogProps {
  assignment: HomeworkDetails | null
  onClose: () => void
}

export function HomeworkDetailsDialog({ assignment, onClose }: HomeworkDetailsDialogProps) {
  const { locale, t } = usePreferences()
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (assignment && dialog && !dialog.open) dialog.showModal()
  }, [assignment])

  function formatDate(value: string) {
    const date = new Date(`${value}T12:00:00`)
    return Number.isNaN(date.getTime())
      ? value
      : new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date)
  }

  return (
    <dialog
      ref={dialogRef}
      className="homework-details-dialog"
      aria-labelledby="homework-details-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) dialogRef.current?.close()
      }}
    >
      {assignment && (
        <div className="homework-details-content">
          <header className="homework-details-header">
            <div>
              <span className="page-kicker">{t('homework.details')}</span>
              <h2 id="homework-details-title">{assignment.title}</h2>
            </div>
            <button type="button" className="homework-details-close" onClick={() => dialogRef.current?.close()} aria-label={t('homework.closeDetails')}>
              <X size={18} aria-hidden="true" />
            </button>
          </header>
          <dl className="homework-details-meta">
            {assignment.subject && (
              <div>
                <dt>{t('homework.subjectLabel')}</dt>
                <dd>{assignment.subject}</dd>
              </div>
            )}
            <div>
              <dt>{t('homework.dueDate')}</dt>
              <dd>{assignment.dueDate ? formatDate(assignment.dueDate) : t('homework.noDeadline')}</dd>
            </div>
            <div>
              <dt>{t('homework.statusLabel')}</dt>
              <dd>{assignment.completed === true
                ? t('homework.completed')
                : assignment.completed === false
                  ? t('homework.incomplete')
                  : t('homework.statusUnknown')}</dd>
            </div>
          </dl>
          {assignment.description && (
            <section className="homework-details-description">
              <h3>{t('homework.description')}</h3>
              {assignment.descriptionIsHtml
                ? <HomeworkDescription html={assignment.description} />
                : <p>{assignment.description}</p>}
            </section>
          )}
        </div>
      )}
    </dialog>
  )
}
