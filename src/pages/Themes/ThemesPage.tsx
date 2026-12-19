import { ArrowUpRight, Palette } from 'lucide-react'
import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { themeLibrary } from '../../lib/themeLibrary'
import { usePreferences } from '../../providers/PreferencesProvider'

export function ThemesPage() {
  const { t } = usePreferences()

  return (
    <section className="themes-page">
      <header className="page-header">
        <div>
          <span className="page-kicker">{t('themes.eyebrow')}</span>
          <h1>{t('themes.title')}</h1>
        </div>
        <span className="header-icon"><Palette size={21} aria-hidden="true" /></span>
      </header>
      <p className="page-subtitle">{t('themes.description')}</p>
      <div className="theme-library">
        {themeLibrary.map((theme) => (
          <article className="theme-card" key={theme.name}>
            <div className="theme-preview" style={{ '--theme-preview': theme.lightAccent } as CSSProperties}>
              <span /><span /><span />
            </div>
            <div className="theme-card-copy">
              <div>
                <h2>{theme.name}</h2>
                <p>{t(theme.descriptionKey)}</p>
              </div>
              <Link to={`/themes/${theme.id}`} aria-label={t('themes.openDetails', { name: theme.name })}>
                <ArrowUpRight size={17} aria-hidden="true" />
              </Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
