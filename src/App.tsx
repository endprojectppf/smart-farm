import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react'
import { Component, lazy, Suspense, type ErrorInfo, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AdminLayout } from './components/layout/AdminLayout'
import { ThemeProvider } from './components/layout/ThemeContext'
import { UserLayout } from './components/layout/UserLayout'
import { OverlayProvider } from './components/overlay/OverlayManager'
import { HomePage } from './components/ui/HomePage'
import { RequireAdmin, RequireAuth } from './features/auth/components/AuthGuards'
import { AuthPage } from './features/auth/components/AuthPage'
import { AuthProvider } from './features/auth/hooks/AuthContext'
import { LibraryPage } from './features/library/components/LibraryPage'

// แยก Bundle ของหน้าย่อยและหน้าหนัก (Leaflet, Recharts, Mermaid/Docs, Admin) ด้วย Lazy Loading
const MorePage = lazy(() =>
  import('./components/ui/MorePage').then((m) => ({ default: m.MorePage })),
)
const ChatPage = lazy(() =>
  import('./features/chat/components/ChatPage').then((m) => ({ default: m.ChatPage })),
)
const GardenListPage = lazy(() =>
  import('./features/garden/components/GardenListPage').then((m) => ({
    default: m.GardenListPage,
  })),
)
const GardenDetailPage = lazy(() =>
  import('./features/garden/components/GardenDetailPage').then((m) => ({
    default: m.GardenDetailPage,
  })),
)
const GardenFormPage = lazy(() =>
  import('./features/garden/components/GardenFormPage').then((m) => ({
    default: m.GardenFormPage,
  })),
)
const WeatherPage = lazy(() =>
  import('./features/weather/components/WeatherPage').then((m) => ({ default: m.WeatherPage })),
)
const CalculatorPage = lazy(() =>
  import('./features/calculator/components/CalculatorPage').then((m) => ({
    default: m.CalculatorPage,
  })),
)
const LedgerPage = lazy(() =>
  import('./features/ledger/components/LedgerPage').then((m) => ({ default: m.LedgerPage })),
)
const PlannerPage = lazy(() =>
  import('./features/planner/components/PlannerPage').then((m) => ({ default: m.PlannerPage })),
)
const SettingsPage = lazy(() =>
  import('./features/settings/components/SettingsPage').then((m) => ({ default: m.SettingsPage })),
)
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

interface RouteErrorBoundaryState {
  hasError: boolean
}

class RouteErrorBoundary extends Component<{ children: ReactNode }, RouteErrorBoundaryState> {
  state: RouteErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): RouteErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('RouteErrorBoundary caught:', error.message, info.componentStack)
  }

  private handleHardReload = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations()
        await Promise.all(regs.map((r) => r.unregister()))
      }
      if ('caches' in window) {
        const keys = await caches.keys()
        await Promise.all(keys.map((k) => caches.delete(k)))
      }
    } catch {
      // ข้ามหากเบราว์เซอร์จำกัด Cache Storage
    }
    window.location.reload()
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto my-10 max-w-md rounded-3xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-900/60 dark:bg-red-950/40">
          <AlertCircle className="mx-auto h-8 w-8 text-red-600 dark:text-red-400" />
          <h2 className="mt-2 text-base font-bold text-red-900 dark:text-red-100">
            ไม่สามารถโหลดหน้านี้ได้
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-red-800 dark:text-red-200">
            ระบบอาจมีการอัปเดตเวอร์ชันใหม่ระหว่างเปิดหน้าเว็บ กดปุ่มด้านล่างเพื่อล้างแคชและโหลดใหม่อีกครั้ง
          </p>
          <button
            type="button"
            onClick={() => void this.handleHardReload()}
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-red-600 px-5 text-sm font-semibold text-white hover:bg-red-700"
          >
            <RefreshCw className="h-4 w-4" />
            ล้างแคชและโหลดหน้าใหม่
          </button>
        </div>
      )
    }
    return this.props.children
  }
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
            <OverlayProvider>
              <RouteErrorBoundary>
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
                      <Suspense fallback={<RouteLoadingFallback />}>
                        <ChatPage />
                      </Suspense>
                    </RequireAuth>
                  }
                />
                <Route
                  path="/more"
                  element={
                    <Suspense fallback={<RouteLoadingFallback />}>
                      <MorePage />
                    </Suspense>
                  }
                />
                <Route
                  path="/garden"
                  element={
                    <RequireAuth>
                      <Suspense fallback={<RouteLoadingFallback />}>
                        <GardenListPage />
                      </Suspense>
                    </RequireAuth>
                  }
                />
                <Route
                  path="/garden/new"
                  element={
                    <RequireAuth>
                      <Suspense fallback={<RouteLoadingFallback />}>
                        <GardenFormPage />
                      </Suspense>
                    </RequireAuth>
                  }
                />
                <Route
                  path="/garden/:id"
                  element={
                    <RequireAuth>
                      <Suspense fallback={<RouteLoadingFallback />}>
                        <GardenDetailPage />
                      </Suspense>
                    </RequireAuth>
                  }
                />
                <Route
                  path="/garden/:id/edit"
                  element={
                    <RequireAuth>
                      <Suspense fallback={<RouteLoadingFallback />}>
                        <GardenFormPage />
                      </Suspense>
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
                <Route
                  path="/weather"
                  element={
                    <Suspense fallback={<RouteLoadingFallback />}>
                      <WeatherPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/calculator"
                  element={
                    <Suspense fallback={<RouteLoadingFallback />}>
                      <CalculatorPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/ledger"
                  element={
                    <RequireAuth>
                      <Suspense fallback={<RouteLoadingFallback />}>
                        <LedgerPage />
                      </Suspense>
                    </RequireAuth>
                  }
                />
                <Route
                  path="/planner"
                  element={
                    <RequireAuth>
                      <Suspense fallback={<RouteLoadingFallback />}>
                        <PlannerPage />
                      </Suspense>
                    </RequireAuth>
                  }
                />
                <Route
                  path="/settings"
                  element={
                    <Suspense fallback={<RouteLoadingFallback />}>
                      <SettingsPage />
                    </Suspense>
                  }
                />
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
              </RouteErrorBoundary>
            </OverlayProvider>
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  )
}

export default App
