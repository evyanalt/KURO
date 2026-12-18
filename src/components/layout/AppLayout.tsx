import { CalendarDays, Palette, Settings2 } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'

const navigation = [
  { to: '/schedule', label: 'Schedule', icon: CalendarDays },
  { to: '/themes', label: 'Themes', icon: Palette },
  { to: '/settings', label: 'Settings', icon: Settings2 },
]

export function AppLayout() {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <NavLink className="brand" to="/schedule" aria-label="KURO home">
          <img src="/assets/kuro-logo.svg" alt="" className="brand-mark" />
          <span className="brand-name">KURO</span>
        </NavLink>
        <div className="sidebar-label">YOUR SPACE</div>
        <nav className="primary-nav" aria-label="Main navigation">
          {navigation.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `nav-link${isActive ? ' nav-link-active' : ''}`
              }
            >
              <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <span className="connection-dot" />
          <span>Ready for your day</span>
        </div>
      </aside>

      <div className="main-column">
        <header className="mobile-header">
          <NavLink className="brand" to="/schedule" aria-label="KURO home">
            <img src="/assets/kuro-logo.svg" alt="" className="brand-mark" />
            <span className="brand-name">KURO</span>
          </NavLink>
          <span className="mobile-tagline">Your day, in focus</span>
        </header>
        <main className="main-content">
          <Outlet />
        </main>
      </div>

      <nav className="mobile-nav" aria-label="Main navigation">
        {navigation.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `mobile-nav-link${isActive ? ' mobile-nav-link-active' : ''}`
            }
          >
            <span className="mobile-nav-icon">
              <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
            </span>
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
