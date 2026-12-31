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
  parseAnimatedBackground,
  parseKuroThemeAppearance,
  parseKuroThemeDocument,
  type AnimatedBackgroundConfig,
  type KuroThemeAppearance,
  type KuroThemeDocument,
} from '../lib/kuroTheme'

export type { ThemeMode } from '../lib/theme'

interface PreferencesContextValue {
  language: Language
  locale: string
  theme: ThemeMode
  resolvedTheme: ResolvedTheme
  seedColor: string
  paletteColors: { primary: string; secondary: string; tertiary: string }
  animatedBackground: AnimatedBackgroundConfig
  themeAppearanceError: string | null
  setLanguage: (language: Language) => void
  setTheme: (theme: ThemeMode) => void
  setSeedColor: (seedColor: string) => void
  setAnimatedBackground: (value: AnimatedBackgroundConfig) => void
  applyKuroTheme: (theme: KuroThemeDocument) => void
  t: (key: TranslationKey, values?: Record<string, string | number>) => string
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null)
const defaultBackgroundSettings = defaultAnimatedBackground()

function storedLanguage(): Language {
  return localStorage.getItem('kuro.language') === 'en' ? 'en' : 'nl'
}

function storedTheme(): ThemeMode {
  const stored = localStorage.getItem('kuro.theme')
  return stored === 'dark' || stored === 'system' ? stored : 'light'
}

function storedSeedColor() {
  const stored = localStorage.getItem('kuro.seedColor')
  return stored && /^#[\da-f]{6}$/i.test(stored) ? stored.toLowerCase() : defaultSeedColor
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

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<Language>(storedLanguage)
  const [theme, setTheme] = useState<ThemeMode>(storedTheme)
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(
    () => resolveTheme(theme, window.matchMedia('(prefers-color-scheme: dark)').matches),
  )
  const [seedColor, setSeedColor] = useState(storedSeedColor)
  const [appearanceState, setAppearanceState] = useState(storedThemeAppearance)
  const themeAppearance = appearanceState.appearance
  const animatedBackground = themeAppearance?.animatedBackground ?? defaultBackgroundSettings
  const locale = language === 'nl' ? 'nl-NL' : 'en-GB'
  const paletteColors = useMemo(() => {
    const colors = {
      ...getSeedThemeColors(seedColor, resolvedTheme),
      ...themeAppearance?.palettes[resolvedTheme],
    }
    return {
      primary: colors.primary,
      secondary: colors.secondary,
      tertiary: colors.tertiary,
    }
  }, [resolvedTheme, seedColor, themeAppearance])

  useEffect(() => {
    document.documentElement.lang = language
    document.title = translations[language]['app.title']
    localStorage.setItem('kuro.language', language)
  }, [language])

  useEffect(() => {
    localStorage.setItem('kuro.theme', theme)
    localStorage.setItem('kuro.seedColor', seedColor)

    const colorScheme = window.matchMedia('(prefers-color-scheme: dark)')
    const applyTheme = () => {
      const resolvedTheme = resolveTheme(theme, colorScheme.matches)
      setResolvedTheme(resolvedTheme)
      const root = document.documentElement
      root.dataset.theme = resolvedTheme
      const colors = {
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
  }, [seedColor, theme, themeAppearance])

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
    setAnimatedBackground: (value: AnimatedBackgroundConfig) => {
      const parsed = parseAnimatedBackground(value)
      setAppearanceState((current) => {
        const appearance = current.appearance ?? {
          palettes: {
            light: getSeedThemeColors(seedColor, 'light'),
            dark: getSeedThemeColors(seedColor, 'dark'),
          },
          backgrounds: { light: null, dark: null },
          animatedBackground: defaultAnimatedBackground(),
        }
        return {
          appearance: { ...appearance, animatedBackground: parsed },
          error: null,
        }
      })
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
    t: (key, values) => {
      const message: string = translations[language][key]
      return message.replace(/\{(\w+)\}/g, (match, name: string) =>
        String(values?.[name] ?? match),
      )
    },
  }), [appearanceState.error, animatedBackground, language, locale, paletteColors, resolvedTheme, seedColor, theme])

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}

export function usePreferences() {
  const preferences = useContext(PreferencesContext)
  if (!preferences) {
    throw new Error('usePreferences must be used within PreferencesProvider')
  }
  return preferences
}
