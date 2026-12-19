import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { themeLibrary, themePackageToLibraryTheme, type LibraryTheme } from '../lib/themeLibrary'
import { parseThemePackage, type ThemePackage } from '../lib/themeConfig'

const STORAGE_KEY = 'kuro.importedThemes'

interface ThemeLibraryContextValue {
  importedThemes: LibraryTheme[]
  storageError: string | null
  getTheme: (id: string | undefined) => LibraryTheme | undefined
  importTheme: (value: ThemePackage) => void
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

export function ThemeLibraryProvider({ children }: { children: ReactNode }) {
  const [storedState, setStoredState] = useState(readStoredThemes)
  const themesRef = useRef(storedState.themes)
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

  const value = useMemo(() => ({
    importedThemes,
    storageError: storedState.error,
    getTheme,
    importTheme,
  }), [getTheme, importTheme, importedThemes, storedState.error])

  return <ThemeLibraryContext.Provider value={value}>{children}</ThemeLibraryContext.Provider>
}

export function useThemeLibrary() {
  const value = useContext(ThemeLibraryContext)
  if (!value) throw new Error('useThemeLibrary must be used within ThemeLibraryProvider.')
  return value
}
