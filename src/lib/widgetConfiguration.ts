export const widgetTypes = ['nextLesson', 'todaySchedule', 'currentLesson', 'schoolDayEnd'] as const

export type WidgetType = typeof widgetTypes[number]

export interface WidgetConfiguration {
  schemaVersion: 1
  backgroundColor: string
  textColor: string
  secondaryTextColor: string
  borderColor: string
  backgroundOpacity: number
  cornerRadiusDp: 0 | 8 | 16 | 24 | 32
  paddingDp: number
  textScalePercent: number
  visibleLessons: number
  showDate: boolean
  showUpdatedAt: boolean
  showRoom: boolean
  dynamicColors: boolean
  borderStyle: 'outline' | 'none'
}

export interface WidgetConfigurationFile {
  format: 'kuro-widget-config'
  version: 1
  type: WidgetType
  configuration: WidgetConfiguration
}

const colorPattern = /^#[\da-f]{6}$/i
const cornerRadii = [0, 8, 16, 24, 32]

export function defaultWidgetConfiguration(type: WidgetType): WidgetConfiguration {
  return {
    schemaVersion: 1,
    backgroundColor: '#F8F5FF',
    textColor: '#1D1B20',
    secondaryTextColor: '#49454F',
    borderColor: '#E7E0EC',
    backgroundOpacity: 100,
    cornerRadiusDp: 24,
    paddingDp: 16,
    textScalePercent: 100,
    visibleLessons: type === 'todaySchedule' ? 5 : type === 'nextLesson' ? 3 : 1,
    showDate: true,
    showUpdatedAt: true,
    showRoom: true,
    dynamicColors: false,
    borderStyle: 'outline',
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isWidgetType(value: unknown): value is WidgetType {
  return widgetTypes.some((type) => type === value)
}

export function parseWidgetConfiguration(value: unknown): WidgetConfiguration {
  if (!isRecord(value)) throw new Error('Widget configuration must be an object.')
  if (value.schemaVersion !== 1) throw new Error('This widget configuration version is not supported.')
  for (const key of ['backgroundColor', 'textColor', 'secondaryTextColor', 'borderColor'] as const) {
    if (typeof value[key] !== 'string' || !colorPattern.test(value[key])) {
      throw new Error(`Invalid widget color: ${key}.`)
    }
  }
  if (typeof value.backgroundOpacity !== 'number' || !Number.isInteger(value.backgroundOpacity) || value.backgroundOpacity < 20 || value.backgroundOpacity > 100) {
    throw new Error('Background opacity must be between 20 and 100.')
  }
  if (typeof value.cornerRadiusDp !== 'number' || !cornerRadii.includes(value.cornerRadiusDp)) {
    throw new Error('Unsupported widget corner radius.')
  }
  if (typeof value.paddingDp !== 'number' || !Number.isInteger(value.paddingDp) || value.paddingDp < 8 || value.paddingDp > 24) {
    throw new Error('Widget padding must be between 8 and 24 dp.')
  }
  if (typeof value.textScalePercent !== 'number' || !Number.isInteger(value.textScalePercent) || value.textScalePercent < 85 || value.textScalePercent > 120) {
    throw new Error('Text size must be between 85 and 120 percent.')
  }
  if (typeof value.visibleLessons !== 'number' || !Number.isInteger(value.visibleLessons) || value.visibleLessons < 1 || value.visibleLessons > 5) {
    throw new Error('Visible lessons must be between one and five.')
  }
  for (const key of ['showDate', 'showUpdatedAt', 'showRoom', 'dynamicColors'] as const) {
    if (typeof value[key] !== 'boolean') throw new Error(`Invalid widget option: ${key}.`)
  }
  const showDate = value.showDate as boolean
  const showUpdatedAt = value.showUpdatedAt as boolean
  const showRoom = value.showRoom as boolean
  const dynamicColors = value.dynamicColors as boolean
  if (value.borderStyle !== 'outline' && value.borderStyle !== 'none') {
    throw new Error('Unsupported widget border style.')
  }
  return {
    schemaVersion: 1,
    backgroundColor: value.backgroundColor as string,
    textColor: value.textColor as string,
    secondaryTextColor: value.secondaryTextColor as string,
    borderColor: value.borderColor as string,
    backgroundOpacity: value.backgroundOpacity,
    cornerRadiusDp: value.cornerRadiusDp as WidgetConfiguration['cornerRadiusDp'],
    paddingDp: value.paddingDp,
    textScalePercent: value.textScalePercent,
    visibleLessons: value.visibleLessons,
    showDate,
    showUpdatedAt,
    showRoom,
    dynamicColors,
    borderStyle: value.borderStyle,
  }
}

export function serializeWidgetConfigurationFile(
  type: WidgetType,
  configuration: WidgetConfiguration,
): string {
  return JSON.stringify({
    format: 'kuro-widget-config',
    version: 1,
    type,
    configuration: parseWidgetConfiguration(configuration),
  } satisfies WidgetConfigurationFile, null, 2)
}

export function parseWidgetConfigurationFile(input: string): WidgetConfigurationFile {
  let value: unknown
  try {
    value = JSON.parse(input)
  } catch {
    throw new Error('The imported widget configuration is not valid JSON.')
  }
  if (!isRecord(value) || value.format !== 'kuro-widget-config' || value.version !== 1 || !isWidgetType(value.type)) {
    throw new Error('This file is not a supported KURO widget configuration.')
  }
  return {
    format: 'kuro-widget-config',
    version: 1,
    type: value.type,
    configuration: parseWidgetConfiguration(value.configuration),
  }
}
