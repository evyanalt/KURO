import { Languages, Monitor, Moon, Palette, RotateCcw, Sun } from 'lucide-react'
import { usePreferences } from '../../providers/PreferencesProvider'
import { defaultSeedColor } from '../../lib/theme'
import { ScheduleProfilesPanel } from './ScheduleProfilesPanel'

export function SettingsPage() {
  const { language, seedColor, setLanguage, setSeedColor, setTheme, t, theme } = usePreferences()

  return (
    <section className="settings-page" aria-labelledby="settings-title">
      <header className="page-header">
        <div>
          <span className="page-kicker">{t('settings.eyebrow')}</span>
          <h1 id="settings-title">{t('settings.title')}</h1>
        </div>
      </header>
      <p className="page-subtitle">{t('settings.subtitle')}</p>

      <section className="settings-section">
        <div className="settings-section-heading">
          <span><Languages size={20} aria-hidden="true" /></span>
          <div>
            <h2>{t('settings.language')}</h2>
            <p>{t('settings.languageHint')}</p>
          </div>
        </div>
        <select
          id="language-select"
          className="settings-select"
          value={language}
          onChange={(event) => setLanguage(event.target.value === 'en' ? 'en' : 'nl')}
        >
          <option value="nl">{t('settings.dutch')}</option>
          <option value="en">{t('settings.english')}</option>
        </select>
      </section>

      <section className="settings-section">
        <div className="settings-section-heading">
          <span><Palette size={20} aria-hidden="true" /></span>
          <div>
            <h2>{t('settings.theme')}</h2>
            <p>{t('settings.themeHint')}</p>
          </div>
        </div>
        <div className="theme-choice" role="group" aria-label={t('settings.theme')}>
          <button type="button" className={theme === 'light' ? 'theme-choice-active' : ''} aria-pressed={theme === 'light'} onClick={() => setTheme('light')}>
            <Sun size={18} aria-hidden="true" />
            {t('settings.light')}
          </button>
          <button type="button" className={theme === 'dark' ? 'theme-choice-active' : ''} aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}>
            <Moon size={18} aria-hidden="true" />
            {t('settings.dark')}
          </button>
          <button type="button" className={theme === 'system' ? 'theme-choice-active' : ''} aria-pressed={theme === 'system'} onClick={() => setTheme('system')}>
            <Monitor size={18} aria-hidden="true" />
            {t('settings.system')}
          </button>
        </div>
      </section>

      <section className="settings-section">
        <div className="settings-section-heading">
          <span><Palette size={20} aria-hidden="true" /></span>
          <div>
            <h2>{t('settings.seedColor')}</h2>
            <p>{t('settings.seedColorHint')}</p>
          </div>
        </div>
        <div className="seed-color-control">
          <label className="seed-color-picker">
            <input
              type="color"
              value={seedColor}
              onChange={(event) => setSeedColor(event.target.value)}
              aria-label={t('settings.seedColor')}
            />
            <span>{seedColor.toUpperCase()}</span>
          </label>
          <button
            type="button"
            className="seed-color-reset"
            onClick={() => setSeedColor(defaultSeedColor)}
            disabled={seedColor === defaultSeedColor}
          >
            <RotateCcw size={15} aria-hidden="true" />
            {t('settings.resetSeedColor')}
          </button>
        </div>
      </section>

      <ScheduleProfilesPanel />
    </section>
  )
}
