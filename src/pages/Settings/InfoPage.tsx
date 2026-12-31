import { ArrowLeft, ExternalLink, Github, Heart, MessageCircle, Package, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { usePreferences } from '../../providers/PreferencesProvider'

export function InfoPage() {
  const { language, t } = usePreferences()
  const buildDate = Number.isNaN(Date.parse(__KURO_BUILD_INFO__.buildDate))
    ? __KURO_BUILD_INFO__.buildDate
    : new Intl.DateTimeFormat(language === 'nl' ? 'nl-NL' : 'en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(__KURO_BUILD_INFO__.buildDate))

  return (
    <section className="settings-page info-page" aria-labelledby="info-title">
      <Link className="theme-back-link" to="/settings">
        <ArrowLeft size={17} aria-hidden="true" />
        {t('settings.backToSettings')}
      </Link>
      <header className="page-header">
        <div>
          <span className="page-kicker">{t('settings.infoEyebrow')}</span>
          <h1 id="info-title">{t('settings.info')}</h1>
        </div>
      </header>
      <p className="page-subtitle">{t('settings.infoSubtitle')}</p>

      <section className="info-personal-note" aria-labelledby="info-note-title">
        <span className="info-personal-note-icon"><Heart size={20} aria-hidden="true" /></span>
        <div>
          <span>{t('settings.personalNoteKicker')}</span>
          <h2 id="info-note-title">{t('settings.personalNoteTitle')}</h2>
          <p>{t('settings.personalNote')}</p>
        </div>
      </section>

      <section className="info-project-card" aria-label={t('settings.aboutProject')}>
        <div className="info-project-mark" aria-hidden="true">
          <img src="/assets/kuro-logo.svg" alt="" />
        </div>
        <div>
          <span>{t('settings.aboutProject')}</span>
          <h2>KURO</h2>
          <p>{t('settings.projectDescription')}</p>
        </div>
        <span className="info-alpha-badge">{t('settings.activeDevelopment')}</span>
      </section>

      <section className="info-build-grid" aria-label={t('settings.buildInfo')}>
        <article className="info-build-card">
          <span><Package size={18} aria-hidden="true" /></span>
          <div>
            <small>{t('settings.buildVersion')}</small>
            <strong>{__KURO_BUILD_INFO__.versionName}</strong>
          </div>
        </article>
        <article className="info-build-card">
          <span>#</span>
          <div>
            <small>{t('settings.buildCode')}</small>
            <strong>{__KURO_BUILD_INFO__.versionCode}</strong>
          </div>
        </article>
        <article className="info-build-card">
          <span><Github size={18} aria-hidden="true" /></span>
          <div>
            <small>{t('settings.buildCommit')}</small>
            <strong>{__KURO_BUILD_INFO__.commit}</strong>
          </div>
        </article>
        <article className="info-build-card">
          <span>{t('settings.buildDateShort')}</span>
          <div>
            <small>{t('settings.buildDate')}</small>
            <strong>{buildDate}</strong>
          </div>
        </article>
      </section>

      <section className="info-links" aria-labelledby="info-links-title">
        <div className="info-links-heading">
          <div>
            <span>{t('settings.community')}</span>
            <h2 id="info-links-title">{t('settings.findUs')}</h2>
          </div>
        </div>
        <div className="info-link-grid">
          <a href="https://github.com/evyanalt/KURO" target="_blank" rel="noreferrer">
            <span><Github size={20} aria-hidden="true" /></span>
            <div>
              <strong>GitHub</strong>
              <small>{t('settings.githubDescription')}</small>
            </div>
            <ExternalLink size={16} aria-hidden="true" />
          </a>
          <a href="https://discord.gg/2BMdZQ75Nb" target="_blank" rel="noreferrer">
            <span><MessageCircle size={20} aria-hidden="true" /></span>
            <div>
              <strong>Discord</strong>
              <small>{t('settings.discordDescription')}</small>
            </div>
            <ExternalLink size={16} aria-hidden="true" />
          </a>
          <a href="https://reactbits.dev/" target="_blank" rel="noreferrer">
            <span><Sparkles size={20} aria-hidden="true" /></span>
            <div>
              <strong>React Bits</strong>
              <small>{t('settings.reactBitsDescription')}</small>
            </div>
            <ExternalLink size={16} aria-hidden="true" />
          </a>
        </div>
      </section>
    </section>
  )
}
