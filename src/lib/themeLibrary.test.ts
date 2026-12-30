import { describe, expect, it } from 'vitest'
import { themeLibrary } from './themeLibrary'

describe('Somtoday theme library', () => {
  it('includes every theme family from the Somtoday Themes repository', () => {
    expect(themeLibrary.map((theme) => theme.config.id)).toEqual([
      'ayu',
      'catppuccin-frappe-green',
      'dracula',
      'gruvbox',
      'kanagawa',
      'nord',
      'rose-pine-moon',
      'tokyo-night',
      'tokyo-night-moon',
      'vesper',
    ])
  })

  it('provides light and dark assets for each preset', () => {
    for (const theme of themeLibrary) {
      expect(theme.css).toHaveProperty('light')
      expect(theme.css).toHaveProperty('dark')
      expect(theme.config.assets).toEqual({
        target: 'somtoday-mod',
        light: 'light.css',
        dark: 'dark.css',
      })
    }
  })
})
