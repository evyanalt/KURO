import { describe, expect, it } from 'vitest'
import { getContrastRatio, getSeedThemeColors, resolveTheme } from './theme'

describe('theme resolution', () => {
  it('follows the system preference when system mode is selected', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
  })

  it('keeps explicit light and dark selections independent of the system', () => {
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })

  it('generates a complete Material 3 color scheme with accessible accent contrast', () => {
    for (const mode of ['light', 'dark'] as const) {
      for (const seed of ['#ffcc00', '#20a4a8', '#402060']) {
        const colors = getSeedThemeColors(seed, mode)
        expect(colors.primary).toMatch(/^#[\da-f]{6}$/i)
        expect(colors['surface-container-low']).toMatch(/^#[\da-f]{6}$/i)
        expect(colors.tertiary).toMatch(/^#[\da-f]{6}$/i)
        expect(colors.error).toMatch(/^#[\da-f]{6}$/i)
        expect(getContrastRatio(colors.primary, colors['on-primary'])).toBeGreaterThanOrEqual(4.5)
        expect(getContrastRatio(colors['primary-container'], colors['on-primary-container']))
          .toBeGreaterThanOrEqual(4.5)
      }
    }
  })
})
