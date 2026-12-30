import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { ArrowDown, ArrowLeft, ArrowUp, Sparkles } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Link } from 'react-router-dom'
import { AnimatedBackground } from '../../components/common/AnimatedBackground'
import { OptionWheel } from '../../components/OptionWheel'
import { SquishSwitch } from '../../components/SquishSwitch'
import { defaultSeedColor, getSeedThemeColors } from '../../lib/theme'
import {
  animatedBackgroundEffectIds,
  defaultAnimatedBackground,
  type AnimatedBackgroundEffect,
} from '../../lib/kuroTheme'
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
  const [selectorVisible, setSelectorVisible] = useState(false)
  const [selectorRevealPending, setSelectorRevealPending] = useState(false)
  const [selectorMode, setSelectorMode] = useState<'wheel' | 'dropdown'>('wheel')
  const [advancedSettingsExpanded, setAdvancedSettingsExpanded] = useState(false)
  const [pendingEffect, setPendingEffect] = useState<AnimatedBackgroundEffect | null>(null)
  const reduceMotion = useReducedMotion()
  const customColorsEnabled = Object.values(animatedBackground.colors).some((color) => color !== null)
  const selectedEffectIndex = animatedBackgroundEffectIds.indexOf(animatedBackground.effect)
  const previewStyle = useMemo(() => Object.fromEntries(
    Object.keys(getSeedThemeColors(defaultSeedColor, resolvedTheme))
      .map((role) => [`--builder-${role}`, `var(--md-sys-color-${role})`]),
  ) as CSSProperties, [resolvedTheme])

  useEffect(() => {
    if (!selectorRevealPending) return
    const timer = window.setTimeout(() => {
      setSelectorVisible(true)
      if (!animatedBackground.enabled) setPendingEffect(animatedBackground.effect)
      setSelectorRevealPending(false)
    }, 280)
    return () => window.clearTimeout(timer)
  }, [animatedBackground.effect, animatedBackground.enabled, selectorRevealPending])

  useEffect(() => {
    if (pendingEffect === null) return
    const timer = window.setTimeout(() => {
      setAnimatedBackground({
        ...animatedBackground,
        effect: pendingEffect,
        enabled: true,
      })
      setPendingEffect(null)
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [animatedBackground, pendingEffect, setAnimatedBackground])

  function updateBackground<K extends keyof typeof animatedBackground>(
    key: K,
    value: typeof animatedBackground[K],
  ) {
    setAnimatedBackground({ ...animatedBackground, [key]: value })
  }

  function hideSelectorAndDisableBackground() {
    setSelectorVisible(false)
    setSelectorRevealPending(false)
    setPendingEffect(null)
    setAnimatedBackground({ ...animatedBackground, enabled: false })
  }

  function queueBackgroundEffect(effect: AnimatedBackgroundEffect) {
    setPendingEffect(effect)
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
            <header className="animated-background-settings-header">
              <div><Sparkles size={18} aria-hidden="true" /><h2>{t('themes.backgrounds.settings')}</h2></div>
              <button
                type="button"
                className="animated-background-settings-toggle"
                aria-expanded={advancedSettingsExpanded}
                aria-label={t(advancedSettingsExpanded
                  ? 'themes.backgrounds.hideSettings'
                  : 'themes.backgrounds.showSettings')}
                onClick={() => setAdvancedSettingsExpanded((expanded) => !expanded)}
              >
                {advancedSettingsExpanded
                  ? <ArrowUp size={17} aria-hidden="true" />
                  : <ArrowDown size={17} aria-hidden="true" />}
              </button>
            </header>
            <AnimatePresence mode="wait" initial={false}>
              {selectorVisible ? (
                <motion.div
                  key="background-selector"
                  className="animated-background-transition"
                  initial={{ opacity: 0, height: 0, y: 10 }}
                  animate={{ opacity: 1, height: 'auto', y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -8 }}
                  transition={{ duration: reduceMotion ? 0 : 0.28, ease: 'easeInOut' }}
                >
                  <div className="animated-background-selector">
                    <AnimatePresence mode="wait" initial={false}>
                      {selectorMode === 'wheel' ? (
                        <motion.div
                          key="wheel"
                          className="animated-background-selector-panel"
                          initial={{ opacity: 0, height: 0, y: 8 }}
                          animate={{ opacity: 1, height: 'auto', y: 0 }}
                          exit={{ opacity: 0, height: 0, y: -8 }}
                          transition={{ duration: reduceMotion ? 0 : 0.24, ease: 'easeInOut' }}
                        >
                          <OptionWheel
                            key={animatedBackground.effect}
                            items={animatedBackgroundEffectIds.map((effect) => t(`themes.backgrounds.effect.${effect}`))}
                            defaultSelected={pendingEffect
                              ? animatedBackgroundEffectIds.indexOf(pendingEffect)
                              : selectedEffectIndex}
                            ariaLabel={t('themes.backgrounds.selector')}
                            className="animated-background-wheel"
                            fontSize={0.78}
                            spacing={2.25}
                            tilt={8}
                            blur={0.4}
                            fade={0.22}
                            inset={12}
                            smoothing={260}
                            activeColor="var(--color-accent-strong)"
                            textColor="var(--color-ink-muted)"
                            onChange={(index) => {
                              const effect = animatedBackgroundEffectIds[index]
                              if (effect) queueBackgroundEffect(effect)
                            }}
                          />
                        </motion.div>
                      ) : (
                        <motion.div
                          key="dropdown"
                          className="animated-background-selector-panel"
                          initial={{ opacity: 0, height: 0, y: 8 }}
                          animate={{ opacity: 1, height: 'auto', y: 0 }}
                          exit={{ opacity: 0, height: 0, y: -8 }}
                          transition={{ duration: reduceMotion ? 0 : 0.24, ease: 'easeInOut' }}
                        >
                          <label className="builder-field animated-background-effect-select">
                            <span>{t('themes.backgrounds.effect')}</span>
                            <select
                              value={pendingEffect ?? animatedBackground.effect}
                              onChange={(event) => {
                                const effect = animatedBackgroundEffectIds.find(
                                  (candidate) => candidate === event.target.value,
                                )
                                if (effect) queueBackgroundEffect(effect)
                              }}
                            >
                              {animatedBackgroundEffectIds.map((effect) => (
                                <option key={effect} value={effect}>
                                  {t(`themes.backgrounds.effect.${effect}`)}
                                </option>
                              ))}
                            </select>
                          </label>
                        </motion.div>
                      )}
                    </AnimatePresence>
                    <div className="animated-background-selector-actions">
                      <button
                        type="button"
                        className="animated-background-disable-selector"
                        onClick={hideSelectorAndDisableBackground}
                      >
                        {t('themes.backgrounds.disableSelector')}
                      </button>
                      <button
                        type="button"
                        className="animated-background-mode-toggle"
                        onClick={() => setSelectorMode((mode) => mode === 'wheel' ? 'dropdown' : 'wheel')}
                      >
                        {t(selectorMode === 'wheel'
                          ? 'themes.backgrounds.useDropdown'
                          : 'themes.backgrounds.useWheel')}
                      </button>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="background-selector-switch"
                  className="animated-background-transition"
                  initial={{ opacity: 0, height: 0, y: -8 }}
                  animate={{ opacity: 1, height: 'auto', y: 0 }}
                  exit={{ opacity: 0, height: 0, y: 8 }}
                  transition={{ duration: reduceMotion ? 0 : 0.22, ease: 'easeInOut' }}
                >
                  <div className="animated-background-show-selector">
                    <span>{t('themes.backgrounds.showSelector')}</span>
                    <SquishSwitch
                      checked={selectorRevealPending}
                      onChange={setSelectorRevealPending}
                      ariaLabel={t('themes.backgrounds.showSelector')}
                      trackColor="var(--color-surface-soft)"
                      trackOnColor="var(--color-accent)"
                      thumbColor="var(--color-ink-muted)"
                      thumbOnColor="var(--color-ink)"
                      width={58}
                      height={32}
                      radius={16}
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            {advancedSettingsExpanded && (
              <>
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
              </>
            )}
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
