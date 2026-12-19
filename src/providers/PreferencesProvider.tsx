import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { translations, type Language, type TranslationKey } from '../lib/translations'
import { resolveTheme, type ThemeMode } from '../lib/theme'

export type { ThemeMode } from '../lib/theme'

interface PreferencesContextValue {
  language: Language
  locale: string
  theme: ThemeMode
  setLanguage: (language: Language) => void
  setTheme: (theme: ThemeMode) => void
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

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<Language>(storedLanguage)
  const [theme, setTheme] = useState<ThemeMode>(storedTheme)
  const locale = language === 'nl' ? 'nl-NL' : 'en-GB'

  useEffect(() => {
    document.documentElement.lang = language
    document.title = translations[language]['app.title']
    localStorage.setItem('kuro.language', language)
  }, [language])

  useEffect(() => {
    localStorage.setItem('kuro.theme', theme)

    const colorScheme = window.matchMedia('(prefers-color-scheme: dark)')
    const applyTheme = () => {
      document.documentElement.dataset.theme = resolveTheme(theme, colorScheme.matches)
      const surfaceColor = getComputedStyle(document.documentElement)
        .getPropertyValue('--md-sys-color-surface-container-low')
        .trim()
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', surfaceColor)
    }

    applyTheme()
    if (theme !== 'system') return
    colorScheme.addEventListener('change', applyTheme)
    return () => colorScheme.removeEventListener('change', applyTheme)
  }, [theme])

  const value = useMemo<PreferencesContextValue>(() => ({
    language,
    locale,
    theme,
    setLanguage,
    setTheme,
    t: (key, values) => {
      const message: string = translations[language][key]
      return message.replace(/\{(\w+)\}/g, (match, name: string) =>
        String(values?.[name] ?? match),
      )
    },
  }), [language, locale, theme])

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}

export function usePreferences() {
  const preferences = useContext(PreferencesContext)
  if (!preferences) {
    throw new Error('usePreferences must be used within PreferencesProvider')
  }
  return preferences
}
