import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { ThemeProvider } from './components/layout/ThemeContext'
import { HomePage } from './components/ui/HomePage'
import { MorePage } from './components/ui/MorePage'
import { AdminPage } from './features/admin/components/AdminPage'
import { RequireAdmin, RequireAuth } from './features/auth/components/AuthGuards'
import { AuthPage } from './features/auth/components/AuthPage'
import { AuthProvider } from './features/auth/hooks/AuthContext'
import { CalculatorPage } from './features/calculator/components/CalculatorPage'
import { ChatPage } from './features/chat/components/ChatPage'
import { DocsPage } from './features/docs/components/DocsPage'
import { GardenDetailPage } from './features/garden/components/GardenDetailPage'
import { GardenFormPage } from './features/garden/components/GardenFormPage'
import { GardenListPage } from './features/garden/components/GardenListPage'
import { LedgerPage } from './features/ledger/components/LedgerPage'
import { LibraryPage } from './features/library/components/LibraryPage'
import { PlantDetailPage } from './features/library/components/PlantDetailPage'
import { PlannerPage } from './features/planner/components/PlannerPage'
import { PlantDoctorPage } from './features/plantdoctor/components/PlantDoctorPage'
import { SettingsPage } from './features/settings/components/SettingsPage'
import { WeatherPage } from './features/weather/components/WeatherPage'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: 1,
    },
  },
})

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<AppLayout />}>
                <Route index element={<HomePage />} />
                <Route path="/library" element={<LibraryPage />} />
                <Route path="/library/:id" element={<PlantDetailPage />} />
                <Route
                  path="/doctor"
                  element={
                    <RequireAuth>
                      <PlantDoctorPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/plantdoctor"
                  element={
                    <RequireAuth>
                      <PlantDoctorPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/chat"
                  element={
                    <RequireAuth>
                      <ChatPage />
                    </RequireAuth>
                  }
                />
                <Route path="/more" element={<MorePage />} />
                <Route
                  path="/garden"
                  element={
                    <RequireAuth>
                      <GardenListPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/garden/new"
                  element={
                    <RequireAuth>
                      <GardenFormPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/garden/:id"
                  element={
                    <RequireAuth>
                      <GardenDetailPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/garden/:id/edit"
                  element={
                    <RequireAuth>
                      <GardenFormPage />
                    </RequireAuth>
                  }
                />
                <Route path="/weather" element={<WeatherPage />} />
                <Route path="/calculator" element={<CalculatorPage />} />
                <Route
                  path="/ledger"
                  element={
                    <RequireAuth>
                      <LedgerPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/planner"
                  element={
                    <RequireAuth>
                      <PlannerPage />
                    </RequireAuth>
                  }
                />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/auth" element={<AuthPage />} />
                <Route
                  path="/admin"
                  element={
                    <RequireAdmin>
                      <AdminPage />
                    </RequireAdmin>
                  }
                />
                <Route path="/docs" element={<DocsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  )
}

export default App
