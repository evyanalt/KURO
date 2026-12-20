import { useEffect, useMemo, useRef, useState, type ChangeEvent, type CSSProperties } from 'react'
import { Download, LayoutGrid, Plus, Share2, Smartphone } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router-dom'
import {
  defaultWidgetConfiguration,
  isWidgetType,
  parseWidgetConfiguration,
  parseWidgetConfigurationFile,
  serializeWidgetConfigurationFile,
  type WidgetConfiguration,
  type WidgetType,
} from '../../lib/widgetConfiguration'
import { isAndroidNative, somtodayBridge } from '../../providers/capacitor/SomtodayBridge'
import { usePreferences } from '../../providers/PreferencesProvider'

const LESSON_SAMPLES = [
  { subject: 'widgets.sample.biology', detail: '09:15 – 10:00', room: 'B204', badge: true },
  { subject: 'widgets.sample.english', detail: '10:15 – 11:00', room: 'A112', badge: false },
  { subject: 'widgets.sample.maths', detail: '11:15 – 12:00', room: 'C018', badge: false },
  { subject: 'widgets.sample.history', detail: '13:00 – 13:45', room: 'B102', badge: false },
  { subject: 'widgets.sample.physics', detail: '14:00 – 14:45', room: 'D020', badge: false },
] as const

export function WidgetBuilderPage() {
  const { type: typeParam, widgetId: widgetIdParam } = useParams()
  const parsedWidgetId = widgetIdParam !== undefined ? Number(widgetIdParam) : undefined
  if (!isWidgetType(typeParam) || (
    widgetIdParam !== undefined &&
    (parsedWidgetId === undefined || !Number.isInteger(parsedWidgetId) || parsedWidgetId < 0)
  )) {
    return <Navigate to="/widgets" replace />
  }
  return <WidgetAppearanceEditor type={typeParam} widgetId={parsedWidgetId} key={`${typeParam}:${parsedWidgetId ?? 'default'}`} />
}

function WidgetAppearanceEditor({ type, widgetId }: { type: WidgetType; widgetId?: number }) {
  const { locale, t } = usePreferences()
  const [configuration, setConfiguration] = useState(() => defaultWidgetConfiguration(type))
  const [importText, setImportText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const userHasEdited = useRef(false)
  const isNativeAndroid = isAndroidNative()
  const maxVisibleLessons = type === 'todaySchedule' ? 5 : type === 'nextLesson' ? 3 : 1

  useEffect(() => {
    if (!isNativeAndroid) return
    let active = true
    void somtodayBridge.getWidgetBuilderState().then(({ widgets, defaults: nativeDefaults }) => {
      if (!active) return
      const validated = widgets.map((item) => ({
        ...item,
        configuration: parseWidgetConfiguration(item.configuration),
      }))
      const validatedDefaults = nativeDefaults.map((item) => ({
        ...item,
        configuration: parseWidgetConfiguration(item.configuration),
      }))
      if (!userHasEdited.current) {
        const selected = widgetId !== undefined
          ? validated.find((item) => item.type === type && item.widgetId === widgetId)
          : validatedDefaults.find((item) => item.type === type)
        if (selected) setConfiguration(selected.configuration)
        else if (widgetId !== undefined) setError(t('widgets.instanceNotFound'))
      }
    }).catch((loadError: unknown) => {
      if (!active) return
      setError(loadError instanceof Error ? loadError.message : t('widgets.loadError'))
    })
    return () => { active = false }
  }, [isNativeAndroid, t, type, widgetId])

  const previewStyle = useMemo(() => ({
    '--widget-bg': configuration.backgroundColor,
    '--widget-fg': configuration.textColor,
    '--widget-muted': configuration.secondaryTextColor,
    '--widget-border': configuration.borderStyle === 'none' ? 'transparent' : configuration.borderColor,
    '--widget-opacity': `${configuration.backgroundOpacity}%`,
    '--widget-radius': `${configuration.cornerRadiusDp}px`,
    '--widget-padding': `${configuration.paddingDp}px`,
    '--widget-title-size': `${12 * configuration.textScalePercent / 100}px`,
    '--widget-body-size': `${10 * configuration.textScalePercent / 100}px`,
  } as CSSProperties), [configuration])

  function updateConfiguration(patch: Partial<WidgetConfiguration>) {
    userHasEdited.current = true
    setConfiguration((current) => ({ ...current, ...patch }))
    setError(null)
    setNotice(null)
  }

  async function persistConfiguration() {
    const validated = parseWidgetConfiguration(configuration)
    const response = await somtodayBridge.saveWidgetConfiguration({
      type,
      configurationJson: JSON.stringify(validated),
      widgetId,
    })
    const saved = parseWidgetConfiguration(response.configuration)
    setConfiguration(saved)
    return saved
  }

  async function saveConfiguration() {
    setError(null)
    setNotice(null)
    try {
      await persistConfiguration()
      setNotice(t(widgetId === undefined ? 'widgets.defaultSaved' : 'widgets.instanceSaved'))
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : t('widgets.saveError'))
    }
  }

  async function addWidget() {
    setError(null)
    setNotice(null)
    try {
      await persistConfiguration()
      const result = await somtodayBridge.requestWidgetPin({ type })
      setNotice(result.requested ? t('widgets.pinRequested') : t('widgets.pinNotRequested'))
    } catch (pinError) {
      setError(pinError instanceof Error ? pinError.message : t('widgets.pinError'))
    }
  }

  function exportConfiguration() {
    const text = serializeWidgetConfigurationFile(type, configuration)
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `kuro-${type}-widget.json`
    link.click()
    URL.revokeObjectURL(url)
    setNotice(t('widgets.exported'))
    setError(null)
  }

  async function shareConfiguration() {
    const text = serializeWidgetConfigurationFile(type, configuration)
    try {
      if (navigator.share) {
        await navigator.share({
          title: t('widgets.exportTitle'),
          text,
        })
      } else {
        await navigator.clipboard.writeText(text)
        setNotice(t('widgets.copied'))
      }
      setError(null)
    } catch (shareError) {
      if (shareError instanceof DOMException && shareError.name === 'AbortError') return
      setError(shareError instanceof Error ? shareError.message : t('widgets.shareError'))
    }
  }

  function applyImportedConfiguration(input: string) {
    setError(null)
    setNotice(null)
    try {
      if (new TextEncoder().encode(input).length > 64_000) {
        throw new Error(t('widgets.importTooLarge'))
      }
      const imported = parseWidgetConfigurationFile(input)
      if (imported.type !== type) {
        throw new Error(t('widgets.importTypeMismatch'))
      }
      userHasEdited.current = true
      setConfiguration(imported.configuration)
      setNotice(t('widgets.imported'))
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : t('widgets.importError'))
    }
  }

  async function importConfigurationFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    if (file.size > 64_000) {
      setError(t('widgets.importTooLarge'))
      return
    }
    try {
      const text = await file.text()
      setImportText(text)
      applyImportedConfiguration(text)
    } catch (fileError) {
      setError(fileError instanceof Error ? fileError.message : t('widgets.importError'))
    }
  }

  return (
    <section className="settings-page widget-builder-page" aria-labelledby="widget-builder-title">
      <header className="page-header">
        <div>
          <span className="page-kicker">{t('widgets.eyebrow')}</span>
          <h1 id="widget-builder-title">{t('widgets.title')}</h1>
        </div>
      </header>
      <p className="page-subtitle">{t('widgets.editorSubtitle', { widget: widgetName(type, t) })}</p>

      {!isNativeAndroid && (
        <div className="settings-section widget-platform-note">
          <Smartphone size={20} aria-hidden="true" />
          <p>{t('widgets.androidOnly')}</p>
        </div>
      )}

      <div className="widget-builder-grid">
        <div className="widget-builder-controls">
          <section className="theme-builder-card">
            <header><LayoutGrid size={18} aria-hidden="true" /><h2>{widgetName(type, t)}</h2></header>
            <p className="theme-builder-hint">
              {widgetId === undefined
                ? t('widgets.defaultAppearanceHint')
                : t('widgets.instanceAppearanceHint', { id: widgetId })}
            </p>
            <div className="theme-builder-actions">
              {isNativeAndroid && widgetId === undefined && (
                <button type="button" className="theme-builder-action theme-builder-primary" onClick={() => void addWidget()}>
                  <Plus size={15} aria-hidden="true" />{t('widgets.addWidget')}
                </button>
              )}
              <button type="button" className="theme-builder-action theme-builder-primary" onClick={() => void saveConfiguration()} disabled={!isNativeAndroid}>
                {widgetId === undefined ? t('widgets.saveDefault') : t('widgets.saveInstance')}
              </button>
            </div>
          </section>

          <section className="theme-builder-card">
            <header><LayoutGrid size={18} aria-hidden="true" /><h2>{t('widgets.appearance')}</h2></header>
            <p className="theme-builder-hint">{t('widgets.appearanceHint')}</p>
            <div className="widget-builder-fields">
              <ColorField label={t('widgets.backgroundColor')} value={configuration.backgroundColor} onChange={(value) => updateConfiguration({ backgroundColor: value })} />
              <ColorField label={t('widgets.textColor')} value={configuration.textColor} onChange={(value) => updateConfiguration({ textColor: value })} />
              <ColorField label={t('widgets.secondaryColor')} value={configuration.secondaryTextColor} onChange={(value) => updateConfiguration({ secondaryTextColor: value })} />
              <ColorField label={t('widgets.borderColor')} value={configuration.borderColor} onChange={(value) => updateConfiguration({ borderColor: value })} />
              <RangeField label={t('widgets.opacity')} value={configuration.backgroundOpacity} min={20} max={100} suffix="%" onChange={(value) => updateConfiguration({ backgroundOpacity: value })} />
              <label className="widget-builder-field">
                <span>{t('widgets.cornerRadius')}</span>
                <select value={configuration.cornerRadiusDp} onChange={(event) => updateConfiguration({ cornerRadiusDp: Number(event.target.value) as WidgetConfiguration['cornerRadiusDp'] })}>
                  {[0, 8, 16, 24, 32].map((value) => <option value={value} key={value}>{value} dp</option>)}
                </select>
              </label>
              <RangeField label={t('widgets.padding')} value={configuration.paddingDp} min={8} max={24} suffix=" dp" onChange={(value) => updateConfiguration({ paddingDp: value })} />
              <RangeField label={t('widgets.textScale')} value={configuration.textScalePercent} min={85} max={120} suffix="%" onChange={(value) => updateConfiguration({ textScalePercent: value })} />
              {maxVisibleLessons > 1 && <RangeField label={t('widgets.visibleLessons')} value={configuration.visibleLessons} min={1} max={maxVisibleLessons} onChange={(value) => updateConfiguration({ visibleLessons: value })} />}
              <label className="widget-builder-field">
                <span>{t('widgets.border')}</span>
                <select value={configuration.borderStyle} onChange={(event) => updateConfiguration({ borderStyle: event.target.value as WidgetConfiguration['borderStyle'] })}>
                  <option value="outline">{t('widgets.outline')}</option>
                  <option value="none">{t('widgets.noBorder')}</option>
                </select>
              </label>
            </div>
            <div className="widget-builder-toggles">
              <ToggleField label={t('widgets.showDate')} checked={configuration.showDate} onChange={(value) => updateConfiguration({ showDate: value })} />
              <ToggleField label={t('widgets.showUpdated')} checked={configuration.showUpdatedAt} onChange={(value) => updateConfiguration({ showUpdatedAt: value })} />
              {type !== 'schoolDayEnd' && <ToggleField label={t('widgets.showRoom')} checked={configuration.showRoom} onChange={(value) => updateConfiguration({ showRoom: value })} />}
              <ToggleField label={t('widgets.dynamicColors')} checked={configuration.dynamicColors} onChange={(value) => updateConfiguration({ dynamicColors: value })} />
            </div>
            <p className="theme-builder-hint">{t('widgets.dynamicColorsHint')}</p>
          </section>

          <section className="theme-builder-card">
            <header><Download size={18} aria-hidden="true" /><h2>{t('widgets.portable')}</h2></header>
            <p className="theme-builder-hint">{t('widgets.portableHint')}</p>
            <div className="theme-builder-actions">
              <button type="button" className="theme-builder-action" onClick={exportConfiguration}><Download size={15} aria-hidden="true" />{t('widgets.export')}</button>
              <button type="button" className="theme-builder-action" onClick={() => void shareConfiguration()}><Share2 size={15} aria-hidden="true" />{t('widgets.share')}</button>
            </div>
            <label className="widget-builder-field widget-builder-import">
              <span>{t('widgets.import')}</span>
              <textarea rows={5} value={importText} onChange={(event) => setImportText(event.target.value)} placeholder={t('widgets.importPlaceholder')} />
            </label>
            <label className="theme-builder-action widget-builder-file-import">
              {t('widgets.importFile')}
              <input type="file" accept="application/json,.json" onChange={(event) => void importConfigurationFile(event)} />
            </label>
            <button type="button" className="theme-builder-action" onClick={() => applyImportedConfiguration(importText)} disabled={!importText.trim()}>{t('widgets.importButton')}</button>
          </section>
          {error && <p className="settings-inline-error" role="alert">{error}</p>}
          {notice && <p className="settings-inline-notice" role="status">{notice}</p>}
        </div>

        <div className="widget-builder-preview-column">
          <section className="theme-builder-card theme-builder-preview-card">
            <header><LayoutGrid size={18} aria-hidden="true" /><h2>{t('widgets.preview')}</h2></header>
            <p className="theme-builder-hint">{t('widgets.previewHint')}</p>
            <div className={`widget-live-preview widget-live-preview-${type}`} style={previewStyle}>
              <strong className="widget-preview-heading">{widgetName(type, t)}</strong>
              {configuration.showDate && <span className="widget-preview-date">{new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}</span>}
              {type === 'schoolDayEnd' ? (
                <div className="widget-preview-school-end">
                  <strong>15:30</strong>
                  <span>{t('widgets.sample.lastLesson')}: {t('widgets.sample.biology')}</span>
                </div>
              ) : (
                <div className="widget-preview-lessons">
                  {LESSON_SAMPLES.slice(0, Math.min(configuration.visibleLessons, maxVisibleLessons)).map((lesson, index) => (
                  <div className="widget-preview-lesson" key={lesson.subject}>
                    <span className="widget-preview-lesson-title">{t(lesson.subject)}</span>
                    <span className="widget-preview-lesson-detail">
                      {lesson.detail}{configuration.showRoom ? ` · ${lesson.room}` : ''}
                    </span>
                    {type === 'currentLesson' && index === 0
                      ? <span className="widget-preview-badge">{t('widgets.sample.current')}</span>
                      : index === 0 && lesson.badge
                        ? <span className="widget-preview-badge">{t('widgets.sample.changedRoom')}</span>
                        : null}
                  </div>
                  ))}
                </div>
              )}
              {configuration.showUpdatedAt && <span className="widget-preview-updated">{t('widgets.previewUpdated')}</span>}
            </div>
            <p className="theme-builder-credit">{t('widgets.refreshNote')}</p>
            <p className="theme-builder-credit">{t('widgets.previewDisclaimer')}</p>
          </section>
        </div>
      </div>
      <Link to="/widgets" className="theme-builder-link widget-builder-back">{t('widgets.backToWidgets')}</Link>
    </section>
  )
}

function widgetName(type: WidgetType, t: ReturnType<typeof usePreferences>['t']): string {
  switch (type) {
    case 'nextLesson': return t('widgets.nextLesson')
    case 'todaySchedule': return t('widgets.todaySchedule')
    case 'currentLesson': return t('widgets.currentLesson')
    case 'schoolDayEnd': return t('widgets.schoolDayEnd')
  }
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="widget-builder-color-field">
      <span>{label}</span>
      <input type="color" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  )
}

function RangeField({ label, value, min, max, suffix = '', onChange }: {
  label: string
  value: number
  min: number
  max: number
  suffix?: string
  onChange: (value: number) => void
}) {
  return (
    <label className="widget-builder-field">
      <span>{label} <output>{value}{suffix}</output></span>
      <input type="range" min={min} max={max} value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  )
}

function ToggleField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="widget-builder-toggle">
      <span>{label}</span>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
    </label>
  )
}
