import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { translations, type Language, type TranslationKey } from '../lib/translations'
import {
  defaultSeedColor,
  getSeedThemeColors,
  resolveTheme,
  type ResolvedTheme,
  type ThemeMode,
} from '../lib/theme'
import {
  defaultAnimatedBackground,
  defaultAppAnimatedBackground,
  parseAnimatedBackground,
  parseKuroThemeAppearance,
  parseKuroThemeDocument,
  type AnimatedBackgroundConfig,
  type KuroThemeAppearance,
  type KuroThemeDocument,
} from '../lib/kuroTheme'
import {
  isAndroidNative,
  somtodayBridge,
  systemThemeBridge,
  type NativeSystemColorPalettes,
} from './capacitor/SomtodayBridge'

export type { ThemeMode } from '../lib/theme'

interface PreferencesContextValue {
  language: Language
  locale: string
  theme: ThemeMode
  resolvedTheme: ResolvedTheme
  seedColor: string
  systemColors: boolean
  systemColorsAvailable: boolean | null
  systemColorsError: string | null
  paletteColors: { primary: string; onPrimary: string; secondary: string; tertiary: string }
  animatedBackground: AnimatedBackgroundConfig
  themeAppearanceError: string | null
  setLanguage: (language: Language) => void
  setTheme: (theme: ThemeMode) => void
  setSeedColor: (seedColor: string) => void
  setSystemColors: (enabled: boolean) => void
  setAnimatedBackground: (value: AnimatedBackgroundConfig) => void
  persistAnimatedBackground: (value: AnimatedBackgroundConfig) => void
  applyKuroTheme: (theme: KuroThemeDocument) => void
  resetAppearance: () => void
  t: (key: TranslationKey, values?: Record<string, string | number>) => string
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null)
const defaultBackgroundSettings = defaultAppAnimatedBackground()

function storedLanguage(): Language {
  return localStorage.getItem('kuro.language') === 'en' ? 'en' : 'nl'
}

function storedTheme(): ThemeMode {
  const stored = localStorage.getItem('kuro.theme')
  return stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'system'
}

function storedSeedColor() {
  const stored = localStorage.getItem('kuro.seedColor')
  return stored && /^#[\da-f]{6}$/i.test(stored) ? stored.toLowerCase() : defaultSeedColor
}

function storedSystemColors() {
  return localStorage.getItem('kuro.systemColors') === 'true'
}

function storedThemeAppearance(): { appearance: KuroThemeAppearance | null; error: string | null } {
  const stored = localStorage.getItem('kuro.themeAppearance')
  if (!stored) return { appearance: null, error: null }
  try {
    return { appearance: parseKuroThemeAppearance(JSON.parse(stored)), error: null }
  } catch (error) {
    return {
      appearance: null,
      error: error instanceof Error ? error.message : 'Saved theme appearance is invalid.',
    }
  }
}

function appearanceWithAnimatedBackground(
  appearance: KuroThemeAppearance | null,
  seedColor: string,
  animatedBackground: AnimatedBackgroundConfig,
): KuroThemeAppearance {
  const current = appearance ?? {
    palettes: {
      light: getSeedThemeColors(seedColor, 'light'),
      dark: getSeedThemeColors(seedColor, 'dark'),
    },
    backgrounds: { light: null, dark: null },
    animatedBackground: defaultAnimatedBackground(),
  }
  return { ...current, animatedBackground }
}

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<Language>(storedLanguage)
  const [theme, setTheme] = useState<ThemeMode>(storedTheme)
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(
    () => resolveTheme(theme, window.matchMedia('(prefers-color-scheme: dark)').matches),
  )
  const [seedColor, setSeedColor] = useState(storedSeedColor)
  const [systemColors, setSystemColors] = useState(storedSystemColors)
  const [systemColorPalettes, setSystemColorPalettes] = useState<NativeSystemColorPalettes | null>(null)
  const [systemColorsAvailable, setSystemColorsAvailable] = useState<boolean | null>(null)
  const [systemColorsError, setSystemColorsError] = useState<string | null>(null)
  const [appearanceState, setAppearanceState] = useState(storedThemeAppearance)
  const themeAppearance = appearanceState.appearance
  const animatedBackground = themeAppearance?.animatedBackground ?? defaultBackgroundSettings
  const locale = language === 'nl' ? 'nl-NL' : 'en-GB'
  const paletteColors = useMemo(() => {
    if (systemColors) {
      const palette = systemColorPalettes?.[resolvedTheme]
      const colors = palette ?? getSeedThemeColors(seedColor, resolvedTheme)
      return {
        primary: colors.primary,
        onPrimary: colors['on-primary'],
        secondary: colors.secondary,
        tertiary: colors.tertiary,
      }
    }
    const colors = {
      ...getSeedThemeColors(seedColor, resolvedTheme),
      ...themeAppearance?.palettes[resolvedTheme],
    }
    return {
      primary: colors.primary,
      onPrimary: colors['on-primary'],
      secondary: colors.secondary,
      tertiary: colors.tertiary,
    }
  }, [resolvedTheme, seedColor, systemColorPalettes, systemColors, themeAppearance])

  useEffect(() => {
    if (!isAndroidNative()) return
    void somtodayBridge.setWearColors(paletteColors).catch((error) => {
      console.error('Unable to sync KURO colors to Wear OS.', error)
    })
  }, [paletteColors])

  useEffect(() => {
    document.documentElement.lang = language
    document.title = translations[language]['app.title']
    localStorage.setItem('kuro.language', language)
  }, [language])

  useEffect(() => {
    localStorage.setItem('kuro.theme', theme)
    localStorage.setItem('kuro.seedColor', seedColor)
    localStorage.setItem('kuro.systemColors', String(systemColors))

    const colorScheme = window.matchMedia('(prefers-color-scheme: dark)')
    const applyTheme = () => {
      const resolvedTheme = resolveTheme(theme, colorScheme.matches)
      setResolvedTheme(resolvedTheme)
      const root = document.documentElement
      root.dataset.theme = resolvedTheme
      const colors = systemColors
        ? systemColorPalettes?.[resolvedTheme] ?? getSeedThemeColors(seedColor, resolvedTheme)
        : {
            ...getSeedThemeColors(seedColor, resolvedTheme),
            ...themeAppearance?.palettes[resolvedTheme],
          }
      Object.entries(colors).forEach(([role, color]) => {
        root.style.setProperty(`--md-sys-color-${role}`, color)
      })
      const background = themeAppearance?.backgrounds[resolvedTheme]
      root.style.setProperty('--kuro-background-image', background ? `url("${background}")` : 'none')
      const surfaceColor = getComputedStyle(document.documentElement)
        .getPropertyValue('--md-sys-color-surface-container-low')
        .trim()
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', surfaceColor)
    }

    applyTheme()
    if (theme !== 'system') return
    colorScheme.addEventListener('change', applyTheme)
    return () => colorScheme.removeEventListener('change', applyTheme)
  }, [seedColor, systemColorPalettes, systemColors, theme, themeAppearance])

  useEffect(() => {
    if (!systemColors || !isAndroidNative()) {
      setSystemColorPalettes(null)
      setSystemColorsAvailable(null)
      setSystemColorsError(null)
      return
    }
    let active = true
    const loadSystemColors = async () => {
      try {
        const result = await systemThemeBridge.getColorSchemes()
        if (!active) return
        setSystemColorsAvailable(result.available)
        setSystemColorPalettes(result.available ? result.palettes ?? null : null)
        setSystemColorsError(null)
      } catch (error) {
        if (!active) return
        setSystemColorsAvailable(false)
        setSystemColorPalettes(null)
        setSystemColorsError(error instanceof Error ? error.message : 'System colors could not be loaded.')
      }
    }
    const refresh = () => void loadSystemColors()
    window.addEventListener('kuro-native-theme-refresh', refresh)
    refresh()
    return () => {
      active = false
      window.removeEventListener('kuro-native-theme-refresh', refresh)
    }
  }, [systemColors])

  useEffect(() => {
    if (themeAppearance) {
      localStorage.setItem('kuro.themeAppearance', JSON.stringify(themeAppearance))
    } else {
      localStorage.removeItem('kuro.themeAppearance')
    }
  }, [themeAppearance])


  const value = useMemo<PreferencesContextValue>(() => ({
    language,
    locale,
    theme,
    resolvedTheme,
    seedColor,
    systemColors,
    systemColorsAvailable,
    systemColorsError,
    paletteColors,
    animatedBackground,
    themeAppearanceError: appearanceState.error,
    setLanguage,
    setTheme,
    setSeedColor: (value: string) => {
      if (/^#[\da-f]{6}$/i.test(value)) {
        setSeedColor(value.toLowerCase())
        setAppearanceState((current) => ({
          appearance: current.appearance
            ? {
                palettes: {
                  light: getSeedThemeColors(value, 'light'),
                  dark: getSeedThemeColors(value, 'dark'),
                },
                backgrounds: { light: null, dark: null },
                animatedBackground: current.appearance.animatedBackground,
              }
            : null,
          error: null,
        }))
      }
    },
    setSystemColors,
    setAnimatedBackground: (value: AnimatedBackgroundConfig) => {
      const parsed = parseAnimatedBackground(value)
      setAppearanceState((current) => {
        return {
          appearance: appearanceWithAnimatedBackground(current.appearance, seedColor, parsed),
          error: null,
        }
      })
    },
    persistAnimatedBackground: (value: AnimatedBackgroundConfig) => {
      const nextAppearance = appearanceWithAnimatedBackground(
        appearanceState.appearance,
        seedColor,
        parseAnimatedBackground(value),
      )
      localStorage.setItem('kuro.themeAppearance', JSON.stringify(nextAppearance))
      setAppearanceState({ appearance: nextAppearance, error: null })
    },
    applyKuroTheme: (value: KuroThemeDocument) => {
      const parsed = parseKuroThemeDocument(value)
      setSeedColor(parsed.seedColor.toLowerCase())
      setAppearanceState({
        appearance: {
          palettes: parsed.palettes,
          backgrounds: parsed.backgrounds,
          animatedBackground: parsed.animatedBackground,
        },
        error: null,
      })
    },
    resetAppearance: () => {
      setTheme('system')
      setSeedColor(defaultSeedColor)
      setSystemColors(false)
      setAppearanceState({ appearance: null, error: null })
    },
    t: (key, values) => {
      const message: string = translations[language][key]
      return message.replace(/\{(\w+)\}/g, (match, name: string) =>
        String(values?.[name] ?? match),
      )
    },
  }), [appearanceState, animatedBackground, language, locale, paletteColors, resolvedTheme, seedColor, systemColors, systemColorsAvailable, systemColorsError, theme])

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}

export function usePreferences() {
  const preferences = useContext(PreferencesContext)
  if (!preferences) {
    throw new Error('usePreferences must be used within PreferencesProvider')
  }
  return preferences
}
