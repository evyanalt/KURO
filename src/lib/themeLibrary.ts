import nordConfigJson from '../../themes/somtoday/nord/theme.json'
import nordDarkCss from '../../themes/somtoday/nord/dark.css?raw'
import nordLightCss from '../../themes/somtoday/nord/light.css?raw'
import vesperConfigJson from '../../themes/somtoday/vesper/theme.json'
import vesperDarkCss from '../../themes/somtoday/vesper/dark.css?raw'
import vesperLightCss from '../../themes/somtoday/vesper/light.css?raw'
import ayuConfigJson from '../../themes/somtoday/ayu/theme.json'
import ayuDarkCss from '../../themes/somtoday/ayu/dark.css?raw'
import ayuLightCss from '../../themes/somtoday/ayu/light.css?raw'
import catppuccinConfigJson from '../../themes/somtoday/catppuccin-frappe-green/theme.json'
import catppuccinDarkCss from '../../themes/somtoday/catppuccin-frappe-green/dark.css?raw'
import catppuccinLightCss from '../../themes/somtoday/catppuccin-frappe-green/light.css?raw'
import draculaConfigJson from '../../themes/somtoday/dracula/theme.json'
import draculaDarkCss from '../../themes/somtoday/dracula/dark.css?raw'
import draculaLightCss from '../../themes/somtoday/dracula/light.css?raw'
import gruvboxConfigJson from '../../themes/somtoday/gruvbox/theme.json'
import gruvboxDarkCss from '../../themes/somtoday/gruvbox/dark.css?raw'
import gruvboxLightCss from '../../themes/somtoday/gruvbox/light.css?raw'
import kanagawaConfigJson from '../../themes/somtoday/kanagawa/theme.json'
import kanagawaDarkCss from '../../themes/somtoday/kanagawa/dark.css?raw'
import kanagawaLightCss from '../../themes/somtoday/kanagawa/light.css?raw'
import rosePineMoonConfigJson from '../../themes/somtoday/rose-pine-moon/theme.json'
import rosePineMoonDarkCss from '../../themes/somtoday/rose-pine-moon/dark.css?raw'
import rosePineMoonLightCss from '../../themes/somtoday/rose-pine-moon/light.css?raw'
import tokyoNightConfigJson from '../../themes/somtoday/tokyo-night/theme.json'
import tokyoNightDarkCss from '../../themes/somtoday/tokyo-night/dark.css?raw'
import tokyoNightLightCss from '../../themes/somtoday/tokyo-night/light.css?raw'
import tokyoNightMoonConfigJson from '../../themes/somtoday/tokyo-night-moon/theme.json'
import tokyoNightMoonDarkCss from '../../themes/somtoday/tokyo-night-moon/dark.css?raw'
import tokyoNightMoonLightCss from '../../themes/somtoday/tokyo-night-moon/light.css?raw'
import { parseThemeConfiguration, type ThemeConfiguration, type ThemePackage, type ThemeVariant } from './themeConfig'

export type { ThemeVariant } from './themeConfig'

export interface LibraryTheme {
  config: ThemeConfiguration
  descriptionKey?: 'themes.nordDescription' | 'themes.vesperDescription'
  css: Record<ThemeVariant, string>
}

export const themeLibrary: LibraryTheme[] = [
  {
    config: parseThemeConfiguration(ayuConfigJson),
    css: { light: ayuLightCss, dark: ayuDarkCss },
  },
  {
    config: parseThemeConfiguration(catppuccinConfigJson),
    css: { light: catppuccinLightCss, dark: catppuccinDarkCss },
  },
  {
    config: parseThemeConfiguration(draculaConfigJson),
    css: { light: draculaLightCss, dark: draculaDarkCss },
  },
  {
    config: parseThemeConfiguration(gruvboxConfigJson),
    css: { light: gruvboxLightCss, dark: gruvboxDarkCss },
  },
  {
    config: parseThemeConfiguration(kanagawaConfigJson),
    css: { light: kanagawaLightCss, dark: kanagawaDarkCss },
  },
  {
    config: parseThemeConfiguration(nordConfigJson),
    descriptionKey: 'themes.nordDescription',
    css: { light: nordLightCss, dark: nordDarkCss },
  },
  {
    config: parseThemeConfiguration(rosePineMoonConfigJson),
    css: { light: rosePineMoonLightCss, dark: rosePineMoonDarkCss },
  },
  {
    config: parseThemeConfiguration(tokyoNightConfigJson),
    css: { light: tokyoNightLightCss, dark: tokyoNightDarkCss },
  },
  {
    config: parseThemeConfiguration(tokyoNightMoonConfigJson),
    css: { light: tokyoNightMoonLightCss, dark: tokyoNightMoonDarkCss },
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
