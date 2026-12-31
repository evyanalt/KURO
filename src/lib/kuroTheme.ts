import { defaultSeedColor, getSeedThemeColors, type ResolvedTheme } from './theme'

export type KuroThemePalettes = Record<ResolvedTheme, Record<string, string>>
export type KuroThemeBackgrounds = Record<ResolvedTheme, string | null>

export const animatedBackgroundEffectIds = [
  'silk',
  'particles',
  'ascii-gradient',
  'color-bends',
  'scanner',
  'side-rays',
  'aero-shards',
  'antigravity',
  'crt-warp',
  'dither',
  'faulty-terminal',
  'line-waves',
  'neon-glyphs',
  'particle-rays',
  'plasma',
  'plasma-wave',
  'topography',
  'acid-squares',
  'balatro',
  'dot-grid',
  'floating-lines',
  'flux-lines',
  'galaxy',
  'ghost-fibers',
  'gradient-blinds',
  'heatwave',
  'iridescence',
  'letter-glitch',
  'light-tunnel',
  'lightfall',
  'line-spiral',
  'liquid-chrome',
  'magnet-lines',
  'molten-metal',
  'pattern-waves',
  'sliced-waves',
] as const

export type AnimatedBackgroundEffect = typeof animatedBackgroundEffectIds[number]

export interface AnimatedBackgroundConfig {
  enabled: boolean
  effect: AnimatedBackgroundEffect
  animationEnabled: boolean
  speed: number
  intensity: number
  opacity: number
  colors: {
    primary: string | null
    secondary: string | null
    tertiary: string | null
  }
}

export interface KuroThemeAppearance {
  palettes: KuroThemePalettes
  backgrounds: KuroThemeBackgrounds
  animatedBackground: AnimatedBackgroundConfig
}

export interface KuroThemeDocument extends KuroThemeAppearance {
  format: 'kuro-theme'
  schemaVersion: 2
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

export function defaultAnimatedBackground(): AnimatedBackgroundConfig {
  return {
    enabled: false,
    effect: 'silk',
    animationEnabled: true,
    speed: 1,
    intensity: 0.7,
    opacity: 0.55,
    colors: { primary: null, secondary: null, tertiary: null },
  }
}

export function defaultAppAnimatedBackground(): AnimatedBackgroundConfig {
  return {
    ...defaultAnimatedBackground(),
    enabled: true,
    effect: animatedBackgroundEffectIds[
      Math.floor(Math.random() * animatedBackgroundEffectIds.length)
    ],
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hasOnlyKeys(value: Record<string, unknown>, keys: string[]) {
  return Object.keys(value).every((key) => keys.includes(key))
}

function isAnimatedBackgroundEffect(value: unknown): value is AnimatedBackgroundEffect {
  return typeof value === 'string'
    && animatedBackgroundEffectIds.some((effect) => effect === value)
}

function isBackgroundColor(value: unknown): value is string | null {
  return value === null || (typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value))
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

export function parseAnimatedBackground(value: unknown): AnimatedBackgroundConfig {
  const fallback = defaultAnimatedBackground()
  if (!isRecord(value) || !isRecord(value.colors)) return fallback
  const colors = value.colors
  if (
    !hasOnlyKeys(value, ['enabled', 'effect', 'animationEnabled', 'speed', 'intensity', 'opacity', 'colors'])
    || typeof value.enabled !== 'boolean'
    || typeof value.animationEnabled !== 'boolean'
    || !isAnimatedBackgroundEffect(value.effect)
    || typeof value.speed !== 'number'
    || !Number.isFinite(value.speed)
    || value.speed < 0.25
    || value.speed > 2
    || typeof value.intensity !== 'number'
    || !Number.isFinite(value.intensity)
    || value.intensity < 0
    || value.intensity > 1
    || typeof value.opacity !== 'number'
    || !Number.isFinite(value.opacity)
    || value.opacity < 0
    || value.opacity > 1
    || !hasOnlyKeys(colors, ['primary', 'secondary', 'tertiary'])
    || ['primary', 'secondary', 'tertiary'].some((role) => (
      !(role in colors)
      || !isBackgroundColor(colors[role])
    ))
  ) {
    return fallback
  }

  return {
    enabled: value.enabled,
    effect: value.effect,
    animationEnabled: value.animationEnabled,
    speed: value.speed,
    intensity: value.intensity,
    opacity: value.opacity,
    colors: {
      primary: typeof colors.primary === 'string' ? colors.primary.toUpperCase() : null,
      secondary: typeof colors.secondary === 'string' ? colors.secondary.toUpperCase() : null,
      tertiary: typeof colors.tertiary === 'string' ? colors.tertiary.toUpperCase() : null,
    },
  }
}

export function parseKuroThemeAppearance(value: unknown): KuroThemeAppearance {
  if (
    !isRecord(value)
    || !isRecord(value.palettes)
    || !isRecord(value.backgrounds)
  ) {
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
    animatedBackground: parseAnimatedBackground(value.animatedBackground),
  }
}

export function parseKuroThemeDocument(value: unknown): KuroThemeDocument {
  const schemaVersion = isRecord(value) ? value.schemaVersion : undefined
  if (
    !isRecord(value)
    || value.format !== 'kuro-theme'
    || (schemaVersion !== 1 && schemaVersion !== 2)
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
      ...(schemaVersion === 2 ? ['animatedBackground'] : []),
    ])
    || !hasOnlyKeys(value.author, ['name'])
  ) {
    throw new Error('Kuro theme configuration contains invalid or unsupported fields.')
  }

  const appearance = parseKuroThemeAppearance(value)
  return {
    format: 'kuro-theme',
    schemaVersion: 2,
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
    appearance: { palettes, backgrounds, animatedBackground: appearance.animatedBackground },
    importedModes,
    importedColorCount,
  }
}

