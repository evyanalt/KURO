import { useState } from 'react'
import { ArrowLeft, Archive, Check, Clipboard, Download, Palette } from 'lucide-react'
import type { CSSProperties } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { createThemeArchive } from '../../lib/themeConfig'
import { libraryThemeToPackage, type ThemeVariant } from '../../lib/themeLibrary'
import { usePreferences } from '../../providers/PreferencesProvider'
import { useThemeLibrary } from '../../providers/ThemeLibraryProvider'

export function ThemeDetailsPage() {
  const { themeId } = useParams()
  const { getTheme } = useThemeLibrary()
  const theme = getTheme(themeId)
  const { seedColor, setSeedColor, t } = usePreferences()
  const [feedback, setFeedback] = useState('')

  if (!theme) return <Navigate to="/themes" replace />
  const selectedTheme = theme
  const config = selectedTheme.config

  const applied = seedColor.toLowerCase() === config.seedColor.toLowerCase()

  function applyToKuro() {
    setSeedColor(config.seedColor)
    setFeedback(t('themes.applied'))
  }

  async function copyCss(variant: ThemeVariant) {
    try {
      await navigator.clipboard.writeText(selectedTheme.css[variant])
      setFeedback(t('themes.copySuccess', { variant: t(`themes.${variant}`) }))
    } catch {
      setFeedback(t('themes.copyFailed'))
    }
  }

  function downloadCss(variant: ThemeVariant) {
    const file = new Blob([selectedTheme.css[variant]], { type: 'text/css;charset=utf-8' })
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = `${config.id}-somtoday-${variant}.css`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  async function exportThemePackage() {
    try {
      const archive = await createThemeArchive(libraryThemeToPackage(selectedTheme))
      const archiveBuffer = new ArrayBuffer(archive.byteLength)
      new Uint8Array(archiveBuffer).set(archive)
      const url = URL.createObjectURL(new Blob([archiveBuffer], { type: 'application/zip' }))
      const link = document.createElement('a')
      link.href = url
      link.download = `${config.id}-theme.zip`
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setFeedback(t('themes.exportSuccess'))
    } catch (error) {
      setFeedback(t('themes.exportError', {
        error: error instanceof Error ? error.message : t('themes.exportFailed'),
      }))
    }
  }

  return (
    <section className="themes-page theme-details-page">
      <Link className="theme-back-link" to="/themes">
        <ArrowLeft size={17} aria-hidden="true" />
        {t('themes.back')}
      </Link>
      <header className="page-header">
        <div>
          <span className="page-kicker">{t('themes.detailEyebrow')}</span>
          <h1>{config.name}</h1>
        </div>
        <span className="header-icon"><Palette size={21} aria-hidden="true" /></span>
      </header>
      <p className="page-subtitle">{selectedTheme.descriptionKey ? t(selectedTheme.descriptionKey) : config.description}</p>

      <section
        className="theme-detail-preview"
        style={{ '--theme-preview': config.seedColor } as CSSProperties}
        aria-label={t('themes.preview')}
      >
        <div className="theme-preview-top"><i /><i /><i /></div>
        <div className="theme-preview-content">
          <span className="theme-preview-nav">{t('themes.previewSchedule')}</span>
          <div className="theme-preview-lesson">
            <span />
            <div><strong>{t('themes.previewLesson')}</strong><small>08:30 — 09:20</small></div>
          </div>
          <div className="theme-preview-lesson theme-preview-lesson-muted">
            <span />
            <div><strong>{t('themes.previewNextLesson')}</strong><small>09:30 — 10:20</small></div>
          </div>
        </div>
      </section>

      <section className="theme-apply-panel">
        <div>
          <h2>{t('themes.applyTitle')}</h2>
          <p>{t('themes.applyDetail')}</p>
        </div>
        <div className="theme-detail-actions">
          <button type="button" className="theme-package-button" onClick={() => void exportThemePackage()}>
            <Archive size={16} aria-hidden="true" />
            {t('themes.exportZip')}
          </button>
          <button type="button" className="theme-apply-button" onClick={applyToKuro} disabled={applied}>
            {applied ? <Check size={17} aria-hidden="true" /> : <Palette size={17} aria-hidden="true" />}
            {applied ? t('themes.appliedLabel') : t('themes.apply')}
          </button>
        </div>
      </section>

      <div className="theme-export-heading">
        <div>
          <h2>{t('themes.somtodayCssTitle')}</h2>
          <p>{t('themes.somtodayCssDetail')}</p>
        </div>
        <span>{t('themes.byAuthor', { author: config.author.name })}</span>
      </div>
      <div className="theme-css-grid">
        {(['light', 'dark'] as const).map((variant) => (
          <article className="theme-css-card" key={variant}>
            <div className={`theme-css-swatch theme-css-swatch-${variant}`} />
            <div className="theme-css-copy">
              <h3>{t(`themes.${variant}`)}</h3>
              <p>{t('themes.cssFile')}</p>
            </div>
            <div className="theme-css-actions">
              <button type="button" onClick={() => void copyCss(variant)}>
                <Clipboard size={16} aria-hidden="true" />
                {t('themes.copyCss')}
              </button>
              <button type="button" onClick={() => downloadCss(variant)}>
                <Download size={16} aria-hidden="true" />
                {t('themes.downloadCss')}
              </button>
            </div>
          </article>
        ))}
      </div>
      <p className="theme-action-feedback" role="status" aria-live="polite">{feedback}</p>
    </section>
  )
}
