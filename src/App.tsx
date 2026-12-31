import { lazy, Suspense } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { OnboardingPage } from './pages/Onboarding/OnboardingPage'
import { LoginPage } from './pages/Login/LoginPage'
import { SchedulePage } from './pages/Schedule/SchedulePage'
import { SettingsPage } from './pages/Settings/SettingsPage'
import { SomtodaySchoolPage } from './pages/Settings/SomtodaySchoolPage'
import { InfoPage } from './pages/Settings/InfoPage'
import { ThemesPage } from './pages/Themes/ThemesPage'
import { ThemeBackgroundsPage } from './pages/Themes/ThemeBackgroundsPage'
import { ThemeDetailsPage } from './pages/Themes/ThemeDetailsPage'
import { HomeworkPage } from './pages/Schoolwork/HomeworkPage'
import { GradesPage } from './pages/Schoolwork/GradesPage'
import { getPendingOnboardingProvider, isOnboardingComplete } from './lib/onboarding'
const ThemeBuilderPage = lazy(() => import('./pages/Themes/ThemeBuilderPage').then((module) => ({
  default: module.ThemeBuilderPage,
})))
const WidgetBuilderPage = lazy(() => import('./pages/Widgets/WidgetBuilderPage').then((module) => ({
  default: module.WidgetBuilderPage,
})))
const WidgetGalleryPage = lazy(() => import('./pages/Widgets/WidgetGalleryPage').then((module) => ({
  default: module.WidgetGalleryPage,
})))

function FirstRunGate() {
  const location = useLocation()
  const isPendingProviderLogin = location.pathname === '/login'
    && getPendingOnboardingProvider() !== null

  if (isOnboardingComplete() || isPendingProviderLogin) return <Outlet />
  return <Navigate to="/onboarding" replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="onboarding" element={<OnboardingPage />} />
      <Route element={<FirstRunGate />}>
        <Route element={<AppLayout />}>
          <Route index element={<Navigate to="/schedule" replace />} />
          <Route path="schedule" element={<SchedulePage />} />
          <Route path="homework" element={<HomeworkPage />} />
          <Route path="grades" element={<GradesPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="settings/school" element={<SomtodaySchoolPage />} />
          <Route path="settings/info" element={<InfoPage />} />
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
      </Route>
    </Routes>
  )
}
