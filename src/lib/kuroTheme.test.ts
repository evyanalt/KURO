import { describe, expect, it, vi } from 'vitest'
import { defaultSeedColor, getSeedThemeColors } from './theme'
import {
  createKuroThemeCss,
  animatedBackgroundEffectIds,
  defaultAnimatedBackground,
  defaultAppAnimatedBackground,
  parseAnimatedBackground,
  parseKuroThemeCss,
  parseKuroThemeDocument,
  serializeKuroTheme,
} from './kuroTheme'

const theme = parseKuroThemeDocument({
  format: 'kuro-theme',
  schemaVersion: 2,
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
  animatedBackground: {
    ...defaultAnimatedBackground(),
    enabled: true,
    effect: 'particles',
    animationEnabled: false,
    speed: 1.4,
    intensity: 0.8,
    opacity: 0.35,
    colors: { primary: '#123456', secondary: null, tertiary: '#abcdef' },
  },
})

describe('KURO theme builder format', () => {
  it('round-trips the versioned editable theme document', () => {
    expect(parseKuroThemeDocument(JSON.parse(serializeKuroTheme(theme)))).toEqual(theme)
  })

  it('migrates version 1 application themes with animated backgrounds disabled', () => {
    const legacy = Object.fromEntries(
      Object.entries(theme).filter(([key]) => key !== 'animatedBackground'),
    )
    const migrated = parseKuroThemeDocument({ ...legacy, schemaVersion: 1 })

    expect(migrated.schemaVersion).toBe(2)
    expect(migrated.animatedBackground).toEqual(defaultAnimatedBackground())
    expect(parseKuroThemeDocument(JSON.parse(serializeKuroTheme(migrated)))).toEqual(migrated)
  })

  it('falls back to the disabled default for unsupported or invalid background configuration', () => {
    expect(parseAnimatedBackground({
      ...theme.animatedBackground,
      effect: 'unsupported-effect',
    })).toEqual(defaultAnimatedBackground())
    for (const effect of ['aurora', 'liquid-ether', 'gradient-waves']) {
      expect(parseAnimatedBackground({
        ...theme.animatedBackground,
        effect,
      })).toEqual(defaultAnimatedBackground())
    }
    expect(parseAnimatedBackground({
      ...theme.animatedBackground,
      speed: 20,
    })).toEqual(defaultAnimatedBackground())
    expect(parseKuroThemeDocument({
      ...theme,
      animatedBackground: { ...theme.animatedBackground, effect: 'unsupported-effect' },
    }).animatedBackground).toEqual(defaultAnimatedBackground())
    const missingConfiguration = Object.fromEntries(
      Object.entries(theme).filter(([key]) => key !== 'animatedBackground'),
    )
    expect(parseKuroThemeDocument({ ...missingConfiguration, schemaVersion: 2 }).animatedBackground)
      .toEqual(defaultAnimatedBackground())
  })

  it('uses the Vesper palette seed and a random supported background by default', () => {
    expect(defaultSeedColor).toBe('#ffc799')
    const random = vi.spyOn(Math, 'random')
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0.999)
    expect(defaultAppAnimatedBackground()).toMatchObject({
      enabled: true,
      effect: animatedBackgroundEffectIds[0],
    })
    expect(defaultAppAnimatedBackground().effect).toBe(animatedBackgroundEffectIds.at(-1))
    random.mockRestore()
  })

  it('round-trips each supported React Bits effect', () => {
    for (const effect of [
      'ascii-gradient', 'color-bends', 'scanner', 'side-rays',
      'aero-shards', 'antigravity', 'crt-warp', 'dither',
      'faulty-terminal', 'line-waves', 'neon-glyphs', 'particle-rays',
      'plasma', 'plasma-wave', 'topography',
      'acid-squares', 'balatro', 'dot-grid', 'floating-lines',
      'flux-lines', 'galaxy', 'ghost-fibers', 'gradient-blinds',
      'heatwave', 'iridescence', 'letter-glitch', 'light-tunnel',
      'lightfall', 'line-spiral', 'liquid-chrome', 'magnet-lines',
      'molten-metal', 'pattern-waves', 'sliced-waves',
    ] as const) {
      const withEffect = parseKuroThemeDocument({
        ...theme,
        animatedBackground: {
          ...theme.animatedBackground,
          effect,
        },
      })
      expect(parseKuroThemeDocument(JSON.parse(serializeKuroTheme(withEffect))).animatedBackground.effect)
        .toBe(effect)
      expect(parseAnimatedBackground({
        ...theme.animatedBackground,
        effect,
      }).effect).toBe(effect)
    }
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
      {
        palettes: theme.palettes,
        backgrounds: { light: null, dark: null },
        animatedBackground: theme.animatedBackground,
      },
    )
    expect(imported.appearance).toEqual({
      palettes: theme.palettes,
      backgrounds: theme.backgrounds,
      animatedBackground: theme.animatedBackground,
    })
    expect(imported.importedModes).toEqual(['light', 'dark'])
    expect(imported.importedColorCount).toBe(Object.keys(theme.palettes.light).length * 2)
  })

  it('merges partial imported colors and rejects arbitrary CSS', () => {
    const imported = parseKuroThemeCss(
      ':root { --md-sys-color-primary: #123456; }',
      { palettes: theme.palettes, backgrounds: theme.backgrounds, animatedBackground: theme.animatedBackground },
    )
    expect(imported.appearance.palettes.light.primary).toBe('#123456')
    expect(imported.appearance.palettes.light.secondary).toBe(theme.palettes.light.secondary)
    expect(imported.appearance.palettes.dark).toEqual(theme.palettes.dark)
    expect(() => parseKuroThemeCss(
      ':root { --md-sys-color-primary: #123456; color: red; }',
      { palettes: theme.palettes, backgrounds: theme.backgrounds, animatedBackground: theme.animatedBackground },
    )).toThrow('supports only Material 3 color variables')
    expect(() => parseKuroThemeCss(
      '@import url("https://example.com/theme.css");',
      { palettes: theme.palettes, backgrounds: theme.backgrounds, animatedBackground: theme.animatedBackground },
    )).toThrow('only :root color-variable blocks')
  })
})
