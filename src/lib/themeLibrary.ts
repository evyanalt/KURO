import nordConfigJson from '../../themes/somtoday/nord/theme.json'
import nordDarkCss from '../../themes/somtoday/nord/dark.css?raw'
import nordLightCss from '../../themes/somtoday/nord/light.css?raw'
import vesperConfigJson from '../../themes/somtoday/vesper/theme.json'
import vesperDarkCss from '../../themes/somtoday/vesper/dark.css?raw'
import vesperLightCss from '../../themes/somtoday/vesper/light.css?raw'
import { parseThemeConfiguration, type ThemeConfiguration, type ThemePackage, type ThemeVariant } from './themeConfig'

export type { ThemeVariant } from './themeConfig'

export interface LibraryTheme {
  config: ThemeConfiguration
  descriptionKey?: 'themes.nordDescription' | 'themes.vesperDescription'
  css: Record<ThemeVariant, string>
}

export const themeLibrary: LibraryTheme[] = [
  {
    config: parseThemeConfiguration(nordConfigJson),
    descriptionKey: 'themes.nordDescription',
    css: { light: nordLightCss, dark: nordDarkCss },
  },
  {
    config: parseThemeConfiguration(vesperConfigJson),
    descriptionKey: 'themes.vesperDescription',
    css: { light: vesperLightCss, dark: vesperDarkCss },
  },
]

export function themePackageToLibraryTheme(theme: ThemePackage): LibraryTheme {
  return { config: theme.config, css: theme.css }
}

export function libraryThemeToPackage(theme: LibraryTheme): ThemePackage {
  return { config: theme.config, css: theme.css }
}

export function getLibraryTheme(id: string | undefined) {
  return themeLibrary.find((theme) => theme.config.id === id)
}
