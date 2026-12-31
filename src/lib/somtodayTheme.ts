import { argbFromHex, hexFromArgb, themeFromSourceColor } from '@material/material-color-utilities'
import {
  parseKuroThemeAppearance,
  parseKuroThemeDocument,
  type KuroThemeAppearance,
  type KuroThemeCssImportResult,
  type KuroThemeDocument,
  type KuroThemePalettes,
} from './kuroTheme'
import { parseThemePackage, type ThemePackage, type ThemeVariant } from './themeConfig'
import type { ResolvedTheme } from './theme'

interface ColorRamp {
  normal: string
  strong: string
  strongest: string
  weak: string
  weakest: string
  max: string
}

function createRamp(color: string, mode: ResolvedTheme): ColorRamp {
  const palette = themeFromSourceColor(argbFromHex(color)).palettes.primary
  const tone = (value: number) => hexFromArgb(palette.tone(value))
  const isLight = mode === 'light'
  return {
    normal: color.toUpperCase(),
    strong: tone(isLight ? 30 : 90),
    strongest: tone(isLight ? 20 : 95),
    weak: tone(isLight ? 90 : 30),
    weakest: tone(isLight ? 95 : 20),
    max: tone(isLight ? 99 : 10),
  }
}

function addScale(
  variables: Record<string, string>,
  group: string,
  ramp: ColorRamp,
  onColor: string,
  onContainerColor: string,
) {
  for (const strength of ['normal', 'strong', 'weak', 'weakest', 'max'] as const) {
    variables[`--bg-${group}-${strength}`] = ramp[strength]
  }
  variables[`--action-${group}-normal`] = ramp.normal
  variables[`--action-${group}-strong`] = ramp.strong
  variables[`--fg-${group}-normal`] = ramp.normal
  variables[`--fg-on-${group}-normal`] = onColor
  variables[`--fg-on-${group}-strong`] = onColor
  variables[`--fg-on-${group}-max`] = onContainerColor
  variables[`--fg-on-${group}-weak`] = onContainerColor
  variables[`--fg-on-${group}-weakest`] = onContainerColor
  variables[`--border-${group}-normal`] = ramp.normal
  variables[`--border-${group}-strong`] = ramp.strong
}

function createModeVariables(theme: KuroThemeDocument, mode: ThemeVariant) {
  const colors = theme.palettes[mode]
  const primaryRamp = createRamp(colors.primary, mode)
  const variables: Record<string, string> = {
    '--primary': colors.primary,
    '--background': colors.background,
    '--surface': colors.surface,
    '--text': colors['on-surface'],
    '--success': colors.secondary,
    '--error': colors.error,
    '--bg-neutral-none': colors.background,
    '--bg-neutral-weakest': colors['surface-container-lowest'],
    '--bg-neutral-weak': colors['surface-container-low'],
    '--bg-neutral-moderate': colors['surface-container'],
    '--bg-neutral-strong': colors['surface-container-high'],
    '--bg-neutral-strongest': colors['surface-container-highest'],
    '--bg-neutral-max': colors['inverse-surface'],
    '--bg-elevated-none': colors.background,
    '--bg-elevated-weakest': colors['surface-container-lowest'],
    '--bg-elevated-weak': colors['surface-container-low'],
    '--bg-elevated-strong': colors['surface-container-high'],
    '--text-strong': colors['on-surface'],
    '--text-moderate': colors['on-surface-variant'],
    '--text-weak': colors.outline,
    '--text-weakest': colors['outline-variant'],
    '--text-inverted': colors['inverse-on-surface'],
    '--action-neutral-normal': colors['on-surface-variant'],
    '--action-neutral-strong': colors['on-surface'],
    '--action-neutral-weak': colors.outline,
    '--fg-neutral-normal': colors['on-surface'],
    '--fg-neutral-strong': colors['on-surface'],
    '--fg-neutral-moderate': colors['on-surface-variant'],
    '--fg-neutral-weak': colors.outline,
    '--fg-neutral-inverted': colors['inverse-on-surface'],
    '--fg-on-neutral-none': colors['on-background'],
    '--fg-on-neutral-weakest': colors['outline-variant'],
    '--fg-on-neutral-weak': colors.outline,
    '--fg-on-neutral-moderate': colors['on-surface-variant'],
    '--fg-on-neutral-normal': colors['on-surface'],
    '--fg-on-neutral-strong': colors['on-surface'],
    '--fg-on-neutral-strongest': colors['on-surface'],
    '--fg-on-neutral-max': colors['inverse-on-surface'],
    '--border-neutral-inverted': colors['inverse-surface'],
    '--border-neutral-normal': colors.outline,
    '--border-neutral-weak': colors['outline-variant'],
    '--border-neutral-strong': colors.outline,
    '--border-neutral-strongest': colors['on-surface-variant'],
    '--border-primary-normal': colors.primary,
    '--border-primary-strong': primaryRamp.strong,
    '--border-primary-weak': colors['primary-container'],
    '--bg-mask-normal': 'rgba(0, 0, 0, 0.32)',
    '--border-radius': '12px',
    '--border-radius-normal': '12px',
    '--border-radius-large': '16px',
    '--border-radius-max': '9999px',
    '--font-family-content': '"Google Sans Flex", sans-serif',
    '--font-family-heading': '"Google Sans Flex", sans-serif',
    '--font-size-smallest': '12px',
    '--font-size-small': '14px',
    '--font-size-normal': '16px',
    '--font-size-large': '20px',
    '--font-size-largest': '26px',
    '--font-size-0': '12px',
    '--font-size-1': '14px',
    '--font-size-2': '16px',
    '--font-size-3': '20px',
    '--font-size-4': '26px',
    '--font-weight-regular': '400',
    '--font-weight-semi': '600',
    '--font-weight-bold': '700',
    '--body-content-regular': '400 16px/1.4 "Google Sans Flex", sans-serif',
    '--body-content-semi': '600 16px/1.4 "Google Sans Flex", sans-serif',
    '--body-content-bold': '700 16px/1.4 "Google Sans Flex", sans-serif',
    '--body-content-small-regular': '400 14px/1.4 "Google Sans Flex", sans-serif',
    '--body-content-small-semi': '600 14px/1.4 "Google Sans Flex", sans-serif',
    '--body-content-small-bold': '700 14px/1.4 "Google Sans Flex", sans-serif',
    '--body-content-smallest-regular': '400 12px/1.4 "Google Sans Flex", sans-serif',
    '--body-content-smallest-semi': '600 12px/1.4 "Google Sans Flex", sans-serif',
    '--body-content-smallest-bold': '700 12px/1.4 "Google Sans Flex", sans-serif',
    '--heading-1': '700 26px/1.4 "Google Sans Flex", sans-serif',
    '--heading-2': '700 20px/1.4 "Google Sans Flex", sans-serif',
  }

  addScale(variables, 'primary', primaryRamp, colors['on-primary'], colors['on-primary-container'])
  addScale(variables, 'accent', createRamp(colors.tertiary, mode), colors['on-tertiary'], colors['on-tertiary-container'])
  addScale(variables, 'alternative', createRamp(colors.secondary, mode), colors['on-secondary'], colors['on-secondary-container'])
  addScale(variables, 'positive', createRamp(colors.secondary, mode), colors['on-secondary'], colors['on-secondary-container'])
  addScale(variables, 'warning', createRamp(colors.tertiary, mode), colors['on-tertiary'], colors['on-tertiary-container'])
  addScale(variables, 'negative', createRamp(colors.error, mode), colors['on-error'], colors['on-error-container'])
  variables['--bg-primary-strongest'] = primaryRamp.strongest
  variables['--fg-primary-strongest'] = primaryRamp.strongest
  variables['--fg-on-primary-strongest'] = colors['on-primary']

  return variables
}

export function createSomtodayModCss(themeValue: KuroThemeDocument, mode: ThemeVariant): string {
  const theme = parseKuroThemeDocument(themeValue)
  const variables = createModeVariables(theme, mode)
  const declarations = Object.entries(variables)
    .map(([name, value]) => `  ${name}: ${value};`)
  return `:root {\n${declarations.join('\n')}\n}\n`
}

export function createSomtodayModThemePackage(themeValue: KuroThemeDocument): ThemePackage {
  const theme = parseKuroThemeDocument(themeValue)
  return parseThemePackage({
    config: {
      schemaVersion: 1,
      id: theme.id,
      name: theme.name,
      author: theme.author,
      description: theme.description,
      seedColor: theme.seedColor,
      assets: { target: 'somtoday-mod', light: 'light.css', dark: 'dark.css' },
    },
    css: {
      light: createSomtodayModCss(theme, 'light'),
      dark: createSomtodayModCss(theme, 'dark'),
    },
  })
}

export function parseSomtodayModThemeCss(
  css: string,
  mode: ThemeVariant,
  baseAppearance: KuroThemeAppearance,
): KuroThemeCssImportResult {
  if (css.length === 0 || css.length > 1_000_000) {
    throw new Error('Somtoday Mod CSS is empty or exceeds the supported 1 MB limit.')
  }

  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '')
  if (withoutComments.includes('/*') || withoutComments.includes('*/')) {
    throw new Error('Somtoday Mod CSS contains an unclosed or invalid comment.')
  }

  const blockPattern = /([^{}]+)\{([^{}]*)\}/g
  const blocks = [...withoutComments.matchAll(blockPattern)]
  if (blocks.length === 0 || withoutComments.replace(blockPattern, '').trim() !== '') {
    throw new Error('Somtoday Mod CSS must contain only root variable blocks.')
  }

  const appearance = parseKuroThemeAppearance(baseAppearance)
  const palettes: KuroThemePalettes = {
    light: { ...appearance.palettes.light },
    dark: { ...appearance.palettes.dark },
  }
  let importedColorCount = 0
  const allowedVariables = new Set([
    '--primary',
    '--background',
    '--surface',
    '--text',
    '--text-strong',
    '--text-moderate',
    '--text-weak',
    '--text-weakest',
    '--success',
    '--error',
    '--bg-neutral-weakest',
    '--bg-neutral-weak',
    '--bg-neutral-moderate',
    '--bg-neutral-strong',
    '--bg-neutral-strongest',
    '--bg-primary-normal',
    '--bg-primary-weak',
    '--bg-primary-strong',
    '--bg-secondary-normal',
    '--bg-secondary-weak',
    '--bg-secondary-strong',
    '--bg-alternative-normal',
    '--bg-accent-normal',
    '--fg-on-primary-normal',
    '--fg-on-primary-weak',
    '--fg-on-primary-max',
    '--fg-on-secondary-normal',
    '--fg-on-alternative-normal',
    '--fg-on-accent-normal',
    '--fg-on-negative-normal',
  ])

  for (const block of blocks) {
    const selector = block[1].trim()
    if (selector !== ':root') {
      throw new Error('Somtoday Mod CSS must use root-level color variables.')
    }

    const declarationPattern = /(#[0-9a-fA-F]{6}|rgb\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\)|rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*[0-9.]+\s*\))/g
    const declarations = block[2].matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)
    const seen = new Set<string>()
    for (const declaration of declarations) {
      const property = declaration[1]
      const value = declaration[2].trim()
      if (!allowedVariables.has(property)) continue
      if (!declarationPattern.test(value)) continue
      declarationPattern.lastIndex = 0
      const hex = value.match(/^#[0-9a-fA-F]{6}$/)?.[0]?.toUpperCase()
      if (!hex) continue
      seen.add(property)

      const role = ({
        '--primary': 'primary',
        '--background': 'background',
        '--surface': 'surface',
        '--text': 'on-surface',
        '--text-strong': 'on-surface',
        '--text-moderate': 'on-surface-variant',
        '--text-weak': 'outline',
        '--text-weakest': 'outline-variant',
        '--success': 'secondary',
        '--error': 'error',
        '--bg-neutral-weakest': 'surface-container-lowest',
        '--bg-neutral-weak': 'surface-container-low',
        '--bg-neutral-moderate': 'surface-container',
        '--bg-neutral-strong': 'surface-container-high',
        '--bg-neutral-strongest': 'surface-container-highest',
        '--bg-primary-normal': 'primary',
        '--bg-primary-weak': 'primary-container',
        '--bg-primary-strong': 'primary',
        '--bg-secondary-normal': 'secondary',
        '--bg-secondary-weak': 'secondary-container',
        '--bg-secondary-strong': 'secondary',
        '--bg-alternative-normal': 'tertiary',
        '--bg-accent-normal': 'tertiary',
        '--fg-on-primary-normal': 'on-primary',
        '--fg-on-primary-weak': 'on-primary-container',
        '--fg-on-primary-max': 'on-primary-container',
        '--fg-on-secondary-normal': 'on-secondary',
        '--fg-on-alternative-normal': 'on-tertiary',
        '--fg-on-accent-normal': 'on-tertiary',
        '--fg-on-negative-normal': 'on-error',
      } as Record<string, string>)[property]
      if (role) {
        palettes[mode][role] = hex
        importedColorCount += 1
      }
    }
    if (seen.size === 0) {
      throw new Error('Somtoday Mod CSS does not contain any supported hex color variables.')
    }
  }

  return {
    appearance: { ...appearance, palettes },
    importedModes: [mode],
    importedColorCount,
  }
}
