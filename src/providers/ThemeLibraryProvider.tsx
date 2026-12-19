import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { themeLibrary, themePackageToLibraryTheme, type LibraryTheme } from '../lib/themeLibrary'
import { parseThemePackage, type ThemePackage } from '../lib/themeConfig'
import { parseKuroThemeDocument, type KuroThemeDocument } from '../lib/kuroTheme'

const STORAGE_KEY = 'kuro.importedThemes'
const KURO_THEME_STORAGE_KEY = 'kuro.customThemes'

interface ThemeLibraryContextValue {
  importedThemes: LibraryTheme[]
  storageError: string | null
  customKuroThemes: KuroThemeDocument[]
  kuroThemeStorageError: string | null
  getTheme: (id: string | undefined) => LibraryTheme | undefined
  getKuroTheme: (id: string | undefined) => KuroThemeDocument | undefined
  importTheme: (value: ThemePackage) => void
  deleteTheme: (id: string) => void
  saveKuroTheme: (value: KuroThemeDocument) => void
  importKuroTheme: (value: KuroThemeDocument) => void
  deleteKuroTheme: (id: string) => void
}

const ThemeLibraryContext = createContext<ThemeLibraryContextValue | null>(null)

function readStoredThemes(): { themes: ThemePackage[]; error: string | null } {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (!stored) return { themes: [], error: null }
    const value: unknown = JSON.parse(stored)
    if (!Array.isArray(value)) throw new Error('Stored themes must be a list.')
    const themes = value.map(parseThemePackage)
    const ids = themes.map((theme) => theme.config.id)
    if (new Set(ids).size !== ids.length || ids.some((id) => themeLibrary.some((theme) => theme.config.id === id))) {
      throw new Error('Stored themes contain duplicate IDs.')
    }
    return { themes, error: null }
  } catch (error) {
    return {
      themes: [],
      error: error instanceof Error ? error.message : 'Stored themes could not be loaded.',
    }
  }
}

function readStoredKuroThemes(): { themes: KuroThemeDocument[]; error: string | null } {
  try {
    const stored = window.localStorage.getItem(KURO_THEME_STORAGE_KEY)
    if (!stored) return { themes: [], error: null }
    const value: unknown = JSON.parse(stored)
    if (!Array.isArray(value)) throw new Error('Stored KURO themes must be a list.')
    const themes = value.map(parseKuroThemeDocument)
    const ids = themes.map((theme) => theme.id)
    if (new Set(ids).size !== ids.length) throw new Error('Stored KURO themes contain duplicate IDs.')
    return { themes, error: null }
  } catch (error) {
    return {
      themes: [],
      error: error instanceof Error ? error.message : 'Saved KURO themes could not be loaded.',
    }
  }
}

export function ThemeLibraryProvider({ children }: { children: ReactNode }) {
  const [storedState, setStoredState] = useState(readStoredThemes)
  const [kuroStoredState, setKuroStoredState] = useState(readStoredKuroThemes)
  const themesRef = useRef(storedState.themes)
  const kuroThemesRef = useRef(kuroStoredState.themes)
  const importedThemes = useMemo(
    () => storedState.themes.map(themePackageToLibraryTheme),
    [storedState.themes],
  )

  const getTheme = useCallback((id: string | undefined) => {
    if (!id) return undefined
    return importedThemes.find((theme) => theme.config.id === id)
      ?? themeLibrary.find((theme) => theme.config.id === id)
  }, [importedThemes])

  const importTheme = useCallback((value: ThemePackage) => {
    const theme = parseThemePackage(value)
    const id = theme.config.id
    if (themeLibrary.some((entry) => entry.config.id === id) || themesRef.current.some((entry) => entry.config.id === id)) {
      throw new Error(`A theme with the ID "${id}" already exists.`)
    }
    const themes = [...themesRef.current, theme]
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(themes))
    themesRef.current = themes
    setStoredState({ themes, error: null })
  }, [])

  const deleteTheme = useCallback((id: string) => {
    const themes = themesRef.current.filter((theme) => theme.config.id !== id)
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(themes))
    themesRef.current = themes
    setStoredState({ themes, error: null })
  }, [])

  const getKuroTheme = useCallback((id: string | undefined) => {
    if (!id) return undefined
    return kuroStoredState.themes.find((theme) => theme.id === id)
  }, [kuroStoredState.themes])

  const saveKuroTheme = useCallback((value: KuroThemeDocument) => {
    const theme = parseKuroThemeDocument(value)
    const index = kuroThemesRef.current.findIndex((entry) => entry.id === theme.id)
    const themes = index < 0
      ? [...kuroThemesRef.current, theme]
      : kuroThemesRef.current.map((entry) => entry.id === theme.id ? theme : entry)
    window.localStorage.setItem(KURO_THEME_STORAGE_KEY, JSON.stringify(themes))
    kuroThemesRef.current = themes
    setKuroStoredState({ themes, error: null })
  }, [])

  const importKuroTheme = useCallback((value: KuroThemeDocument) => {
    const theme = parseKuroThemeDocument(value)
    if (kuroThemesRef.current.some((entry) => entry.id === theme.id)) {
      throw new Error(`A saved KURO theme with ID "${theme.id}" already exists.`)
    }
    saveKuroTheme(theme)
  }, [saveKuroTheme])

  const deleteKuroTheme = useCallback((id: string) => {
    const themes = kuroThemesRef.current.filter((theme) => theme.id !== id)
    window.localStorage.setItem(KURO_THEME_STORAGE_KEY, JSON.stringify(themes))
    kuroThemesRef.current = themes
    setKuroStoredState({ themes, error: null })
  }, [])

  const value = useMemo(() => ({
    importedThemes,
    storageError: storedState.error,
    customKuroThemes: kuroStoredState.themes,
    kuroThemeStorageError: kuroStoredState.error,
    getTheme,
    getKuroTheme,
    importTheme,
    deleteTheme,
    saveKuroTheme,
    importKuroTheme,
    deleteKuroTheme,
  }), [
    deleteKuroTheme,
    deleteTheme,
    getKuroTheme,
    getTheme,
    importKuroTheme,
    importTheme,
    importedThemes,
    kuroStoredState.error,
    kuroStoredState.themes,
    saveKuroTheme,
    storedState.error,
  ])

  return <ThemeLibraryContext.Provider value={value}>{children}</ThemeLibraryContext.Provider>
}

export function useThemeLibrary() {
  const value = useContext(ThemeLibraryContext)
  if (!value) throw new Error('useThemeLibrary must be used within ThemeLibraryProvider.')
  return value
}
