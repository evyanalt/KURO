import { BookOpenCheck, CalendarDays, GraduationCap, Palette, Settings2, UserRound } from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import type { TranslationKey } from '../../lib/translations'
import { AnimatedBackground } from '../common/AnimatedBackground'
import { usePreferences } from '../../providers/PreferencesProvider'

const navigation: { to: string; label: TranslationKey; icon: typeof CalendarDays }[] = [
  { to: '/schedule', label: 'nav.schedule', icon: CalendarDays },
  { to: '/homework', label: 'nav.homework', icon: BookOpenCheck },
  { to: '/grades', label: 'nav.grades', icon: GraduationCap },
  { to: '/themes', label: 'nav.themes', icon: Palette },
  { to: '/settings', label: 'nav.settings', icon: Settings2 },
]

export function AppLayout() {
  const { animatedBackground, paletteColors, resolvedTheme, t } = usePreferences()
  const pathname = useLocation().pathname
  const hidePageBackground = pathname.startsWith('/themes/builder') || pathname === '/themes/backgrounds'

  return (
    <div className="app-shell">
      {!hidePageBackground && (
        <AnimatedBackground
          config={animatedBackground}
          paletteColors={paletteColors}
          lightMode={resolvedTheme === 'light'}
        />
      )}
      <aside className="side-rail">
        <NavLink className="rail-brand" to="/schedule" aria-label={t('app.home')}>
          <img src="/assets/kuro-logo.svg" alt="" />
          <span>KURO</span>
        </NavLink>

        <nav className="rail-nav" aria-label={t('app.navigation')}>
          {navigation.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => `rail-link${isActive ? ' rail-link-active' : ''}`}
              title={t(label)}
            >
              <span className="rail-link-icon"><Icon size={20} strokeWidth={2} aria-hidden="true" /></span>
              <span>{t(label)}</span>
            </NavLink>
          ))}
        </nav>

        <NavLink className="rail-account" to="/login" aria-label={t('schedule.account')}>
          <span><UserRound size={18} aria-hidden="true" /></span>
        </NavLink>
      </aside>

      <main className="app-main">
        <Outlet />
      </main>

      <nav className="mobile-bottom-nav" aria-label={t('app.navigation')}>
        {navigation.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) => `bottom-nav-link${isActive ? ' bottom-nav-link-active' : ''}`}
          >
            <span><Icon size={20} strokeWidth={2} aria-hidden="true" /></span>
            <span>{t(label)}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
