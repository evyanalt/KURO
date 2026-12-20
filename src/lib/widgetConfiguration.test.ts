import { describe, expect, it } from 'vitest'
import {
  defaultWidgetConfiguration,
  parseWidgetConfiguration,
  parseWidgetConfigurationFile,
  serializeWidgetConfigurationFile,
} from './widgetConfiguration'

describe('widget configuration format', () => {
  it('round-trips versioned presentation configuration without timetable data', () => {
    const configuration = {
      ...defaultWidgetConfiguration('todaySchedule'),
      backgroundColor: '#ffffff',
      visibleLessons: 4,
    }
    const serialized = serializeWidgetConfigurationFile('todaySchedule', configuration)
    expect(parseWidgetConfigurationFile(serialized)).toEqual({
      format: 'kuro-widget-config',
      version: 1,
      type: 'todaySchedule',
      configuration,
    })
    expect(serialized).not.toContain('Biologie')
  })

  it('supports portable configurations for every available widget type', () => {
    for (const type of ['nextLesson', 'todaySchedule', 'currentLesson', 'schoolDayEnd'] as const) {
      const configuration = defaultWidgetConfiguration(type)
      expect(parseWidgetConfigurationFile(serializeWidgetConfigurationFile(type, configuration)).type).toBe(type)
    }
    expect(defaultWidgetConfiguration('currentLesson').visibleLessons).toBe(1)
    expect(defaultWidgetConfiguration('schoolDayEnd').visibleLessons).toBe(1)
  })

  it('rejects unsupported versions, invalid colors, and out-of-range values', () => {
    const defaults = defaultWidgetConfiguration('nextLesson')
    expect(() => parseWidgetConfiguration({ ...defaults, schemaVersion: 2 })).toThrow('not supported')
    expect(() => parseWidgetConfiguration({ ...defaults, backgroundColor: 'url(file)' })).toThrow('Invalid widget color')
    expect(() => parseWidgetConfiguration({ ...defaults, backgroundOpacity: 0 })).toThrow('between 20 and 100')
    expect(() => parseWidgetConfiguration({ ...defaults, paddingDp: 12.5 })).toThrow('between 8 and 24')
    expect(() => parseWidgetConfiguration({ ...defaults, visibleLessons: 0 })).toThrow('between one and five')
  })

  it('rejects malformed or unrelated import files', () => {
    expect(() => parseWidgetConfigurationFile('{')).toThrow('not valid JSON')
    expect(() => parseWidgetConfigurationFile(JSON.stringify({ format: 'other', version: 1 })))
      .toThrow('not a supported KURO widget configuration')
  })
})
