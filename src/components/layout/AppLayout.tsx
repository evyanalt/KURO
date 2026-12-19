import { CalendarDays, Palette, Settings2 } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import type { TranslationKey } from '../../lib/translations'
import { usePreferences } from '../../providers/PreferencesProvider'

const navigation: { to: string; label: TranslationKey; icon: typeof CalendarDays }[] = [
  { to: '/schedule', label: 'nav.schedule', icon: CalendarDays },
  { to: '/themes', label: 'nav.themes', icon: Palette },
  { to: '/settings', label: 'nav.settings', icon: Settings2 },
]

export function AppLayout() {
  const { t } = usePreferences()

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <NavLink className="brand" to="/schedule" aria-label={t('app.home')}>
          <img src="/assets/kuro-logo.svg" alt="" className="brand-mark" />
          <span className="brand-name">KURO</span>
        </NavLink>
        <div className="sidebar-label">{t('app.navGroup')}</div>
        <nav className="primary-nav" aria-label={t('app.navigation')}>
          {navigation.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `nav-link${isActive ? ' nav-link-active' : ''}`
              }
            >
              <span className="nav-link-icon"><Icon size={19} strokeWidth={1.9} aria-hidden="true" /></span>
              <span>{t(label)}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <span className="connection-dot" />
          <span>{t('app.ready')}</span>
        </div>
      </aside>

      <div className="main-column">
        <header className="mobile-header">
          <NavLink className="brand" to="/schedule" aria-label={t('app.home')}>
            <img src="/assets/kuro-logo.svg" alt="" className="brand-mark" />
            <span className="brand-name">KURO</span>
          </NavLink>
          <span className="mobile-tagline">{t('app.tagline')}</span>
        </header>
        <main className="main-content">
          <Outlet />
        </main>
      </div>

      <nav className="mobile-nav" aria-label={t('app.navigation')}>
        {navigation.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `mobile-nav-link${isActive ? ' mobile-nav-link-active' : ''}`
            }
          >
            <span className="mobile-nav-icon">
              <Icon size={19} strokeWidth={1.9} aria-hidden="true" />
            </span>
            <span>{t(label)}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
