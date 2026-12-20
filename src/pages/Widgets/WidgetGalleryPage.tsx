import { useEffect, useState } from 'react'
import { LayoutGrid, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  parseWidgetConfiguration,
  type WidgetConfiguration,
  type WidgetType,
  widgetTypes,
} from '../../lib/widgetConfiguration'
import { isAndroidNative, somtodayBridge } from '../../providers/capacitor/SomtodayBridge'
import { usePreferences } from '../../providers/PreferencesProvider'

interface WidgetInstance {
  type: WidgetType
  widgetId: number
  configuration: WidgetConfiguration
}

export function WidgetGalleryPage() {
  const { t } = usePreferences()
  const [widgets, setWidgets] = useState<WidgetInstance[]>([])
  const [error, setError] = useState<string | null>(null)
  const isNativeAndroid = isAndroidNative()

  useEffect(() => {
    if (!isNativeAndroid) return
    void somtodayBridge.getWidgetBuilderState().then(({ widgets: nativeWidgets }) => {
      setWidgets(nativeWidgets.map((widget) => ({
        ...widget,
        configuration: parseWidgetConfiguration(widget.configuration),
      })))
    }).catch((loadError: unknown) => {
      setError(loadError instanceof Error ? loadError.message : t('widgets.loadError'))
    })
  }, [isNativeAndroid, t])

  function widgetName(type: WidgetType) {
    switch (type) {
      case 'nextLesson': return t('widgets.nextLesson')
      case 'todaySchedule': return t('widgets.todaySchedule')
      case 'currentLesson': return t('widgets.currentLesson')
      case 'schoolDayEnd': return t('widgets.schoolDayEnd')
    }
  }

  function widgetDescription(type: WidgetType) {
    switch (type) {
      case 'nextLesson': return t('widgets.description.nextLesson')
      case 'todaySchedule': return t('widgets.description.todaySchedule')
      case 'currentLesson': return t('widgets.description.currentLesson')
      case 'schoolDayEnd': return t('widgets.description.schoolDayEnd')
    }
  }

  return (
    <section className="settings-page widget-gallery-page" aria-labelledby="widget-gallery-title">
      <header className="page-header">
        <div>
          <span className="page-kicker">{t('widgets.eyebrow')}</span>
          <h1 id="widget-gallery-title">{t('widgets.title')}</h1>
        </div>
      </header>
      <p className="page-subtitle">{t('widgets.gallerySubtitle')}</p>

      {!isNativeAndroid && (
        <div className="settings-section widget-platform-note">
          <LayoutGrid size={20} aria-hidden="true" />
          <p>{t('widgets.androidOnly')}</p>
        </div>
      )}

      <section className="theme-builder-card">
        <header><LayoutGrid size={18} aria-hidden="true" /><h2>{t('widgets.addWidget')}</h2></header>
        <div className="widget-type-grid">
          {widgetTypes.map((type) => (
            <article className="widget-type-card" key={type}>
              <div>
                <h3>{widgetName(type)}</h3>
                <p>{widgetDescription(type)}</p>
              </div>
              <Link to={`/widgets/edit/${type}`} className="theme-builder-action theme-builder-primary">
                <Plus size={15} aria-hidden="true" />{t('widgets.designAndAdd')}
              </Link>
            </article>
          ))}
        </div>
      </section>

      {isNativeAndroid && (
        <section className="theme-builder-card widget-gallery-instances">
          <header><LayoutGrid size={18} aria-hidden="true" /><h2>{t('widgets.existing')}</h2></header>
          {error && <p className="settings-inline-error" role="alert">{error}</p>}
          {widgets.length === 0 && !error && <p className="theme-builder-hint">{t('widgets.noInstalledWidgets')}</p>}
          <div className="widget-instance-list">
            {widgets.map((widget) => (
              <article className="widget-instance-card" key={`${widget.type}-${widget.widgetId}`}>
                <div>
                  <strong>{widgetName(widget.type)}</strong>
                  <span>{t('widgets.instanceNumber', { id: widget.widgetId })}</span>
                </div>
                <Link
                  to={`/widgets/edit/${widget.type}/${widget.widgetId}`}
                  className="theme-builder-action"
                >
                  {t('widgets.editAppearance')}
                </Link>
              </article>
            ))}
          </div>
        </section>
      )}
    </section>
  )
}
