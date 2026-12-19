import type JSZipType from 'jszip'

export type ThemeVariant = 'light' | 'dark'

export interface ThemeConfiguration {
  schemaVersion: 1
  id: string
  name: string
  author: {
    name: string
  }
  description: string
  seedColor: string
  assets: {
    target: 'somtoday-mod'
    light: 'light.css'
    dark: 'dark.css'
  }
}

export interface ThemePackage {
  config: ThemeConfiguration
  css: Record<ThemeVariant, string>
}

const MAX_ARCHIVE_BYTES = 1_000_000
const MAX_CONFIG_BYTES = 16_000
const MAX_CSS_BYTES = 256_000
const ALLOWED_FILES = ['theme.json', 'light.css', 'dark.css']

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isBoundedString(value: unknown, maxLength: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= maxLength
}

function hasOnlyKeys(value: Record<string, unknown>, allowed: string[]) {
  return Object.keys(value).every((key) => allowed.includes(key))
}

function byteLength(value: string) {
  return new TextEncoder().encode(value).length
}

export function parseThemeConfiguration(value: unknown): ThemeConfiguration {
  if (!isRecord(value) || value.schemaVersion !== 1) {
    throw new Error('Unsupported or invalid theme schema version.')
  }

  const author = value.author
  const assets = value.assets
  if (
    typeof value.id !== 'string'
    || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(value.id)
    || !isBoundedString(value.name, 80)
    || !isRecord(author)
    || !isBoundedString(author.name, 80)
    || !isBoundedString(value.description, 500)
    || typeof value.seedColor !== 'string'
    || !/^#[0-9a-fA-F]{6}$/.test(value.seedColor)
    || !isRecord(assets)
    || !hasOnlyKeys(value, ['schemaVersion', 'id', 'name', 'author', 'description', 'seedColor', 'assets'])
    || !hasOnlyKeys(author, ['name'])
    || !hasOnlyKeys(assets, ['target', 'light', 'dark'])
    || assets.target !== 'somtoday-mod'
    || assets.light !== 'light.css'
    || assets.dark !== 'dark.css'
  ) {
    throw new Error('Theme configuration contains invalid or unsupported fields.')
  }

  return {
    schemaVersion: 1,
    id: value.id,
    name: value.name.trim(),
    author: { name: author.name.trim() },
    description: value.description.trim(),
    seedColor: value.seedColor.toUpperCase(),
    assets: { target: 'somtoday-mod', light: 'light.css', dark: 'dark.css' },
  }
}

export function parseThemePackage(value: unknown): ThemePackage {
  if (!isRecord(value) || !isRecord(value.css)) {
    throw new Error('Theme package must include a configuration and light/dark CSS.')
  }
  const config = parseThemeConfiguration(value.config)
  const light = value.css.light
  const dark = value.css.dark
  if (
    typeof light !== 'string'
    || typeof dark !== 'string'
    || byteLength(light) > MAX_CSS_BYTES
    || byteLength(dark) > MAX_CSS_BYTES
  ) {
    throw new Error('Theme CSS is missing or exceeds the supported size limit.')
  }
  return { config, css: { light, dark } }
}

function getDeclaredUncompressedSize(entry: JSZipType.JSZipObject): number | undefined {
  const data = Reflect.get(entry, '_data')
  if (typeof data !== 'object' || data === null) return undefined
  const size = Reflect.get(data, 'uncompressedSize')
  return typeof size === 'number' && Number.isFinite(size) ? size : undefined
}

export async function createThemeArchive(value: ThemePackage): Promise<Uint8Array> {
  const theme = parseThemePackage(value)
  const { default: JSZip } = await import('jszip')
  const zip = new JSZip()
  zip.file('theme.json', JSON.stringify(theme.config, null, 2))
  zip.file('light.css', theme.css.light)
  zip.file('dark.css', theme.css.dark)
  const archive = await zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  })
  if (archive.byteLength > MAX_ARCHIVE_BYTES) {
    throw new Error('Theme package exceeds the supported archive size limit.')
  }
  return archive
}

export async function parseThemeArchive(
  input: Blob | ArrayBuffer | Uint8Array,
): Promise<ThemePackage> {
  const size = input instanceof Blob ? input.size : input.byteLength
  if (size === 0 || size > MAX_ARCHIVE_BYTES) {
    throw new Error('Theme archive is empty or exceeds the supported size limit.')
  }

  const data = input instanceof Blob ? await input.arrayBuffer() : input
  const { default: JSZip } = await import('jszip')
  const zip = await JSZip.loadAsync(data, { createFolders: false })
  const entries = Object.values(zip.files)
  if (
    entries.length !== ALLOWED_FILES.length
    || entries.some((entry) => (
      entry.dir
      || !ALLOWED_FILES.includes(entry.name)
      || (entry.unsafeOriginalName !== undefined && entry.unsafeOriginalName !== entry.name)
    ))
  ) {
    throw new Error('Theme archive must contain only theme.json, light.css, and dark.css at its root.')
  }

  const files = Object.fromEntries(ALLOWED_FILES.map((name) => {
    const entry = zip.file(name)
    if (!entry) throw new Error(`Theme archive is missing ${name}.`)
    const declaredSize = getDeclaredUncompressedSize(entry)
    const maximum = name === 'theme.json' ? MAX_CONFIG_BYTES : MAX_CSS_BYTES
    if (declaredSize === undefined || declaredSize > maximum) {
      throw new Error(`${name} is missing or exceeds the supported size limit.`)
    }
    return [name, entry]
  }))

  const [configText, light, dark] = await Promise.all([
    files['theme.json'].async('string'),
    files['light.css'].async('string'),
    files['dark.css'].async('string'),
  ])
  let configValue: unknown
  try {
    configValue = JSON.parse(configText)
  } catch {
    throw new Error('theme.json is not valid JSON.')
  }
  return parseThemePackage({ config: configValue, css: { light, dark } })
}
