import { describe, expect, it } from 'vitest'
import { defaultSeedColor, getSeedThemeColors } from './theme'
import { parseThemeArchive, createThemeArchive } from './themeConfig'
import { parseKuroThemeDocument } from './kuroTheme'
import {
  createSomtodayModCss,
  createSomtodayModThemePackage,
  parseSomtodayModThemeCss,
} from './somtodayTheme'

const theme = parseKuroThemeDocument({
  format: 'kuro-theme',
  schemaVersion: 1,
  id: 'm3-export',
  name: 'M3 Export',
  author: { name: 'KURO' },
  description: 'Material 3 palette export.',
  seedColor: defaultSeedColor,
  palettes: {
    light: getSeedThemeColors(defaultSeedColor, 'light'),
    dark: getSeedThemeColors(defaultSeedColor, 'dark'),
  },
  backgrounds: { light: null, dark: null },
})

describe('Somtoday Mod theme generation', () => {
  it('maps editable Material 3 roles to Somtoday Mod tokens for both modes', () => {
    const light = createSomtodayModCss(theme, 'light')
    const dark = createSomtodayModCss(theme, 'dark')
    expect(light).toContain(`--primary: ${theme.palettes.light.primary};`)
    expect(light).toContain(`--success: ${theme.palettes.light.secondary};`)
    expect(light).toContain(`--error: ${theme.palettes.light.error};`)
    expect(light).toContain('--bg-primary-normal:')
    expect(light).toContain('--fg-on-negative-normal:')
    expect(light).toContain('--border-neutral-weak:')
    expect(light).toContain('--font-family-content:')
    expect(light).toContain('--body-content-regular:')
    expect(dark).toContain(`--background: ${theme.palettes.dark.background};`)
    expect(dark).not.toBe(light)
  })

  it('exports a versioned Somtoday ZIP that round-trips with both generated CSS files', async () => {
    const themePackage = createSomtodayModThemePackage(theme)
    const archive = await createThemeArchive(themePackage)
    await expect(parseThemeArchive(archive)).resolves.toEqual(themePackage)
    expect(themePackage.config.assets).toEqual({
      target: 'somtoday-mod',
      light: 'light.css',
      dark: 'dark.css',
    })
  })

  it('imports standalone Somtoday Mod CSS into a KURO palette', () => {
    const imported = parseSomtodayModThemeCss(
      ':root { --primary: #123456; --background: #101010; --surface: #202020; --text: #FEFEFE; --success: #22AA66; --error: #AA2222; }',
      'dark',
      {
        palettes: theme.palettes,
        backgrounds: theme.backgrounds,
        animatedBackground: theme.animatedBackground,
      },
    )
    expect(imported.appearance.palettes.dark.primary).toBe('#123456')
    expect(imported.appearance.palettes.dark.background).toBe('#101010')
    expect(imported.appearance.palettes.dark.secondary).toBe('#22AA66')
    expect(imported.appearance.palettes.dark.error).toBe('#AA2222')
    expect(imported.importedModes).toEqual(['dark'])
  })
})
