import { describe, expect, it } from 'vitest'
import { defaultSeedColor, getSeedThemeColors } from './theme'
import { createKuroThemeCss, parseKuroThemeCss, parseKuroThemeDocument, serializeKuroTheme } from './kuroTheme'

const theme = parseKuroThemeDocument({
  format: 'kuro-theme',
  schemaVersion: 1,
  id: 'test-theme',
  name: 'Test Theme',
  author: { name: 'KURO' },
  description: 'Test palette.',
  seedColor: defaultSeedColor,
  palettes: {
    light: getSeedThemeColors(defaultSeedColor, 'light'),
    dark: getSeedThemeColors(defaultSeedColor, 'dark'),
  },
  backgrounds: {
    light: 'data:image/png;base64,AAAA',
    dark: null,
  },
})

describe('KURO theme builder format', () => {
  it('round-trips the versioned editable theme document', () => {
    expect(parseKuroThemeDocument(JSON.parse(serializeKuroTheme(theme)))).toEqual(theme)
  })

  it('rejects unknown color roles, invalid colors, and executable image URLs', () => {
    expect(() => parseKuroThemeDocument({
      ...theme,
      palettes: { ...theme.palettes, light: { ...theme.palettes.light, surprise: '#ffffff' } },
    })).toThrow('each supported Material 3 color role')
    expect(() => parseKuroThemeDocument({
      ...theme,
      palettes: { ...theme.palettes, dark: { ...theme.palettes.dark, primary: 'red' } },
    })).toThrow('must use #RRGGBB')
    expect(() => parseKuroThemeDocument({
      ...theme,
      backgrounds: { ...theme.backgrounds, dark: 'data:image/svg+xml,<svg/>' },
    })).toThrow('PNG, JPEG, or WebP')
  })

  it('exports mode-specific color roles and safe background configuration as CSS', () => {
    expect(createKuroThemeCss(theme, 'light')).toContain('--md-sys-color-primary:')
    expect(createKuroThemeCss(theme, 'light')).toContain('data:image/png;base64,AAAA')
    expect(createKuroThemeCss(theme, 'dark')).toContain('--kuro-background-image: none;')
  })

  it('imports exported light and dark CSS without losing palette roles or image backgrounds', () => {
    const imported = parseKuroThemeCss(
      `${createKuroThemeCss(theme, 'light')}\n${createKuroThemeCss(theme, 'dark')}`,
      { palettes: theme.palettes, backgrounds: { light: null, dark: null } },
    )
    expect(imported.appearance).toEqual({ palettes: theme.palettes, backgrounds: theme.backgrounds })
    expect(imported.importedModes).toEqual(['light', 'dark'])
    expect(imported.importedColorCount).toBe(Object.keys(theme.palettes.light).length * 2)
  })

  it('merges partial imported colors and rejects arbitrary CSS', () => {
    const imported = parseKuroThemeCss(
      ':root { --md-sys-color-primary: #123456; }',
      { palettes: theme.palettes, backgrounds: theme.backgrounds },
    )
    expect(imported.appearance.palettes.light.primary).toBe('#123456')
    expect(imported.appearance.palettes.light.secondary).toBe(theme.palettes.light.secondary)
    expect(imported.appearance.palettes.dark).toEqual(theme.palettes.dark)
    expect(() => parseKuroThemeCss(
      ':root { --md-sys-color-primary: #123456; color: red; }',
      { palettes: theme.palettes, backgrounds: theme.backgrounds },
    )).toThrow('supports only Material 3 color variables')
    expect(() => parseKuroThemeCss(
      '@import url("https://example.com/theme.css");',
      { palettes: theme.palettes, backgrounds: theme.backgrounds },
    )).toThrow('only :root color-variable blocks')
  })
})
