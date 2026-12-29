import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties } from 'react'
import { ArrowLeft, Check, Download, FileUp, ImagePlus, Palette, Save, Sparkles } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { defaultSeedColor, getContrastRatio, getSeedThemeColors, type ResolvedTheme } from '../../lib/theme'
import { createThemeArchive, parseThemeArchive, parseThemeConfiguration } from '../../lib/themeConfig'
import {
  createKuroThemeCss,
  defaultAnimatedBackground,
  animatedBackgroundEffectIds,
  parseKuroThemeDocument,
  parseKuroThemeCss,
  serializeKuroTheme,
  type AnimatedBackgroundConfig,
  type KuroThemeBackgrounds,
  type KuroThemeDocument,
  type KuroThemePalettes,
} from '../../lib/kuroTheme'
import { AnimatedBackground } from '../../components/common/AnimatedBackground'
import { createSomtodayModThemePackage } from '../../lib/somtodayTheme'
import { usePreferences } from '../../providers/PreferencesProvider'
import { useThemeLibrary } from '../../providers/ThemeLibraryProvider'

const initialPalettes = (): KuroThemePalettes => ({
  light: getSeedThemeColors(defaultSeedColor, 'light'),
  dark: getSeedThemeColors(defaultSeedColor, 'dark'),
})

const colorRoleGroups = [
  { id: 'primary', includes: ['primary'] },
  { id: 'secondary', includes: ['secondary'] },
  { id: 'tertiary', includes: ['tertiary'] },
  { id: 'error', includes: ['error'] },
  { id: 'surfaces', includes: ['surface', 'background', 'outline', 'shadow', 'scrim'] },
] as const
const contrastPairs = [
  ['primary', 'on-primary'],
  ['primary-container', 'on-primary-container'],
  ['secondary', 'on-secondary'],
  ['secondary-container', 'on-secondary-container'],
  ['tertiary', 'on-tertiary'],
  ['tertiary-container', 'on-tertiary-container'],
  ['error', 'on-error'],
  ['error-container', 'on-error-container'],
  ['background', 'on-background'],
  ['surface', 'on-surface'],
  ['surface-variant', 'on-surface-variant'],
  ['inverse-surface', 'inverse-on-surface'],
] as const

function toColorLabel(role: string) {
  return role.split('-').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(' ')
}

function downloadFile(filename: string, contents: string, type: string) {
  const url = URL.createObjectURL(new Blob([contents], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function downloadBytes(filename: string, contents: Uint8Array, type: string) {
  const bytes = new Uint8Array(contents.byteLength)
  bytes.set(contents)
  const url = URL.createObjectURL(new Blob([bytes.buffer], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function filenameFromName(value: string) {
  const slug = value.normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return slug || 'kuro-theme'
}

function makeDocument(
  metadata: Pick<KuroThemeDocument, 'id' | 'name' | 'author' | 'description'>,
  seedColor: string,
  palettes: KuroThemePalettes,
  backgrounds: KuroThemeBackgrounds,
  animatedBackground: AnimatedBackgroundConfig,
) {
  return parseKuroThemeDocument({
    format: 'kuro-theme',
    schemaVersion: 2,
    ...metadata,
    seedColor,
    palettes,
    backgrounds,
    animatedBackground,
  })
}

function isKuroDocument(value: unknown): value is KuroThemeDocument {
  return typeof value === 'object' && value !== null && 'format' in value && value.format === 'kuro-theme'
}

export function ThemeBuilderPage() {
  const { applyKuroTheme, t, themeAppearanceError } = usePreferences()
  const { themeId } = useParams()
  const { getKuroTheme, importKuroTheme, saveKuroTheme } = useThemeLibrary()
  const importInput = useRef<HTMLInputElement>(null)
  const importCssInput = useRef<HTMLInputElement>(null)
  const seedImageInput = useRef<HTMLInputElement>(null)
  const backgroundInput = useRef<HTMLInputElement>(null)
  const [id, setId] = useState('my-kuro-theme')
  const [name, setName] = useState('My KURO Theme')
  const [author, setAuthor] = useState('')
  const [description, setDescription] = useState('')
  const [seedColor, setSeedColor] = useState(defaultSeedColor)
  const [palettes, setPalettes] = useState<KuroThemePalettes>(initialPalettes)
  const [backgrounds, setBackgrounds] = useState<KuroThemeBackgrounds>({ light: null, dark: null })
  const [animatedBackground, setAnimatedBackground] = useState(defaultAnimatedBackground)
  const [mode, setMode] = useState<ResolvedTheme>('light')
  const [feedback, setFeedback] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!themeId) return
    const savedTheme = getKuroTheme(themeId)
    if (!savedTheme) return
    setId(savedTheme.id)
    setName(savedTheme.name)
    setAuthor(savedTheme.author.name)
    setDescription(savedTheme.description)
    setSeedColor(savedTheme.seedColor.toLowerCase())
    setPalettes(savedTheme.palettes)
    setBackgrounds(savedTheme.backgrounds)
    setAnimatedBackground(savedTheme.animatedBackground)
    setFeedback('')
  }, [getKuroTheme, themeId])

  function regeneratePalette(color: string) {
    setSeedColor(color)
    setPalettes({
      light: getSeedThemeColors(color, 'light'),
      dark: getSeedThemeColors(color, 'dark'),
    })
  }

  function updateColor(role: string, color: string) {
    setPalettes((current) => ({
      ...current,
      [mode]: { ...current[mode], [role]: color.toUpperCase() },
    }))
  }

  function currentDocument() {
    return makeDocument(
      { id, name, author: { name: author || t('themes.builder.defaultAuthor') }, description: description || t('themes.builder.defaultDescription') },
      seedColor,
      palettes,
      backgrounds,
      animatedBackground,
    )
  }

  function updateAnimatedBackground<K extends keyof AnimatedBackgroundConfig>(
    key: K,
    value: AnimatedBackgroundConfig[K],
  ) {
    setAnimatedBackground((current) => ({ ...current, [key]: value }))
  }

  function updateAnimatedBackgroundColor(role: keyof AnimatedBackgroundConfig['colors'], value: string) {
    setAnimatedBackground((current) => ({
      ...current,
      colors: { ...current.colors, [role]: value.toUpperCase() },
    }))
  }

  async function handleSeedImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    setBusy(true)
    try {
      const { processThemeImage } = await import('../../lib/themeImage')
      const result = await processThemeImage(file)
      regeneratePalette(result.seedColor)
      setFeedback(t('themes.builder.seedImageSuccess', { color: result.seedColor }))
    } catch (error) {
      setFeedback(t('themes.builder.error', {
        error: error instanceof Error ? error.message : t('themes.builder.failed'),
      }))
    } finally {
      setBusy(false)
    }
  }

  async function handleBackgroundImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    setBusy(true)
    try {
      const { processThemeImage } = await import('../../lib/themeImage')
      const result = await processThemeImage(file)
      setBackgrounds((current) => ({ ...current, [mode]: result.dataUrl }))
      setFeedback(t('themes.builder.backgroundSuccess', { mode: t(`themes.${mode}`) }))
    } catch (error) {
      setFeedback(t('themes.builder.error', {
        error: error instanceof Error ? error.message : t('themes.builder.failed'),
      }))
    } finally {
      setBusy(false)
    }
  }

  async function handleImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    setBusy(true)
    try {
      if (file.size > 2_000_000) throw new Error(t('themes.builder.importTooLarge'))
      if (file.name.toLowerCase().endsWith('.zip')) {
        const theme = await parseThemeArchive(file)
        const importedPalettes = {
          light: getSeedThemeColors(theme.config.seedColor, 'light'),
          dark: getSeedThemeColors(theme.config.seedColor, 'dark'),
        }
        setId(theme.config.id)
        setName(theme.config.name)
        setAuthor(theme.config.author.name)
        setDescription(theme.config.description)
        setSeedColor(theme.config.seedColor.toLowerCase())
        setPalettes(importedPalettes)
        setBackgrounds({ light: null, dark: null })
        setAnimatedBackground(defaultAnimatedBackground())
        setFeedback(t('themes.builder.importSomtodaySuccess'))
      } else {
        const value: unknown = JSON.parse(await file.text())
        if (isKuroDocument(value)) {
          const imported = parseKuroThemeDocument(value)
          importKuroTheme(imported)
          setId(imported.id)
          setName(imported.name)
          setAuthor(imported.author.name)
          setDescription(imported.description)
          setSeedColor(imported.seedColor.toLowerCase())
          setPalettes(imported.palettes)
          setBackgrounds(imported.backgrounds)
          setAnimatedBackground(imported.animatedBackground)
          setFeedback(t('themes.builder.importSuccess', { name: imported.name }))
        } else {
          const imported = parseThemeConfiguration(value)
          setId(imported.id)
          setName(imported.name)
          setAuthor(imported.author.name)
          setDescription(imported.description)
          regeneratePalette(imported.seedColor.toLowerCase())
          setBackgrounds({ light: null, dark: null })
          setAnimatedBackground(defaultAnimatedBackground())
          setFeedback(t('themes.builder.importSomtodaySuccess'))
        }
      }
    } catch (error) {
      setFeedback(t('themes.builder.error', {
        error: error instanceof Error ? error.message : t('themes.builder.failed'),
      }))
    } finally {
      setBusy(false)
    }
  }

  async function handleCssImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    setBusy(true)
    try {
      if (file.size > 1_000_000) throw new Error(t('themes.builder.cssImportTooLarge'))
      const imported = parseKuroThemeCss(await file.text(), { palettes, backgrounds, animatedBackground })
      setPalettes(imported.appearance.palettes)
      setBackgrounds(imported.appearance.backgrounds)
      if (imported.importedModes.length === 1) setMode(imported.importedModes[0])
      setFeedback(t('themes.builder.importCssSuccess', { count: imported.importedColorCount }))
    } catch (error) {
      setFeedback(t('themes.builder.error', {
        error: error instanceof Error ? error.message : t('themes.builder.failed'),
      }))
    } finally {
      setBusy(false)
    }
  }

  function exportJson() {
    try {
      const document = currentDocument()
      downloadFile(`${filenameFromName(document.name)}.kuro-theme.json`, serializeKuroTheme(document), 'application/json;charset=utf-8')
      setFeedback(t('themes.builder.exportJsonSuccess'))
    } catch (error) {
      setFeedback(t('themes.builder.error', {
        error: error instanceof Error ? error.message : t('themes.builder.failed'),
      }))
    }
  }

  function exportCss(variant: ResolvedTheme) {
    try {
      const document = currentDocument()
      downloadFile(`${document.id}-${variant}.css`, createKuroThemeCss(document, variant), 'text/css;charset=utf-8')
      setFeedback(t('themes.builder.exportCssSuccess', { mode: t(`themes.${variant}`) }))
    } catch (error) {
      setFeedback(t('themes.builder.error', {
        error: error instanceof Error ? error.message : t('themes.builder.failed'),
      }))
    }
  }

  async function exportSomtodayModTheme() {
    setBusy(true)
    try {
      const themePackage = createSomtodayModThemePackage(currentDocument())
      const archive = await createThemeArchive(themePackage)
      downloadBytes(`${themePackage.config.id}-somtoday-mod.zip`, archive, 'application/zip')
      setFeedback(t('themes.builder.somtodayExportSuccess'))
    } catch (error) {
      setFeedback(t('themes.builder.error', {
        error: error instanceof Error ? error.message : t('themes.builder.failed'),
      }))
    } finally {
      setBusy(false)
    }
  }

  function applyTheme() {
    try {
      applyKuroTheme(currentDocument())
      setFeedback(t('themes.builder.applySuccess'))
    } catch (error) {
      setFeedback(t('themes.builder.error', {
        error: error instanceof Error ? error.message : t('themes.builder.failed'),
      }))
    }
  }

  function saveTheme() {
    try {
      saveKuroTheme(currentDocument())
      setFeedback(t('themes.builder.saveSuccess', { name }))
    } catch (error) {
      setFeedback(t('themes.builder.error', {
        error: error instanceof Error ? error.message : t('themes.builder.failed'),
      }))
    }
  }

  const roleKeys = Object.keys(palettes[mode])
  const groupedRoles = colorRoleGroups.map((group) => ({
    ...group,
    roles: roleKeys.filter((role) => group.includes.some((part) => role.includes(part))),
  }))
  const lowContrastCount = contrastPairs.filter(([background, foreground]) => (
    getContrastRatio(palettes[mode][background], palettes[mode][foreground]) < 4.5
  )).length
  const previewStyle = {
    ...Object.fromEntries(Object.entries(palettes[mode]).map(([role, color]) => [`--builder-${role}`, color])),
    backgroundImage: backgrounds[mode]
      ? `linear-gradient(color-mix(in srgb, var(--builder-surface-container-low) 78%, transparent), color-mix(in srgb, var(--builder-surface-container-low) 78%, transparent)), url("${backgrounds[mode]}")`
      : undefined,
  } as CSSProperties
  const previewPaletteColors = {
    primary: palettes[mode].primary,
    secondary: palettes[mode].secondary,
    tertiary: palettes[mode].tertiary,
  }

  return (
    <section className="themes-page theme-builder-page">
      <Link className="theme-back-link" to="/themes">
        <ArrowLeft size={17} aria-hidden="true" />
        {t('themes.back')}
      </Link>
      <header className="page-header">
        <div>
          <span className="page-kicker">{t('themes.builder.eyebrow')}</span>
          <h1>{t('themes.builder.title')}</h1>
        </div>
        <span className="header-icon"><Sparkles size={21} aria-hidden="true" /></span>
      </header>
      <p className="page-subtitle">{t('themes.builder.description')}</p>

      <div className="theme-builder-toolbar">
        <input
          ref={importInput}
          className="theme-import-input"
          type="file"
          accept=".kuro-theme.json,.json,.zip,application/json,application/zip"
          aria-label={t('themes.builder.import')}
          onChange={(event) => void handleImport(event)}
        />
        <input
          ref={importCssInput}
          className="theme-import-input"
          type="file"
          accept=".css,text/css"
          aria-label={t('themes.builder.importCss')}
          onChange={(event) => void handleCssImport(event)}
        />
        <button type="button" className="theme-import-button" onClick={() => importInput.current?.click()} disabled={busy}>
          <FileUp size={16} aria-hidden="true" />
          {t('themes.builder.import')}
        </button>
        <button type="button" className="theme-builder-action" onClick={() => importCssInput.current?.click()} disabled={busy}>
          <FileUp size={16} aria-hidden="true" />
          {t('themes.builder.importCss')}
        </button>
        <button type="button" className="theme-builder-action" onClick={exportJson}>
          <Download size={16} aria-hidden="true" />
          {t('themes.builder.exportJson')}
        </button>
        <button type="button" className="theme-builder-action" onClick={saveTheme}>
          <Save size={16} aria-hidden="true" />
          {t('themes.builder.save')}
        </button>
        <button type="button" className="theme-builder-action theme-builder-primary" onClick={applyTheme}>
          <Check size={16} aria-hidden="true" />
          {t('themes.builder.apply')}
        </button>
      </div>

      <div className="theme-builder-grid">
        <div className="theme-builder-controls">
          <section className="theme-builder-card">
            <header><Palette size={18} aria-hidden="true" /><h2>{t('themes.builder.details')}</h2></header>
            <div className="theme-builder-fields">
              <label className="builder-field"><span>{t('themes.builder.name')}</span><input value={name} maxLength={80} onChange={(event) => setName(event.target.value)} /></label>
              <label className="builder-field"><span>{t('themes.builder.id')}</span><input value={id} maxLength={64} onChange={(event) => setId(event.target.value)} /></label>
              <label className="builder-field"><span>{t('themes.builder.author')}</span><input value={author} maxLength={80} onChange={(event) => setAuthor(event.target.value)} /></label>
              <label className="builder-field builder-field-wide"><span>{t('themes.builder.descriptionField')}</span><textarea value={description} maxLength={500} rows={2} onChange={(event) => setDescription(event.target.value)} /></label>
            </div>
          </section>

          <section className="theme-builder-card">
            <header><Sparkles size={18} aria-hidden="true" /><h2>{t('themes.builder.generate')}</h2></header>
            <div className="builder-seed-control">
              <label className="seed-color-picker">
                <input type="color" value={seedColor} onChange={(event) => regeneratePalette(event.target.value)} aria-label={t('themes.builder.seedColor')} />
                <span>{seedColor.toUpperCase()}</span>
              </label>
              <button type="button" className="theme-builder-action" onClick={() => seedImageInput.current?.click()} disabled={busy}>
                <ImagePlus size={16} aria-hidden="true" />
                {t('themes.builder.fromImage')}
              </button>
              <input ref={seedImageInput} className="theme-import-input" type="file" accept="image/png,image/jpeg,image/webp" aria-label={t('themes.builder.fromImage')} onChange={(event) => void handleSeedImage(event)} />
            </div>
            <p className="theme-builder-hint">{t('themes.builder.generateHint')}</p>
          </section>

          <section className="theme-builder-card">
            <header><ImagePlus size={18} aria-hidden="true" /><h2>{t('themes.builder.background')}</h2></header>
            <p className="theme-builder-hint">{t('themes.builder.backgroundHint', { mode: t(`themes.${mode}`) })}</p>
            <div className="theme-builder-actions">
              <button type="button" className="theme-builder-action" onClick={() => backgroundInput.current?.click()} disabled={busy}>
                <ImagePlus size={16} aria-hidden="true" />
                {t('themes.builder.chooseBackground')}
              </button>
              {backgrounds[mode] && (
                <button type="button" className="theme-builder-action" onClick={() => setBackgrounds((current) => ({ ...current, [mode]: null }))}>
                  {t('themes.builder.removeBackground')}
                </button>
              )}
              <input ref={backgroundInput} className="theme-import-input" type="file" accept="image/png,image/jpeg,image/webp" aria-label={t('themes.builder.chooseBackground')} onChange={(event) => void handleBackgroundImage(event)} />
            </div>
          </section>

          <section className="theme-builder-card">
            <header><Sparkles size={18} aria-hidden="true" /><h2>{t('themes.builder.animatedBackground')}</h2></header>
            <p className="theme-builder-hint">{t('themes.builder.animatedBackgroundHint')}</p>
            <div className="theme-builder-fields animated-background-fields">
              <label className="notification-toggle">
                <span>{t('themes.builder.backgroundEnabled')}</span>
                <input
                  type="checkbox"
                  checked={animatedBackground.enabled}
                  onChange={(event) => updateAnimatedBackground('enabled', event.target.checked)}
                />
              </label>
              <label className="builder-field">
                <span>{t('themes.builder.backgroundEffect')}</span>
                <select
                  value={animatedBackground.effect}
                  onChange={(event) => {
                    const effect = animatedBackgroundEffectIds.find((candidate) => candidate === event.target.value)
                    if (effect) updateAnimatedBackground('effect', effect)
                  }}
                >
                  {animatedBackgroundEffectIds.map((effect) => (
                    <option key={effect} value={effect}>{t(`themes.builder.effect.${effect}`)}</option>
                  ))}
                </select>
              </label>
              <label className="notification-toggle">
                <span>{t('themes.builder.backgroundAnimation')}</span>
                <input
                  type="checkbox"
                  checked={animatedBackground.animationEnabled}
                  onChange={(event) => updateAnimatedBackground('animationEnabled', event.target.checked)}
                />
              </label>
              <label className="builder-range-field">
                <span>{t('themes.builder.backgroundSpeed')} <b>{Math.round(animatedBackground.speed * 100)}%</b></span>
                <input
                  type="range"
                  min="0.25"
                  max="2"
                  step="0.05"
                  value={animatedBackground.speed}
                  disabled={!animatedBackground.animationEnabled}
                  onChange={(event) => updateAnimatedBackground('speed', Number(event.target.value))}
                />
              </label>
              <label className="builder-range-field">
                <span>{t('themes.builder.backgroundIntensity')} <b>{Math.round(animatedBackground.intensity * 100)}%</b></span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={animatedBackground.intensity}
                  onChange={(event) => updateAnimatedBackground('intensity', Number(event.target.value))}
                />
              </label>
              <label className="builder-range-field">
                <span>{t('themes.builder.backgroundOpacity')} <b>{Math.round(animatedBackground.opacity * 100)}%</b></span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={animatedBackground.opacity}
                  onChange={(event) => updateAnimatedBackground('opacity', Number(event.target.value))}
                />
              </label>
            </div>
            <div className="animated-background-color-controls">
              <span>{t('themes.builder.backgroundColors')}</span>
              {(['primary', 'secondary', 'tertiary'] as const).map((role) => (
                <label key={role} className="builder-color-row">
                  <span>{t(`themes.builder.backgroundColor.${role}`)}</span>
                  <input
                    type="color"
                    value={animatedBackground.colors[role] ?? palettes[mode][role]}
                    onChange={(event) => updateAnimatedBackgroundColor(role, event.target.value)}
                    aria-label={t(`themes.builder.backgroundColor.${role}`)}
                  />
                </label>
              ))}
            </div>
            <button type="button" className="theme-builder-action" onClick={() => setAnimatedBackground(defaultAnimatedBackground())}>
              {t('themes.builder.backgroundReset')}
            </button>
          </section>

          <section className="theme-builder-card">
            <header><Palette size={18} aria-hidden="true" /><h2>{t('themes.builder.colors')}</h2></header>
            <div className="theme-mode-tabs" role="group" aria-label={t('themes.builder.mode')}>
              {(['light', 'dark'] as const).map((variant) => (
                <button key={variant} type="button" className={mode === variant ? 'theme-mode-active' : ''} aria-pressed={mode === variant} onClick={() => setMode(variant)}>
                  {t(`themes.${variant}`)}
                </button>
              ))}
            </div>
            <div className="builder-color-groups">
              {groupedRoles.map((group) => (
                <details key={group.id} className="builder-color-group" open={group.id === 'primary' || group.id === 'surfaces'}>
                  <summary>{t(`themes.builder.group.${group.id}`)} <span>{group.roles.length}</span></summary>
                  <div className="builder-color-list">
                    {group.roles.map((role) => (
                      <label key={role} className="builder-color-row">
                        <span>{toColorLabel(role)}</span>
                        <input type="color" value={palettes[mode][role]} onChange={(event) => updateColor(role, event.target.value)} aria-label={toColorLabel(role)} />
                      </label>
                    ))}
                  </div>
                </details>
              ))}
            </div>
          </section>
          <section className="theme-builder-card">
            <header><Download size={18} aria-hidden="true" /><h2>{t('themes.builder.exportCss')}</h2></header>
            <p className="theme-builder-hint">{t('themes.builder.cssTargetHint')}</p>
            <div className="theme-builder-actions">
              <button type="button" className="theme-builder-action" onClick={() => exportCss('light')}>{t('themes.builder.downloadCss', { mode: t('themes.light') })}</button>
              <button type="button" className="theme-builder-action" onClick={() => exportCss('dark')}>{t('themes.builder.downloadCss', { mode: t('themes.dark') })}</button>
            </div>
          </section>
          <section className="theme-builder-card">
            <header><Download size={18} aria-hidden="true" /><h2>{t('themes.builder.somtodayGenerator')}</h2></header>
            <p className="theme-builder-hint">{t('themes.builder.somtodayGeneratorHint')}</p>
            <div className="theme-builder-actions">
              <button type="button" className="theme-builder-action theme-builder-primary" onClick={() => void exportSomtodayModTheme()} disabled={busy}>
                <Download size={16} aria-hidden="true" />
                {t('themes.builder.somtodayGeneratorExport')}
              </button>
            </div>
          </section>
        </div>

        <div className="theme-builder-preview-column">
          <section className="theme-builder-card theme-builder-preview-card">
            <header><Sparkles size={18} aria-hidden="true" /><h2>{t('themes.builder.preview')}</h2></header>
            <div className="theme-mode-tabs" role="group" aria-label={t('themes.builder.mode')}>
              {(['light', 'dark'] as const).map((variant) => (
                <button key={variant} type="button" className={mode === variant ? 'theme-mode-active' : ''} aria-pressed={mode === variant} onClick={() => setMode(variant)}>
                  {t(`themes.${variant}`)}
                </button>
              ))}
            </div>
            <div className="theme-builder-preview" style={previewStyle}>
              <AnimatedBackground
                config={animatedBackground}
                paletteColors={previewPaletteColors}
                lightMode={mode === 'light'}
                preview
              />
              <div className="builder-preview-topbar">
                <strong>KURO</strong><span>{t('themes.builder.previewSchedule')}</span>
              </div>
              <div className="builder-preview-content">
                <div className="builder-preview-heading">
                  <div><small>{t('themes.builder.previewToday')}</small><h3>{t('themes.builder.previewSchedule')}</h3></div>
                  <span>{t(`themes.${mode}`)}</span>
                </div>
                <article className="builder-preview-lesson builder-preview-current">
                  <i />
                  <div><small>08:30 — 09:20</small><strong>{t('themes.previewLesson')}</strong><span>{t('themes.builder.previewRoom')}</span></div>
                  <b>1</b>
                </article>
                <article className="builder-preview-lesson">
                  <i />
                  <div><small>09:30 — 10:20</small><strong>{t('themes.previewNextLesson')}</strong><span>{t('themes.builder.previewRoom')}</span></div>
                  <b>2</b>
                </article>
                <button type="button">{t('themes.builder.previewAction')}</button>
              </div>
            </div>
            {lowContrastCount > 0 && (
              <p className="theme-builder-contrast-warning" role="note">
                {t('themes.builder.contrastWarning', { count: lowContrastCount })}
              </p>
            )}
          </section>
          <p className="theme-builder-credit">{t('themes.builder.credit')}</p>
          {themeAppearanceError && <p className="theme-library-error" role="alert">{t('themes.builder.savedAppearanceError', { error: themeAppearanceError })}</p>}
          <p className="theme-action-feedback" role="status" aria-live="polite">{busy ? t('themes.builder.processing') : feedback}</p>
        </div>
      </div>
    </section>
  )
}
