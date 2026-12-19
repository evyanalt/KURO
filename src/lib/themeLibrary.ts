import nordDarkCss from '../../themes/somtoday/nord/dark.css?raw'
import nordLightCss from '../../themes/somtoday/nord/light.css?raw'
import vesperDarkCss from '../../themes/somtoday/vesper/dark.css?raw'
import vesperLightCss from '../../themes/somtoday/vesper/light.css?raw'

export type ThemeVariant = 'light' | 'dark'

export interface LibraryTheme {
  id: string
  name: string
  author: string
  descriptionKey: 'themes.nordDescription' | 'themes.vesperDescription'
  lightAccent: string
  darkAccent: string
  css: Record<ThemeVariant, string>
}

export const themeLibrary: LibraryTheme[] = [
  {
    id: 'nord',
    name: 'Nord',
    author: 'Evyan',
    descriptionKey: 'themes.nordDescription',
    lightAccent: '#4A7A94',
    darkAccent: '#83C2DE',
    css: { light: nordLightCss, dark: nordDarkCss },
  },
  {
    id: 'vesper',
    name: 'Vesper',
    author: 'Evyan',
    descriptionKey: 'themes.vesperDescription',
    lightAccent: '#E37B22',
    darkAccent: '#FFC799',
    css: { light: vesperLightCss, dark: vesperDarkCss },
  },
]

export function getLibraryTheme(id: string | undefined) {
  return themeLibrary.find((theme) => theme.id === id)
}
