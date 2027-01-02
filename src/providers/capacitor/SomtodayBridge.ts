import { Capacitor, registerPlugin } from '@capacitor/core'
import type { PluginListenerHandle } from '@capacitor/core'
import type { HomeworkSnapshot } from '../../models/homework'
import type { GradeSnapshot } from '../../models/schoolwork'
import type { ScheduleSource, TimetableSnapshot } from '../../models/schedule'
import type { WidgetConfiguration, WidgetType } from '../../lib/widgetConfiguration'

export interface NativeResource<T> {
  snapshot?: T | null
  freshness: 'fresh' | 'cached' | 'unavailable'
  error?: string
  lastSuccessfulUpdate?: string
}

export interface NativeConnectionStatus {
  connected: boolean
  schoolName?: string
  providerId: 'somtoday'
}

export type NativeSystemColorPalettes = Record<'light' | 'dark', Record<string, string>>

interface SystemThemeBridgePlugin {
  getColorSchemes(): Promise<{
    available: boolean
    palettes?: NativeSystemColorPalettes
  }>
}

interface SomtodayBridgePlugin {
  setActiveProvider(options: { providerId: ScheduleSource }): Promise<{ providerId: ScheduleSource }>
  consumeWidgetRoute(): Promise<{ route?: string | null }>
  getWidgetBuilderState(): Promise<{
    widgets: Array<{ type: WidgetType; widgetId: number; configuration: WidgetConfiguration }>
    defaults: Array<{ type: WidgetType; configuration: WidgetConfiguration }>
  }>
  requestWidgetPin(options: { type: WidgetType }): Promise<{ requested: boolean }>
  saveWidgetConfiguration(options: {
    type: WidgetType
    configurationJson: string
    widgetId?: number
  }): Promise<{ configuration: WidgetConfiguration }>
  getStatus(): Promise<NativeConnectionStatus>
  setWearColors(options: {
    primary: string
    onPrimary: string
    secondary: string
    tertiary: string
  }): Promise<void>
  getPendingLoginError(): Promise<{ message?: string }>
  startConnect(options: { tenantUuid: string; schoolName?: string }): Promise<{ started: boolean }>
  getTimetableRange(options: { startDate: string; endDate: string }): Promise<NativeResource<TimetableSnapshot>>
  getHomeworkRange(options: { startDate: string; endDate: string }): Promise<NativeResource<HomeworkSnapshot>>
  loadMoreHomework(options: {
    startDate: string
    endDate: string
    appointmentOffset?: number
    dayOffset?: number
    weekOffset?: number
  }): Promise<NativeResource<HomeworkSnapshot>>
  getGrades(): Promise<NativeResource<GradeSnapshot>>
  refresh(options: { startDate: string; endDate: string }): Promise<{
    timetable: NativeResource<TimetableSnapshot>
    homework: NativeResource<HomeworkSnapshot>
  }>
  disconnect(): Promise<{ connected: false }>
  setSystemBars(options: { color: string }): Promise<void>
  addListener(
    eventName: 'dataUpdated' | 'connectionChanged',
    listener: (event: unknown) => void,
  ): Promise<PluginListenerHandle>
}

export const somtodayBridge = registerPlugin<SomtodayBridgePlugin>('SomtodayBridge')
export const systemThemeBridge = registerPlugin<SystemThemeBridgePlugin>('SystemTheme')

export function isAndroidNative(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
}

export function toTimetableFreshness(
  freshness: NativeResource<unknown>['freshness'],
): 'fresh' | 'stale' | 'unavailable' {
  if (freshness === 'fresh') return 'fresh'
  if (freshness === 'cached') return 'stale'
  return 'unavailable'
}

