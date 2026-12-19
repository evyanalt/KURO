import { defaultSeedColor, getSeedThemeColors, type ResolvedTheme } from './theme'

export type KuroThemePalettes = Record<ResolvedTheme, Record<string, string>>
export type KuroThemeBackgrounds = Record<ResolvedTheme, string | null>

export interface KuroThemeAppearance {
  palettes: KuroThemePalettes
  backgrounds: KuroThemeBackgrounds
}

export interface KuroThemeDocument extends KuroThemeAppearance {
  format: 'kuro-theme'
  schemaVersion: 1
  id: string
  name: string
  author: { name: string }
  description: string
  seedColor: string
}

export interface KuroThemeCssImportResult {
  appearance: KuroThemeAppearance
  importedModes: ResolvedTheme[]
  importedColorCount: number
}

const COLOR_ROLES = Object.keys(getSeedThemeColors(defaultSeedColor, 'light'))
const BACKGROUND_DATA_URL = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/
const MAX_BACKGROUND_LENGTH = 800_000
const MAX_THEME_JSON_LENGTH = 2_000_000

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hasOnlyKeys(value: Record<string, unknown>, keys: string[]) {
  return Object.keys(value).every((key) => keys.includes(key))
}

function parsePalette(value: unknown): Record<string, string> {
  if (!isRecord(value) || !hasOnlyKeys(value, COLOR_ROLES) || COLOR_ROLES.some((role) => !(role in value))) {
    throw new Error('Theme palette must include each supported Material 3 color role.')
  }
  return Object.fromEntries(COLOR_ROLES.map((role) => {
    const color: unknown = value[role]
    if (typeof color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(color)) {
      throw new Error(`Theme color "${role}" must use #RRGGBB format.`)
    }
    return [role, color.toUpperCase()]
  }))
}

function parseBackground(value: unknown): string | null {
  if (value === null) return null
  if (
    typeof value !== 'string'
    || value.length > MAX_BACKGROUND_LENGTH
    || !BACKGROUND_DATA_URL.test(value)
  ) {
    throw new Error('Theme backgrounds must be PNG, JPEG, or WebP data images under the size limit.')
  }
  return value
}

export function parseKuroThemeAppearance(value: unknown): KuroThemeAppearance {
  if (!isRecord(value) || !isRecord(value.palettes) || !isRecord(value.backgrounds)) {
    throw new Error('Theme appearance must include light/dark palettes and backgrounds.')
  }
  if (
    !hasOnlyKeys(value.palettes, ['light', 'dark'])
    || !hasOnlyKeys(value.backgrounds, ['light', 'dark'])
    || !('light' in value.palettes)
    || !('dark' in value.palettes)
    || !('light' in value.backgrounds)
    || !('dark' in value.backgrounds)
  ) {
    throw new Error('Theme appearance must define both light and dark modes.')
  }
  return {
    palettes: {
      light: parsePalette(value.palettes.light),
      dark: parsePalette(value.palettes.dark),
    },
    backgrounds: {
      light: parseBackground(value.backgrounds.light),
      dark: parseBackground(value.backgrounds.dark),
    },
  }
}

export function parseKuroThemeDocument(value: unknown): KuroThemeDocument {
  if (
    !isRecord(value)
    || value.format !== 'kuro-theme'
    || value.schemaVersion !== 1
    || typeof value.id !== 'string'
    || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(value.id)
    || typeof value.name !== 'string'
    || value.name.trim().length === 0
    || value.name.length > 80
    || !isRecord(value.author)
    || typeof value.author.name !== 'string'
    || value.author.name.trim().length === 0
    || value.author.name.length > 80
    || typeof value.description !== 'string'
    || value.description.trim().length === 0
    || value.description.length > 500
    || typeof value.seedColor !== 'string'
    || !/^#[0-9a-fA-F]{6}$/.test(value.seedColor)
    || !hasOnlyKeys(value, [
      'format', 'schemaVersion', 'id', 'name', 'author', 'description',
      'seedColor', 'palettes', 'backgrounds',
    ])
    || !hasOnlyKeys(value.author, ['name'])
  ) {
    throw new Error('Kuro theme configuration contains invalid or unsupported fields.')
  }

  const appearance = parseKuroThemeAppearance(value)
  return {
    format: 'kuro-theme',
    schemaVersion: 1,
    id: value.id,
    name: value.name.trim(),
    author: { name: value.author.name.trim() },
    description: value.description.trim(),
    seedColor: value.seedColor.toUpperCase(),
    ...appearance,
  }
}

export function serializeKuroTheme(theme: KuroThemeDocument): string {
  const parsed = parseKuroThemeDocument(theme)
  const json = JSON.stringify(parsed, null, 2)
  if (json.length > MAX_THEME_JSON_LENGTH) {
    throw new Error('Theme JSON exceeds the supported size limit.')
  }
  return json
}

export function createKuroThemeCss(theme: KuroThemeDocument, mode: ResolvedTheme): string {
  const parsed = parseKuroThemeDocument(theme)
  const variables = Object.entries(parsed.palettes[mode])
    .map(([role, color]) => `  --md-sys-color-${role}: ${color};`)
  const image = parsed.backgrounds[mode] ? `url("${parsed.backgrounds[mode]}")` : 'none'
  variables.push(`  --kuro-background-image: ${image};`)
  return `${mode === 'dark' ? ':root[data-theme="dark"]' : ':root'} {\n${variables.join('\n')}\n}\n`
}

export function parseKuroThemeCss(
  css: string,
  baseAppearance: KuroThemeAppearance,
): KuroThemeCssImportResult {
  if (css.length === 0 || css.length > 1_000_000) {
    throw new Error('KURO CSS is empty or exceeds the supported 1 MB limit.')
  }
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '')
  if (withoutComments.includes('/*') || withoutComments.includes('*/')) {
    throw new Error('KURO CSS contains an unclosed or invalid comment.')
  }

  const blockPattern = /([^{}]+)\{([^{}]*)\}/g
  const blocks = [...withoutComments.matchAll(blockPattern)]
  if (blocks.length === 0 || withoutComments.replace(blockPattern, '').trim() !== '') {
    throw new Error('KURO CSS must contain only :root color-variable blocks.')
  }

  const appearance = parseKuroThemeAppearance(baseAppearance)
  const palettes: KuroThemePalettes = {
    light: { ...appearance.palettes.light },
    dark: { ...appearance.palettes.dark },
  }
  const backgrounds: KuroThemeBackgrounds = { ...appearance.backgrounds }
  const seenModes = new Set<ResolvedTheme>()
  const importedModes: ResolvedTheme[] = []
  let importedColorCount = 0

  for (const block of blocks) {
    const selector = block[1].trim()
    const mode: ResolvedTheme | undefined = selector === ':root'
      ? 'light'
      : /^:root\[\s*data-theme\s*=\s*(?:"dark"|'dark'|dark)\s*\]$/.test(selector)
        ? 'dark'
        : undefined
    if (!mode || seenModes.has(mode)) {
      throw new Error('KURO CSS may contain one :root light block and one :root[data-theme="dark"] block.')
    }

    const declarationPattern = /(--md-sys-color-([a-z-]+)|--kuro-background-image)\s*:\s*(#[0-9a-fA-F]{6}|none|url\("data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}"\))\s*;/g
    const declarations = [...block[2].matchAll(declarationPattern)]
    if (declarations.length === 0 || block[2].replace(declarationPattern, '').trim() !== '') {
      throw new Error('KURO CSS supports only Material 3 color variables and local raster backgrounds.')
    }

    for (const declaration of declarations) {
      const property = declaration[1]
      const value = declaration[3]
      if (property === '--kuro-background-image') {
        backgrounds[mode] = value === 'none' ? null : parseBackground(value.slice(5, -2))
        continue
      }

      const role = declaration[2]
      if (!COLOR_ROLES.includes(role)) throw new Error(`Unknown KURO color role "${role}".`)
      palettes[mode][role] = value.toUpperCase()
      importedColorCount += 1
    }

    seenModes.add(mode)
    importedModes.push(mode)
  }

  return {
    appearance: { palettes, backgrounds },
    importedModes,
    importedColorCount,
  }
}

