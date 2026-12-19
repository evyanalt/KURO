import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { translations, type Language, type TranslationKey } from '../lib/translations'
import { defaultSeedColor, getSeedThemeColors, resolveTheme, type ThemeMode } from '../lib/theme'

export type { ThemeMode } from '../lib/theme'

interface PreferencesContextValue {
  language: Language
  locale: string
  theme: ThemeMode
  seedColor: string
  setLanguage: (language: Language) => void
  setTheme: (theme: ThemeMode) => void
  setSeedColor: (seedColor: string) => void
  t: (key: TranslationKey, values?: Record<string, string | number>) => string
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null)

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

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<Language>(storedLanguage)
  const [theme, setTheme] = useState<ThemeMode>(storedTheme)
  const [seedColor, setSeedColor] = useState(storedSeedColor)
  const locale = language === 'nl' ? 'nl-NL' : 'en-GB'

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
      const root = document.documentElement
      root.dataset.theme = resolvedTheme
      const colors = getSeedThemeColors(seedColor, resolvedTheme)
      Object.entries(colors).forEach(([role, color]) => {
        root.style.setProperty(`--md-sys-color-${role}`, color)
      })
      const surfaceColor = getComputedStyle(document.documentElement)
        .getPropertyValue('--md-sys-color-surface-container-low')
        .trim()
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', surfaceColor)
    }

    applyTheme()
    if (theme !== 'system') return
    colorScheme.addEventListener('change', applyTheme)
    return () => colorScheme.removeEventListener('change', applyTheme)
  }, [seedColor, theme])

  const value = useMemo<PreferencesContextValue>(() => ({
    language,
    locale,
    theme,
    seedColor,
    setLanguage,
    setTheme,
    setSeedColor: (value: string) => {
      if (/^#[\da-f]{6}$/i.test(value)) setSeedColor(value.toLowerCase())
    },
    t: (key, values) => {
      const message: string = translations[language][key]
      return message.replace(/\{(\w+)\}/g, (match, name: string) =>
        String(values?.[name] ?? match),
      )
    },
  }), [language, locale, seedColor, theme])

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}

export function usePreferences() {
  const preferences = useContext(PreferencesContext)
  if (!preferences) {
    throw new Error('usePreferences must be used within PreferencesProvider')
  }
  return preferences
}
