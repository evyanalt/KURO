import { useState } from 'react'
import { ArrowRight, ExternalLink, LogIn } from 'lucide-react'
import { usePreferences } from '../../providers/PreferencesProvider'
import {
  getActiveProviderId,
  setActiveProviderId,
} from '../../providers/activeProvider'
import type { ScheduleProviderId } from '../../providers/types'

export function LoginPage() {
  const { t } = usePreferences()
  const [activeProvider, setActiveProvider] = useState<ScheduleProviderId>(getActiveProviderId)

  function selectProvider(providerId: ScheduleProviderId) {
    setActiveProviderId(providerId)
    setActiveProvider(providerId)
  }

  return (
    <section className="login-page">
      <header className="page-header">
        <div>
          <span className="page-kicker">{t('login.eyebrow')}</span>
          <h1>{t('login.title')}</h1>
        </div>
        <span className="header-icon"><LogIn size={21} aria-hidden="true" /></span>
      </header>
      <p className="page-subtitle">{t('login.description')}</p>
      <p className="login-status-note" role="note">{t('login.notAvailable')}</p>

      <div className="provider-grid">
        <article className="provider-card">
          <div className="provider-mark provider-mark-mock">M</div>
          <div>
            <h2>Demo</h2>
            <p>{t('login.mockDetail')}</p>
            <span className="provider-status-badge">
              {activeProvider === 'mock' ? t('login.active') : t('login.available')}
            </span>
          </div>
          <button type="button" onClick={() => selectProvider('mock')}>
            <span>{activeProvider === 'mock' ? t('login.active') : t('login.useMock')}</span>
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        </article>
        <article className="provider-card">
          <div className="provider-mark provider-mark-somtoday">S</div>
          <div>
            <h2>Somtoday</h2>
            <p>{t('login.somtodayDetail')}</p>
            <span className="provider-status-badge">{t('settings.notConnected')}</span>
          </div>
          <button type="button" onClick={() => selectProvider('somtoday')} disabled>
            <span>{t('login.connect')}</span>
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        </article>
        <article className="provider-card">
          <div className="provider-mark provider-mark-zermelo">Z</div>
          <div>
            <h2>Zermelo</h2>
            <p>{t('login.zermeloDetail')}</p>
            <span className="provider-status-badge">{t('settings.notConnected')}</span>
          </div>
          <button type="button" disabled>
            <span>{t('login.connect')}</span>
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        </article>
      </div>
      <a className="provider-reference" href="https://github.com/evyanalt/KURO" target="_blank" rel="noreferrer">
        <ExternalLink size={15} aria-hidden="true" />
        KURO on GitHub
      </a>
    </section>
  )
}
