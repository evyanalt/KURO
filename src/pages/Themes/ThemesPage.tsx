import { ArrowUpRight, Palette, Upload } from 'lucide-react'
import { useRef, useState, type ChangeEvent, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { parseThemeArchive } from '../../lib/themeConfig'
import { themeLibrary } from '../../lib/themeLibrary'
import { usePreferences } from '../../providers/PreferencesProvider'
import { useThemeLibrary } from '../../providers/ThemeLibraryProvider'

export function ThemesPage() {
  const { t } = usePreferences()
  const { importedThemes, importTheme, storageError } = useThemeLibrary()
  const inputRef = useRef<HTMLInputElement>(null)
  const [feedback, setFeedback] = useState('')
  const themes = [...themeLibrary, ...importedThemes]

  async function handleImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    try {
      const theme = await parseThemeArchive(file)
      importTheme(theme)
      setFeedback(t('themes.importSuccess', { name: theme.config.name }))
    } catch (error) {
      setFeedback(t('themes.importError', {
        error: error instanceof Error ? error.message : t('themes.importFailed'),
      }))
    }
  }

  return (
    <section className="themes-page">
      <header className="page-header">
        <div>
          <span className="page-kicker">{t('themes.eyebrow')}</span>
          <h1>{t('themes.title')}</h1>
        </div>
        <div className="theme-library-actions">
          <input
            ref={inputRef}
            className="theme-import-input"
            type="file"
            accept=".zip,application/zip"
            aria-label={t('themes.importZip')}
            onChange={(event) => void handleImport(event)}
          />
          <button type="button" className="theme-import-button" onClick={() => inputRef.current?.click()}>
            <Upload size={16} aria-hidden="true" />
            {t('themes.importZip')}
          </button>
          <span className="header-icon"><Palette size={21} aria-hidden="true" /></span>
        </div>
      </header>
      <p className="page-subtitle">{t('themes.description')}</p>
      {storageError && <p className="theme-library-error" role="alert">{t('themes.storageError', { error: storageError })}</p>}
      <div className="theme-library">
        {themes.map((theme) => (
          <article className="theme-card" key={theme.config.id}>
            <div className="theme-preview" style={{ '--theme-preview': theme.config.seedColor } as CSSProperties}>
              <span /><span /><span />
            </div>
            <div className="theme-card-copy">
              <div>
                <h2>{theme.config.name}</h2>
                <p>{theme.descriptionKey ? t(theme.descriptionKey) : theme.config.description}</p>
              </div>
              <Link to={`/themes/${theme.config.id}`} aria-label={t('themes.openDetails', { name: theme.config.name })}>
                <ArrowUpRight size={17} aria-hidden="true" />
              </Link>
            </div>
          </article>
        ))}
      </div>
      <p className="theme-action-feedback" role="status" aria-live="polite">{feedback}</p>
    </section>
  )
}
