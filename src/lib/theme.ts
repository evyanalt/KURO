import { argbFromHex, hexFromArgb, themeFromSourceColor } from '@material/material-color-utilities'

export type ThemeMode = 'light' | 'dark' | 'system'
export type ResolvedTheme = Exclude<ThemeMode, 'system'>

export const defaultSeedColor = '#6750a4'

export function resolveTheme(theme: ThemeMode, prefersDark: boolean): ResolvedTheme {
  if (theme === 'system') return prefersDark ? 'dark' : 'light'
  return theme
}

function contrastRatio(first: string, second: string) {
  function luminance(hex: string) {
    const channels = hex.match(/[\da-f]{2}/gi)!.map((channel) => Number.parseInt(channel, 16) / 255)
    const linear = channels.map((channel) => (
      channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
    ))
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
  }

  const luminances = [luminance(first), luminance(second)].sort((a, b) => b - a)
  return (luminances[0] + 0.05) / (luminances[1] + 0.05)
}

export function getContrastRatio(first: string, second: string) {
  return contrastRatio(first, second)
}

export function getSeedThemeColors(seed: string, mode: ResolvedTheme): Record<string, string> {
  const theme = themeFromSourceColor(argbFromHex(seed))
  const scheme = theme.schemes[mode].toJSON()
  const isDark = mode === 'dark'
  const roles: Record<string, number> = {
    ...scheme,
    surfaceContainerLowest: theme.palettes.neutral.tone(isDark ? 4 : 100),
    surfaceContainerLow: theme.palettes.neutral.tone(isDark ? 10 : 96),
    surfaceContainer: theme.palettes.neutral.tone(isDark ? 12 : 94),
    surfaceContainerHigh: theme.palettes.neutral.tone(isDark ? 17 : 92),
    surfaceContainerHighest: theme.palettes.neutral.tone(isDark ? 22 : 90),
  }

  return Object.fromEntries(
    Object.entries(roles).map(([role, color]) => [
      role.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`),
      hexFromArgb(color),
    ]),
  )
}
