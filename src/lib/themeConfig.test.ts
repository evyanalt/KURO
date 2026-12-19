import { describe, expect, it } from 'vitest'
import { createThemeArchive, parseThemeArchive, parseThemeConfiguration, parseThemePackage } from './themeConfig'

const sampleTheme = {
  config: {
    schemaVersion: 1,
    id: 'sample-theme',
    name: 'Sample Theme',
    author: { name: 'KURO Community' },
    description: 'A test theme package.',
    seedColor: '#4a7a94',
    assets: { target: 'somtoday-mod', light: 'light.css', dark: 'dark.css' },
  },
  css: { light: ':root { color: black; }', dark: ':root { color: white; }' },
}

describe('theme package format', () => {
  it('validates versioned config and normalizes its seed color', () => {
    expect(parseThemeConfiguration(sampleTheme.config).seedColor).toBe('#4A7A94')
    expect(() => parseThemeConfiguration({ ...sampleTheme.config, schemaVersion: 2 }))
      .toThrow('Unsupported or invalid theme schema version')
    expect(() => parseThemeConfiguration({ ...sampleTheme.config, id: '../unsafe' }))
      .toThrow('invalid or unsupported fields')
  })

  it('validates package CSS without executing it', () => {
    expect(parseThemePackage(sampleTheme).css).toEqual(sampleTheme.css)
    expect(() => parseThemePackage({ ...sampleTheme, css: { light: '', dark: 3 } }))
      .toThrow('missing or exceeds')
  })

  it('exports and re-imports the exact portable ZIP structure', async () => {
    const archive = await createThemeArchive(parseThemePackage(sampleTheme))
    await expect(parseThemeArchive(archive)).resolves.toEqual({
      config: { ...sampleTheme.config, seedColor: '#4A7A94' },
      css: sampleTheme.css,
    })
  })

  it('rejects packages containing extra archive entries', async () => {
    const JSZip = (await import('jszip')).default
    const zip = new JSZip()
    zip.file('theme.json', JSON.stringify(sampleTheme.config))
    zip.file('light.css', sampleTheme.css.light)
    zip.file('dark.css', sampleTheme.css.dark)
    zip.file('unexpected.txt', 'no')
    await expect(parseThemeArchive(await zip.generateAsync({ type: 'uint8array' })))
      .rejects.toThrow('only theme.json, light.css, and dark.css')
  })
})
