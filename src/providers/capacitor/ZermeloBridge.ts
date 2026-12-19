import { Capacitor, registerPlugin } from '@capacitor/core'
import type { PluginListenerHandle } from '@capacitor/core'
import type { TimetableSnapshot } from '../../models/schedule'
import type { NativeResource } from './SomtodayBridge'

export interface NativeZermeloStatus {
  connected: boolean
  portal?: string
  displayName?: string
  userType?: 'student' | 'teacher'
  accountId?: string
  providerId: 'zermelo'
}

interface ZermeloBridgePlugin {
  getStatus(): Promise<NativeZermeloStatus>
  connect(options: { portal: string; linkingCode: string }): Promise<NativeZermeloStatus>
  getTimetableRange(options: { startDate: string; endDate: string }): Promise<NativeResource<TimetableSnapshot>>
  refresh(options: { startDate: string; endDate: string }): Promise<NativeResource<TimetableSnapshot>>
  disconnect(): Promise<{ connected: false }>
  addListener(
    eventName: 'dataUpdated' | 'connectionChanged',
    listener: (event: unknown) => void,
  ): Promise<PluginListenerHandle>
}

export const zermeloBridge = registerPlugin<ZermeloBridgePlugin>('ZermeloBridge')

export function isAndroidNative(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
}
