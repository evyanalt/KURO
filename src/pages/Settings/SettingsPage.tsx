import { Moon, Sun } from 'lucide-react'
import { usePreferences } from '../../providers/PreferencesProvider'

export function SettingsPage() {
  const { language, setLanguage, setTheme, t, theme } = usePreferences()

  return (
    <section className="settings-page" aria-labelledby="settings-title">
      <div className="page-eyebrow">{t('settings.eyebrow')}</div>
      <h1 id="settings-title">{t('settings.title')}</h1>
      <p className="page-subtitle">{t('settings.subtitle')}</p>

      <div className="settings-card">
        <div className="settings-card-heading">
          <div className="settings-card-icon"><Sun size={21} aria-hidden="true" /></div>
          <div>
            <h2>{t('settings.preferences')}</h2>
            <p>{t('settings.preferencesDetail')}</p>
          </div>
        </div>

        <div className="preference-row">
          <div className="preference-copy">
            <label htmlFor="language-select">{t('settings.language')}</label>
            <span>{t('settings.languageHint')}</span>
          </div>
          <select
            id="language-select"
            className="preference-select"
            value={language}
            onChange={(event) => setLanguage(event.target.value === 'en' ? 'en' : 'nl')}
          >
            <option value="nl">{t('settings.dutch')}</option>
            <option value="en">{t('settings.english')}</option>
          </select>
        </div>

        <div className="preference-row">
          <div className="preference-copy">
            <span>{t('settings.theme')}</span>
            <span>{t('settings.themeHint')}</span>
          </div>
          <div className="theme-options" role="group" aria-label={t('settings.theme')}>
            <button
              className={`theme-option${theme === 'light' ? ' theme-option-active' : ''}`}
              type="button"
              aria-pressed={theme === 'light'}
              onClick={() => setTheme('light')}
            >
              <Sun size={17} aria-hidden="true" />
              {t('settings.light')}
            </button>
            <button
              className={`theme-option${theme === 'dark' ? ' theme-option-active' : ''}`}
              type="button"
              aria-pressed={theme === 'dark'}
              onClick={() => setTheme('dark')}
            >
              <Moon size={17} aria-hidden="true" />
              {t('settings.dark')}
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
