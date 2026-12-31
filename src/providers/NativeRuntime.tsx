import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { App } from '@capacitor/app'
import { Browser } from '@capacitor/browser'
import { useQueryClient } from '@tanstack/react-query'
import {
  isAndroidNative,
  somtodayBridge,
} from './capacitor/SomtodayBridge'
import { zermeloBridge } from './capacitor/ZermeloBridge'
import {
  getActiveProviderId,
  hasActiveProviderSelection,
  setActiveProviderId,
} from './activeProvider'

function dateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

function refreshRange() {
  const start = new Date()
  const end = new Date(start)
  end.setDate(end.getDate() + 21)
  return { startDate: dateKey(start), endDate: dateKey(end) }
}

export function NativeRuntime() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  useEffect(() => {
    if (!isAndroidNative()) return
    let active = true

    async function synchronize() {
      try {
        const loginResult = await somtodayBridge.getPendingLoginError()
        if (loginResult.message) {
          queryClient.setQueryData<string | null>(['native-login-result'], loginResult.message)
        }
        const [status, zermeloStatus] = await Promise.all([
          somtodayBridge.getStatus(),
          zermeloBridge.getStatus(),
        ])
        if (status.connected && !loginResult.message) {
          queryClient.setQueryData<string | null>(['native-login-result'], null)
        }
        if (!active) return
        if (!hasActiveProviderSelection()) {
          if (status.connected) setActiveProviderId('somtoday')
          else if (zermeloStatus.connected) setActiveProviderId('zermelo')
        }
        await somtodayBridge.setActiveProvider({ providerId: getActiveProviderId() })
        if (!status.connected && !zermeloStatus.connected) return
        await Promise.all([
          ...(status.connected ? [somtodayBridge.refresh(refreshRange())] : []),
          ...(zermeloStatus.connected ? [zermeloBridge.refresh(refreshRange())] : []),
        ])
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['schedule'] }),
          queryClient.invalidateQueries({ queryKey: ['schedule-range'] }),
          queryClient.invalidateQueries({ queryKey: ['somtoday-homework'] }),
          queryClient.invalidateQueries({ queryKey: ['zermelo-connection'] }),
        ])
      } catch (error) {
        console.warn('KURO could not synchronize native Somtoday data.', error)
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['schedule'] }),
          queryClient.invalidateQueries({ queryKey: ['schedule-range'] }),
          queryClient.invalidateQueries({ queryKey: ['somtoday-homework'] }),
          queryClient.invalidateQueries({ queryKey: ['zermelo-connection'] }),
        ])
      }
    }

    const refreshNativeTheme = () => {
      window.dispatchEvent(new Event('kuro-native-theme-refresh'))
    }

    async function consumeWidgetRoute() {
      try {
        const { route } = await somtodayBridge.consumeWidgetRoute()
        if (!route) return
        if (route === '/login' || route === '/schedule' || /^\/schedule\?date=\d{4}-\d{2}-\d{2}$/.test(route)) {
          navigate(route)
        }
      } catch (error) {
        console.warn('KURO could not handle the widget destination.', error)
      }
    }

    const appStateListener = App.addListener('appStateChange', ({ isActive }) => {
      if (isActive) {
        refreshNativeTheme()
        void synchronize()
      }
    })
    const dataListener = somtodayBridge.addListener('dataUpdated', () => {
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ['schedule'] }),
        queryClient.invalidateQueries({ queryKey: ['schedule-range'] }),
        queryClient.invalidateQueries({ queryKey: ['somtoday-homework'] }),
      ])
    })
    const connectionListener = somtodayBridge.addListener('connectionChanged', (event) => {
      void queryClient.invalidateQueries({ queryKey: ['somtoday-connection'] })
      const disconnected = typeof event === 'object'
        && event !== null
        && 'connected' in event
        && event.connected === false
      if (disconnected) {
        queryClient.removeQueries({ queryKey: ['schedule'] })
        queryClient.removeQueries({ queryKey: ['schedule-range'] })
        queryClient.removeQueries({ queryKey: ['somtoday-homework'] })
        if (getActiveProviderId() === 'somtoday') setActiveProviderId('mock')
      }
      void synchronize()
    })
    const zermeloDataListener = zermeloBridge.addListener('dataUpdated', () => {
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ['schedule'] }),
        queryClient.invalidateQueries({ queryKey: ['schedule-range'] }),
      ])
    })
    const zermeloConnectionListener = zermeloBridge.addListener('connectionChanged', (event) => {
      void queryClient.invalidateQueries({ queryKey: ['zermelo-connection'] })
      const disconnected = typeof event === 'object'
        && event !== null
        && 'connected' in event
        && event.connected === false
      if (disconnected) {
        queryClient.removeQueries({ queryKey: ['schedule'] })
        queryClient.removeQueries({ queryKey: ['schedule-range'] })
        if (getActiveProviderId() === 'zermelo') setActiveProviderId('mock')
      }
      void synchronize()
    })
    const providerSelectionListener = (event: Event) => {
      if (!(event instanceof CustomEvent)) return
      const providerId: unknown = event.detail
      if (providerId !== 'mock' && providerId !== 'somtoday' && providerId !== 'zermelo') return
      void somtodayBridge.setActiveProvider({ providerId }).catch((error: unknown) => {
        console.warn('KURO could not update the widget timetable source.', error)
      })
    }
    const widgetOpenListener = () => void consumeWidgetRoute()
    const returnListener = async () => {
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ['somtoday-connection'] }),
        queryClient.invalidateQueries({ queryKey: ['zermelo-connection'] }),
      ])
      try {
        const [status, zermeloStatus] = await Promise.all([
          somtodayBridge.getStatus(),
          zermeloBridge.getStatus(),
        ])
        if (status.connected && !hasActiveProviderSelection()) setActiveProviderId('somtoday')
        else if (zermeloStatus.connected && !hasActiveProviderSelection()) setActiveProviderId('zermelo')
      } catch (error) {
        console.warn('KURO could not read a provider connection state.', error)
      }
      void synchronize()
    }
    const backListener = App.addListener('backButton', () => {
      const historyIndex = (window.history.state as { idx?: number } | null)?.idx
      if (typeof historyIndex === 'number' && historyIndex > 0) window.history.back()
      else void App.exitApp()
    })
    const externalLinkListener = (event: MouseEvent) => {
      const target = event.target
      if (!(target instanceof Element)) return
      const anchor = target.closest<HTMLAnchorElement>('a[href]')
      if (!anchor) return
      const url = new URL(anchor.href, window.location.href)
      if (!['http:', 'https:'].includes(url.protocol) || url.origin === window.location.origin) return
      event.preventDefault()
      void Browser.open({ url: url.href }).catch((error: unknown) => {
        console.warn('KURO could not open the external link.', error)
      })
    }
    window.addEventListener('kuro-native-return', returnListener)
    window.addEventListener('kuro-provider-changed', providerSelectionListener)
    window.addEventListener('kuro-widget-open', widgetOpenListener)
    document.addEventListener('click', externalLinkListener)
    void consumeWidgetRoute()
    refreshNativeTheme()
    void synchronize()

    return () => {
      active = false
      window.removeEventListener('kuro-native-return', returnListener)
      window.removeEventListener('kuro-provider-changed', providerSelectionListener)
      window.removeEventListener('kuro-widget-open', widgetOpenListener)
      document.removeEventListener('click', externalLinkListener)
      void appStateListener.then((listener) => listener.remove())
      void dataListener.then((listener) => listener.remove())
      void connectionListener.then((listener) => listener.remove())
      void zermeloDataListener.then((listener) => listener.remove())
      void zermeloConnectionListener.then((listener) => listener.remove())
      void backListener.then((listener) => listener.remove())
    }
  }, [queryClient])

  return null
}

export function NativeSystemBars() {
  useEffect(() => {
    if (!isAndroidNative()) return
    const root = document.documentElement
    let frame = 0
    const update = () => {
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(() => {
        const color = getComputedStyle(root)
          .getPropertyValue('--md-sys-color-surface-container-low')
          .trim()
        if (!/^#[\da-f]{6}$/i.test(color)) return
        void somtodayBridge.setSystemBars({ color }).catch((error: unknown) => {
          console.warn('KURO could not update Android system bars.', error)
        })
      })
    }
    const observer = new MutationObserver(update)
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme', 'style'] })
    update()
    return () => {
      observer.disconnect()
      window.cancelAnimationFrame(frame)
    }
  }, [])

  return null
}
