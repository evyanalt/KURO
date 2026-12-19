import React from 'react'
import ReactDOM from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import { PreferencesProvider } from './providers/PreferencesProvider'
import { ScheduleProfilesProvider } from './providers/ScheduleProfilesProvider'
import { ThemeLibraryProvider } from './providers/ThemeLibraryProvider'
import { SchoolworkProvider } from './providers/SchoolworkProvider'
import App from './App'
import './styles/index.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
    },
  },
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <PreferencesProvider>
        <ScheduleProfilesProvider>
          <ThemeLibraryProvider>
            <SchoolworkProvider>
              <BrowserRouter>
                <App />
              </BrowserRouter>
            </SchoolworkProvider>
          </ThemeLibraryProvider>
        </ScheduleProfilesProvider>
      </PreferencesProvider>
    </QueryClientProvider>
  </React.StrictMode>,
)
