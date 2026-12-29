import { useMemo, type CSSProperties } from 'react'
import { ArrowLeft, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AnimatedBackground } from '../../components/common/AnimatedBackground'
import { defaultSeedColor, getSeedThemeColors } from '../../lib/theme'
import { animatedBackgroundEffectIds, defaultAnimatedBackground } from '../../lib/kuroTheme'
import { usePreferences } from '../../providers/PreferencesProvider'

const backgroundColorRoles = ['primary', 'secondary', 'tertiary'] as const

export function ThemeBackgroundsPage() {
  const {
    animatedBackground,
    paletteColors,
    resolvedTheme,
    setAnimatedBackground,
    t,
    themeAppearanceError,
  } = usePreferences()
  const customColorsEnabled = Object.values(animatedBackground.colors).some((color) => color !== null)
  const previewStyle = useMemo(() => Object.fromEntries(
    Object.keys(getSeedThemeColors(defaultSeedColor, resolvedTheme))
      .map((role) => [`--builder-${role}`, `var(--md-sys-color-${role})`]),
  ) as CSSProperties, [resolvedTheme])

  function updateBackground<K extends keyof typeof animatedBackground>(
    key: K,
    value: typeof animatedBackground[K],
  ) {
    setAnimatedBackground({ ...animatedBackground, [key]: value })
  }

  function updateColorOverride(enabled: boolean) {
    setAnimatedBackground({
      ...animatedBackground,
      colors: enabled
        ? { ...paletteColors }
        : { primary: null, secondary: null, tertiary: null },
    })
  }

  function updateBackgroundColor(role: typeof backgroundColorRoles[number], value: string) {
    setAnimatedBackground({
      ...animatedBackground,
      colors: { ...animatedBackground.colors, [role]: value.toUpperCase() },
    })
  }

  return (
    <section className="themes-page theme-backgrounds-page">
      <Link className="theme-back-link" to="/themes">
        <ArrowLeft size={17} aria-hidden="true" />
        {t('themes.back')}
      </Link>
      <header className="page-header">
        <div>
          <span className="page-kicker">{t('themes.backgrounds.eyebrow')}</span>
          <h1>{t('themes.backgrounds.title')}</h1>
        </div>
        <span className="header-icon"><Sparkles size={21} aria-hidden="true" /></span>
      </header>
      <p className="page-subtitle">{t('themes.backgrounds.description')}</p>

      <div className="theme-builder-grid">
        <div className="theme-builder-controls">
          <section className="theme-builder-card">
            <header><Sparkles size={18} aria-hidden="true" /><h2>{t('themes.backgrounds.settings')}</h2></header>
            <p className="theme-builder-hint">{t('themes.backgrounds.hint')}</p>
            <div className="theme-builder-fields animated-background-fields">
              <label className="notification-toggle">
                <span>{t('themes.backgrounds.enabled')}</span>
                <input
                  type="checkbox"
                  checked={animatedBackground.enabled}
                  onChange={(event) => updateBackground('enabled', event.target.checked)}
                />
              </label>
              <label className="builder-field">
                <span>{t('themes.backgrounds.effect')}</span>
                <select
                  value={animatedBackground.effect}
                  onChange={(event) => {
                    const effect = animatedBackgroundEffectIds.find((candidate) => candidate === event.target.value)
                    if (effect) updateBackground('effect', effect)
                  }}
                >
                  {animatedBackgroundEffectIds.map((effect) => (
                    <option key={effect} value={effect}>{t(`themes.backgrounds.effect.${effect}`)}</option>
                  ))}
                </select>
              </label>
              <label className="notification-toggle">
                <span>{t('themes.backgrounds.animation')}</span>
                <input
                  type="checkbox"
                  checked={animatedBackground.animationEnabled}
                  onChange={(event) => updateBackground('animationEnabled', event.target.checked)}
                />
              </label>
              <label className="builder-range-field">
                <span>{t('themes.backgrounds.speed')} <b>{Math.round(animatedBackground.speed * 100)}%</b></span>
                <input
                  type="range"
                  min="0.25"
                  max="2"
                  step="0.05"
                  value={animatedBackground.speed}
                  disabled={!animatedBackground.animationEnabled}
                  onChange={(event) => updateBackground('speed', Number(event.target.value))}
                />
              </label>
              <label className="builder-range-field">
                <span>{t('themes.backgrounds.intensity')} <b>{Math.round(animatedBackground.intensity * 100)}%</b></span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={animatedBackground.intensity}
                  onChange={(event) => updateBackground('intensity', Number(event.target.value))}
                />
              </label>
              <label className="builder-range-field">
                <span>{t('themes.backgrounds.opacity')} <b>{Math.round(animatedBackground.opacity * 100)}%</b></span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={animatedBackground.opacity}
                  onChange={(event) => updateBackground('opacity', Number(event.target.value))}
                />
              </label>
            </div>
            <label className="notification-toggle animated-background-color-toggle">
              <span>{t('themes.backgrounds.overrideColors')}</span>
              <input
                type="checkbox"
                checked={customColorsEnabled}
                onChange={(event) => updateColorOverride(event.target.checked)}
              />
            </label>
            {customColorsEnabled && (
              <div className="animated-background-color-controls">
                {backgroundColorRoles.map((role) => (
                  <label key={role} className="builder-color-row">
                    <span>{t(`themes.backgrounds.color.${role}`)}</span>
                    <input
                      type="color"
                      value={animatedBackground.colors[role] ?? paletteColors[role]}
                      onChange={(event) => updateBackgroundColor(role, event.target.value)}
                      aria-label={t(`themes.backgrounds.color.${role}`)}
                    />
                  </label>
                ))}
              </div>
            )}
            <button
              type="button"
              className="theme-builder-action"
              onClick={() => setAnimatedBackground(defaultAnimatedBackground())}
            >
              {t('themes.backgrounds.reset')}
            </button>
          </section>
          <p className="theme-builder-hint">{t('themes.backgrounds.persistHint')}</p>
          {themeAppearanceError && (
            <p className="theme-library-error" role="alert">
              {t('themes.builder.savedAppearanceError', { error: themeAppearanceError })}
            </p>
          )}
        </div>

        <div className="theme-builder-preview-column">
          <section className="theme-builder-card theme-builder-preview-card">
            <header><Sparkles size={18} aria-hidden="true" /><h2>{t('themes.backgrounds.preview')}</h2></header>
            <div className="theme-builder-preview" style={previewStyle}>
              <AnimatedBackground
                config={animatedBackground}
                paletteColors={paletteColors}
                lightMode={resolvedTheme === 'light'}
                preview
              />
              <div className="builder-preview-topbar">
                <strong>KURO</strong><span>{t('themes.builder.previewSchedule')}</span>
              </div>
              <div className="builder-preview-content">
                <div className="builder-preview-heading">
                  <div><small>{t('themes.builder.previewToday')}</small><h3>{t('themes.builder.previewSchedule')}</h3></div>
                  <span>{t(`themes.${resolvedTheme}`)}</span>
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
          </section>
        </div>
      </div>
    </section>
  )
}
