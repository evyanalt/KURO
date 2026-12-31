import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { LoginPage } from './pages/Login/LoginPage'
import { SchedulePage } from './pages/Schedule/SchedulePage'
import { SettingsPage } from './pages/Settings/SettingsPage'
import { SomtodaySchoolPage } from './pages/Settings/SomtodaySchoolPage'
import { ThemesPage } from './pages/Themes/ThemesPage'
import { ThemeBackgroundsPage } from './pages/Themes/ThemeBackgroundsPage'
import { ThemeDetailsPage } from './pages/Themes/ThemeDetailsPage'
import { HomeworkPage } from './pages/Schoolwork/HomeworkPage'
import { GradesPage } from './pages/Schoolwork/GradesPage'
const ThemeBuilderPage = lazy(() => import('./pages/Themes/ThemeBuilderPage').then((module) => ({
  default: module.ThemeBuilderPage,
})))
const WidgetBuilderPage = lazy(() => import('./pages/Widgets/WidgetBuilderPage').then((module) => ({
  default: module.WidgetBuilderPage,
})))
const WidgetGalleryPage = lazy(() => import('./pages/Widgets/WidgetGalleryPage').then((module) => ({
  default: module.WidgetGalleryPage,
})))

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Navigate to="/schedule" replace />} />
        <Route path="schedule" element={<SchedulePage />} />
        <Route path="homework" element={<HomeworkPage />} />
        <Route path="grades" element={<GradesPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="settings/school" element={<SomtodaySchoolPage />} />
        <Route path="widgets" element={<Suspense fallback={null}><WidgetGalleryPage /></Suspense>} />
        <Route path="widgets/edit/:type" element={<Suspense fallback={null}><WidgetBuilderPage /></Suspense>} />
        <Route path="widgets/edit/:type/:widgetId" element={<Suspense fallback={null}><WidgetBuilderPage /></Suspense>} />
        <Route path="themes" element={<ThemesPage />} />
        <Route path="themes/backgrounds" element={<ThemeBackgroundsPage />} />
        <Route path="themes/builder" element={<Suspense fallback={null}><ThemeBuilderPage /></Suspense>} />
        <Route path="themes/builder/:themeId" element={<Suspense fallback={null}><ThemeBuilderPage /></Suspense>} />
        <Route path="themes/:themeId" element={<ThemeDetailsPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="*" element={<Navigate to="/schedule" replace />} />
      </Route>
    </Routes>
  )
}
