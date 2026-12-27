import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AdminLayout } from './components/layout/AdminLayout'
import { ThemeProvider } from './components/layout/ThemeContext'
import { UserLayout } from './components/layout/UserLayout'
import { HomePage } from './components/ui/HomePage'
import { MorePage } from './components/ui/MorePage'
import { RequireAdmin, RequireAuth } from './features/auth/components/AuthGuards'
import { AuthPage } from './features/auth/components/AuthPage'
import { AuthProvider } from './features/auth/hooks/AuthContext'
import { CalculatorPage } from './features/calculator/components/CalculatorPage'
import { ChatPage } from './features/chat/components/ChatPage'
import { GardenDetailPage } from './features/garden/components/GardenDetailPage'
import { GardenFormPage } from './features/garden/components/GardenFormPage'
import { GardenListPage } from './features/garden/components/GardenListPage'
import { LedgerPage } from './features/ledger/components/LedgerPage'
import { LibraryPage } from './features/library/components/LibraryPage'
import { PlannerPage } from './features/planner/components/PlannerPage'
import { SettingsPage } from './features/settings/components/SettingsPage'
import { WeatherPage } from './features/weather/components/WeatherPage'

// แยก Bundle ของหน้าหนัก (Mermaid/Docs, Charts, Admin Workspace และหน้าเก่า) ด้วย Lazy Loading
const PlantDetailPage = lazy(() =>
  import('./features/library/components/PlantDetailPage').then((m) => ({
    default: m.PlantDetailPage,
  })),
)
const AdminPage = lazy(() =>
  import('./features/admin/components/AdminPage').then((m) => ({ default: m.AdminPage })),
)
const PlotAnalysisPage = lazy(() =>
  import('./features/satellite/components/PlotAnalysisPage').then((m) => ({
    default: m.PlotAnalysisPage,
  })),
)
const DocsPage = lazy(() =>
  import('./features/docs/components/DocsPage').then((m) => ({ default: m.DocsPage })),
)
const PlantDoctorPage = lazy(() =>
  import('./features/plantdoctor/components/PlantDoctorPage').then((m) => ({
    default: m.PlantDoctorPage,
  })),
)

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-[45vh] items-center justify-center gap-2 text-stone-600 dark:text-stone-300">
      <Loader2 className="h-6 w-6 animate-spin text-emerald-700 dark:text-emerald-400" />
      <span className="text-sm font-medium">กำลังโหลดหน้า...</span>
    </div>
  )
}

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
              {/* User Workspace */}
              <Route element={<UserLayout />}>
                <Route index element={<HomePage />} />
                <Route path="/library" element={<LibraryPage />} />
                <Route
                  path="/library/:id"
                  element={
                    <Suspense fallback={<RouteLoadingFallback />}>
                      <PlantDetailPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/doctor"
                  element={
                    <RequireAuth>
                      <Suspense fallback={<RouteLoadingFallback />}>
                        <PlantDoctorPage />
                      </Suspense>
                    </RequireAuth>
                  }
                />
                <Route
                  path="/plantdoctor"
                  element={
                    <RequireAuth>
                      <Suspense fallback={<RouteLoadingFallback />}>
                        <PlantDoctorPage />
                      </Suspense>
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
                <Route
                  path="/analysis"
                  element={
                    <RequireAuth>
                      <Suspense fallback={<RouteLoadingFallback />}>
                        <PlotAnalysisPage />
                      </Suspense>
                    </RequireAuth>
                  }
                />
                <Route
                  path="/plots/:plotId/analysis"
                  element={
                    <RequireAuth>
                      <Suspense fallback={<RouteLoadingFallback />}>
                        <PlotAnalysisPage />
                      </Suspense>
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
                  path="/docs"
                  element={
                    <Suspense fallback={<RouteLoadingFallback />}>
                      <DocsPage />
                    </Suspense>
                  }
                />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>

              {/* Admin Workspace (Desktop Sidebar + เต็มความกว้างหน้าจอ แยกจาก User Layout) */}
              <Route
                path="/admin"
                element={
                  <RequireAdmin>
                    <AdminLayout />
                  </RequireAdmin>
                }
              >
                <Route
                  index
                  element={
                    <Suspense fallback={<RouteLoadingFallback />}>
                      <AdminPage />
                    </Suspense>
                  }
                />
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  )
}

export default App
