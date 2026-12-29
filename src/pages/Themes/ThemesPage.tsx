import { ArrowUpRight, BookOpen, Check, Download, ExternalLink, FilePenLine, Palette, Sparkles, Trash2, Upload } from 'lucide-react'
import { useRef, useState, type ChangeEvent, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { parseThemeArchive } from '../../lib/themeConfig'
import { themeLibrary } from '../../lib/themeLibrary'
import { usePreferences } from '../../providers/PreferencesProvider'
import { useThemeLibrary } from '../../providers/ThemeLibraryProvider'

export function ThemesPage() {
  const { applyKuroTheme, t } = usePreferences()
  const {
    customKuroThemes,
    deleteKuroTheme,
    deleteTheme,
    importTheme,
    importedThemes,
    kuroThemeStorageError,
    storageError,
  } = useThemeLibrary()
  const inputRef = useRef<HTMLInputElement>(null)
  const [feedback, setFeedback] = useState('')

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

  function removeKuroTheme(id: string, name: string) {
    if (!window.confirm(t('themes.custom.deleteConfirm', { name }))) return
    try {
      deleteKuroTheme(id)
      setFeedback(t('themes.custom.deleted', { name }))
    } catch (error) {
      setFeedback(t('themes.custom.deleteError', {
        error: error instanceof Error ? error.message : t('themes.builder.failed'),
      }))
    }
  }

  function removeImportedTheme(id: string, name: string) {
    if (!window.confirm(t('themes.custom.deleteConfirm', { name }))) return
    try {
      deleteTheme(id)
      setFeedback(t('themes.custom.deleted', { name }))
    } catch (error) {
      setFeedback(t('themes.custom.deleteError', {
        error: error instanceof Error ? error.message : t('themes.builder.failed'),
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
        <span className="header-icon"><Palette size={21} aria-hidden="true" /></span>
      </header>
      <p className="page-subtitle">{t('themes.description')}</p>
      <div className="theme-library-toolbar">
        <Link className="theme-builder-link" to="/themes/builder">
          <Sparkles size={16} aria-hidden="true" />
          {t('themes.builder.open')}
        </Link>
        <Link className="theme-builder-link" to="/themes/backgrounds">
          <Sparkles size={16} aria-hidden="true" />
          {t('themes.backgrounds.open')}
        </Link>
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
      </div>
      {storageError && <p className="theme-library-error" role="alert">{t('themes.storageError', { error: storageError })}</p>}
      {kuroThemeStorageError && <p className="theme-library-error" role="alert">{t('themes.custom.storageError', { error: kuroThemeStorageError })}</p>}

      <section className="theme-library-section">
        <header className="theme-library-section-heading">
          <div><h2>{t('themes.presetsTitle')}</h2><p>{t('themes.presetsDetail')}</p></div>
          <span>{themeLibrary.length}</span>
        </header>
        <div className="theme-library">
          {themeLibrary.map((theme) => (
            <article className="theme-card" key={theme.config.id}>
              <div className="theme-preview" style={{ '--theme-preview': theme.config.seedColor } as CSSProperties}>
                <span /><span /><span />
              </div>
              <div className="theme-card-copy">
                <div>
                  <h3>{theme.config.name}</h3>
                  <p>{theme.descriptionKey ? t(theme.descriptionKey) : theme.config.description}</p>
                </div>
                <Link to={`/themes/${theme.config.id}`} aria-label={t('themes.openDetails', { name: theme.config.name })}>
                  <ArrowUpRight size={17} aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="theme-library-section">
        <header className="theme-library-section-heading">
          <div><h2>{t('themes.custom.title')}</h2><p>{t('themes.custom.description')}</p></div>
          <span>{importedThemes.length + customKuroThemes.length}</span>
        </header>
        {importedThemes.length + customKuroThemes.length === 0 ? (
          <p className="theme-library-empty">{t('themes.custom.empty')}</p>
        ) : (
          <div className="theme-library">
            {importedThemes.map((theme) => (
              <article className="theme-card theme-card-custom" key={`somtoday-${theme.config.id}`}>
                <div className="theme-preview" style={{ '--theme-preview': theme.config.seedColor } as CSSProperties}>
                  <span /><span /><span />
                </div>
                <div className="theme-card-copy">
                  <div>
                    <span className="theme-card-type">{t('themes.custom.somtodayType')}</span>
                    <h3>{theme.config.name}</h3>
                    <p>{theme.descriptionKey ? t(theme.descriptionKey) : theme.config.description}</p>
                  </div>
                  <Link to={`/themes/${theme.config.id}`} aria-label={t('themes.openDetails', { name: theme.config.name })}>
                    <ArrowUpRight size={17} aria-hidden="true" />
                  </Link>
                </div>
                <div className="theme-custom-actions">
                  <button type="button" onClick={() => removeImportedTheme(theme.config.id, theme.config.name)}>
                    <Trash2 size={15} aria-hidden="true" />{t('themes.custom.delete')}
                  </button>
                </div>
              </article>
            ))}
            {customKuroThemes.map((theme) => (
              <article className="theme-card theme-card-custom" key={`kuro-${theme.id}`}>
                <div className="theme-preview" style={{ '--theme-preview': theme.seedColor } as CSSProperties}>
                  <span /><span /><span />
                </div>
                <div className="theme-card-copy">
                  <div>
                    <span className="theme-card-type">{t('themes.custom.kuroType')}</span>
                    <h3>{theme.name}</h3>
                    <p>{theme.description}</p>
                  </div>
                </div>
                <div className="theme-custom-actions">
                  <button type="button" onClick={() => applyKuroTheme(theme)}>
                    <Check size={15} aria-hidden="true" />{t('themes.custom.apply')}
                  </button>
                  <Link to={`/themes/builder/${theme.id}`} aria-label={t('themes.custom.editAria', { name: theme.name })}>
                    <FilePenLine size={15} aria-hidden="true" />{t('themes.custom.edit')}
                  </Link>
                  <button type="button" onClick={() => removeKuroTheme(theme.id, theme.name)} aria-label={t('themes.custom.deleteAria', { name: theme.name })}>
                    <Trash2 size={15} aria-hidden="true" />{t('themes.custom.delete')}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="theme-library-section theme-resources">
        <header className="theme-library-section-heading">
          <div><h2>{t('themes.resources.title')}</h2><p>{t('themes.resources.description')}</p></div>
          <BookOpen size={20} aria-hidden="true" />
        </header>
        <div className="theme-resource-grid">
          <article className="theme-resource-card">
            <h3>{t('themes.resources.guide')}</h3>
            <a href="/theme-resources/theme-building-guide.md" download>
              <Download size={15} aria-hidden="true" />{t('themes.resources.guide')}
            </a>
          </article>
          <article className="theme-resource-card">
            <h3>Matugen</h3>
            <a href="/theme-resources/matugen/kuro-theme.css" download>
              <Download size={15} aria-hidden="true" />{t('themes.resources.kuroTemplate')}
            </a>
            <a href="/theme-resources/matugen/somtoday-mod.css" download>
              <Download size={15} aria-hidden="true" />{t('themes.resources.somtodayTemplate')}
            </a>
            <a href="/theme-resources/matugen/config.example.toml" download>
              <Download size={15} aria-hidden="true" />{t('themes.resources.matugenConfig')}
            </a>
            <a href="https://iniox.github.io/docs/matugen/templates/" target="_blank" rel="noreferrer">
              <ExternalLink size={15} aria-hidden="true" />{t('themes.resources.matugenDocs')}
            </a>
          </article>
          <article className="theme-resource-card">
            <h3>AI</h3>
            <a href="/theme-resources/prompts/kuro-theme.txt" download>
              <Download size={15} aria-hidden="true" />{t('themes.resources.kuroPrompt')}
            </a>
            <a href="/theme-resources/prompts/somtoday-mod-theme.txt" download>
              <Download size={15} aria-hidden="true" />{t('themes.resources.somtodayPrompt')}
            </a>
          </article>
        </div>
      </section>
      <p className="theme-action-feedback" role="status" aria-live="polite">{feedback}</p>
    </section>
  )
}
