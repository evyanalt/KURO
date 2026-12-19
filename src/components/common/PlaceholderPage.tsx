import type { LucideIcon } from 'lucide-react'
import type { TranslationKey } from '../../lib/translations'
import { usePreferences } from '../../providers/PreferencesProvider'

interface PlaceholderPageProps {
  eyebrow: TranslationKey
  title: TranslationKey
  description: TranslationKey
  icon: LucideIcon
}

export function PlaceholderPage({
  eyebrow,
  title,
  description,
  icon: Icon,
}: PlaceholderPageProps) {
  const { t } = usePreferences()

  return (
    <section className="placeholder-page">
      <div className="page-eyebrow">{t(eyebrow)}</div>
      <h1>{t(title)}</h1>
      <div className="placeholder-card">
        <div className="placeholder-icon"><Icon size={24} strokeWidth={1.7} /></div>
        <h2>{t('placeholder.title')}</h2>
        <p>{t(description)}</p>
        <span className="preview-chip">{t('placeholder.detail')}</span>
      </div>
    </section>
  )
}
