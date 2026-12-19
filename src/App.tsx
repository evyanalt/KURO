import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { LoginPage } from './pages/Login/LoginPage'
import { SchedulePage } from './pages/Schedule/SchedulePage'
import { SettingsPage } from './pages/Settings/SettingsPage'
import { ThemesPage } from './pages/Themes/ThemesPage'
import { ThemeDetailsPage } from './pages/Themes/ThemeDetailsPage'

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Navigate to="/schedule" replace />} />
        <Route path="schedule" element={<SchedulePage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="themes" element={<ThemesPage />} />
        <Route path="themes/:themeId" element={<ThemeDetailsPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="*" element={<Navigate to="/schedule" replace />} />
      </Route>
    </Routes>
  )
}
