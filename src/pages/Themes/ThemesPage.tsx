import { ArrowUpRight, Palette } from 'lucide-react'
import type { CSSProperties } from 'react'
import { usePreferences } from '../../providers/PreferencesProvider'

export function ThemesPage() {
  const { t } = usePreferences()
  const themes = [
    { name: 'Nord', color: '#4A7A94', description: 'A cool Nordic palette with quiet contrast.' },
    { name: 'Vesper', color: '#8D7CBA', description: 'Warm expressive colors for a softer schedule.' },
  ]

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
        {themes.map((theme) => (
          <article className="theme-card" key={theme.name}>
            <div className="theme-preview" style={{ '--theme-preview': theme.color } as CSSProperties}>
              <span /><span /><span />
            </div>
            <div className="theme-card-copy">
              <div>
                <h2>{theme.name}</h2>
                <p>{theme.description}</p>
              </div>
              <button type="button" aria-label={theme.name}>
                <ArrowUpRight size={17} aria-hidden="true" />
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
