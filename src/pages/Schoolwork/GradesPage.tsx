import { useMemo, useState, type FormEvent } from 'react'
import { Award, Plus, Trash2 } from 'lucide-react'
import { calculateWeightedAverage } from '../../lib/schoolworkStorage'
import { usePreferences } from '../../providers/PreferencesProvider'
import { useSchoolwork } from '../../providers/SchoolworkProvider'

function todayKey() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function GradesPage() {
  const { locale, t } = usePreferences()
  const { grades, addGrade, deleteGrade, storageError } = useSchoolwork()
  const [subject, setSubject] = useState('')
  const [title, setTitle] = useState('')
  const [score, setScore] = useState('7.5')
  const [maxScore, setMaxScore] = useState('10')
  const [weight, setWeight] = useState('1')
  const [date, setDate] = useState(todayKey)
  const [formError, setFormError] = useState('')
  const numberFormat = useMemo(() => new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 2 }), [locale])
  const average = useMemo(() => calculateWeightedAverage(grades), [grades])
  const gradesBySubject = useMemo(() => {
    const grouped = new Map<string, typeof grades>()
    for (const grade of grades) grouped.set(grade.subject, [...(grouped.get(grade.subject) ?? []), grade])
    return [...grouped.entries()].map(([name, records]) => {
      return { name, records, mean: calculateWeightedAverage(records) ?? 0 }
    }).sort((first, second) => first.name.localeCompare(second.name))
  }, [grades])

  function submitGrade(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError('')
    try {
      addGrade({
        subject,
        title,
        score: Number(score),
        maxScore: Number(maxScore),
        weight: Number(weight),
        date,
      })
      setTitle('')
      setScore('7.5')
      setMaxScore('10')
      setWeight('1')
      setDate(todayKey())
    } catch (error) {
      setFormError(error instanceof Error ? error.message : t('schoolwork.saveError'))
    }
  }

  function formatDate(value: string) {
    return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(`${value}T12:00:00`))
  }

  return (
    <section className="schoolwork-page" aria-labelledby="grades-title">
      <header className="page-header">
        <div>
          <span className="page-kicker">{t('grades.eyebrow')}</span>
          <h1 id="grades-title">{t('grades.title')}</h1>
        </div>
        <span className="header-icon"><Award size={21} aria-hidden="true" /></span>
      </header>
      <p className="page-subtitle">{t('grades.subtitle')}</p>

      <div className="schoolwork-summary">
        <article className="schoolwork-summary-card">
          <span>{t('grades.overallAverage')}</span>
          <strong>{average === null ? '—' : numberFormat.format(average)}</strong>
          <small>{t('grades.outOfTen')}</small>
        </article>
        <article className="schoolwork-summary-card">
          <span>{t('grades.recordCount')}</span>
          <strong>{grades.length}</strong>
        </article>
      </div>

      {storageError && <p className="theme-library-error" role="alert">{t('schoolwork.storageError', { error: storageError })}</p>}

      <div className="schoolwork-layout">
        <section className="schoolwork-panel">
          <div className="schoolwork-panel-heading">
            <div>
              <h2>{t('grades.listTitle')}</h2>
              <p>{t('grades.localNotice')}</p>
            </div>
          </div>
          {grades.length === 0 ? (
            <div className="schoolwork-empty">
              <Award size={22} aria-hidden="true" />
              <p>{t('grades.empty')}</p>
            </div>
          ) : (
            <div className="grade-subject-list">
              {gradesBySubject.map((group) => (
                <section className="grade-subject" key={group.name}>
                  <header>
                    <div><h3>{group.name}</h3><span>{t('grades.subjectCount', { count: group.records.length })}</span></div>
                    <strong>{numberFormat.format(group.mean)}<small> / 10</small></strong>
                  </header>
                  <ul className="schoolwork-list">
                    {group.records.slice().sort((first, second) => second.date.localeCompare(first.date)).map((grade) => (
                      <li className="grade-item" key={grade.id}>
                        <div className="grade-item-copy">
                          <strong>{grade.title}</strong>
                          <span>{formatDate(grade.date)} · {t('grades.weight', { weight: numberFormat.format(grade.weight) })}</span>
                        </div>
                        <strong className="grade-score">{numberFormat.format(grade.score)}<small> / {numberFormat.format(grade.maxScore)}</small></strong>
                        <button className="schoolwork-delete" type="button" onClick={() => deleteGrade(grade.id)} aria-label={t('grades.delete', { title: grade.title })}>
                          <Trash2 size={16} aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </section>

        <form className="schoolwork-panel schoolwork-form" onSubmit={submitGrade}>
          <div className="schoolwork-panel-heading">
            <div>
              <h2>{t('grades.addTitle')}</h2>
              <p>{t('grades.formHint')}</p>
            </div>
            <Plus size={19} aria-hidden="true" />
          </div>
          <label className="builder-field">
            <span>{t('schoolwork.subject')}</span>
            <input required maxLength={80} value={subject} onChange={(event) => setSubject(event.target.value)} />
          </label>
          <label className="builder-field">
            <span>{t('grades.assessment')}</span>
            <input required maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} />
          </label>
          <div className="schoolwork-number-fields">
            <label className="builder-field">
              <span>{t('grades.score')}</span>
              <input type="number" required min="0" step="any" value={score} onChange={(event) => setScore(event.target.value)} />
            </label>
            <label className="builder-field">
              <span>{t('grades.maximum')}</span>
              <input type="number" required min="0.01" step="any" value={maxScore} onChange={(event) => setMaxScore(event.target.value)} />
            </label>
          </div>
          <div className="schoolwork-number-fields">
            <label className="builder-field">
              <span>{t('grades.weightField')}</span>
              <input type="number" required min="0.01" max="100" step="any" value={weight} onChange={(event) => setWeight(event.target.value)} />
            </label>
            <label className="builder-field">
              <span>{t('grades.date')}</span>
              <input type="date" required value={date} onChange={(event) => setDate(event.target.value)} />
            </label>
          </div>
          {formError && <p className="schoolwork-form-error" role="alert">{t('schoolwork.saveErrorDetail', { error: formError })}</p>}
          <button type="submit" className="theme-builder-action theme-builder-primary">
            <Plus size={16} aria-hidden="true" />{t('grades.add')}
          </button>
        </form>
      </div>
    </section>
  )
}
