import {
  AlertCircle,
  BookOpen,
  Calculator,
  ChevronRight,
  CloudSun,
  Droplets,
  LogIn,
  MapPin,
  MessageCircle,
  Plus,
  RefreshCw,
  Satellite,
  Wallet,
} from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { getWaterReminderText } from '../../features/garden/api'
import { useMyGardensQuery } from '../../features/garden/hooks/useGardens'
import { getSavedWeatherLocation, mapWeatherError } from '../../features/weather/api'
import { useWeatherQuery } from '../../features/weather/hooks/useWeather'
import { trackSessionActive } from '../../lib/telemetry'
import { describeWeatherCode } from '../../lib/weather'

const QUICK_ACTIONS = [
  { to: '/garden', label: 'แปลงเกษตร / GIS', icon: MapPin },
  { to: '/library', label: 'คลังพืชภาคใต้', icon: BookOpen },
  { to: '/chat', label: 'ผู้ช่วย AI', icon: MessageCircle },
  { to: '/weather', label: 'พยากรณ์อากาศ', icon: CloudSun },
  { to: '/calculator', label: 'เครื่องคำนวณ', icon: Calculator },
  { to: '/ledger', label: 'บัญชีครัวเรือน', icon: Wallet },
] as const

// หน้าแรกของแอป (/): ศูนย์รวมภาพรวมแปลงเกษตร สภาพอากาศ และทางลัดเข้าสู่ระบบ GIS/วิเคราะห์พื้นที่
export function HomePage() {
  const { user, profile } = useAuth()
  const weatherLocation = getSavedWeatherLocation()
  const weatherQuery = useWeatherQuery(weatherLocation)
  const gardensQuery = useMyGardensQuery()

  useEffect(() => {
    trackSessionActive('home')
  }, [])

  const gardens = gardensQuery.data ?? []
  const wateringAlerts = gardens
    .map((g) => ({ garden: g, reminder: getWaterReminderText(g) }))
    .filter((item): item is { garden: (typeof gardens)[number]; reminder: string } =>
      Boolean(item.reminder),
    )

  const displayName =
    profile?.full_name ||
    (typeof user?.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : null)

  return (
    <section className="space-y-4">
      {/* ทักทายผู้ใช้ + ภาพรวมแพลตฟอร์ม */}
      <div className="rounded-3xl border border-emerald-200 bg-emerald-50/80 p-5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            Smart Farm Intelligence • พืชนำร่อง: ยางพาราภาคใต้
          </p>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-stone-900 dark:text-emerald-300">
            <Satellite className="h-3 w-3" />
            Phase 1: โครงสร้างหลัก
          </span>
        </div>
        <h2 className="mt-1.5 text-lg font-bold text-stone-900 dark:text-stone-100">
          {displayName ? `สวัสดีคุณ${displayName}` : 'ยินดีต้อนรับสู่ Smart Farm Intelligence'}
        </h2>
        <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
          จัดการแปลงเกษตร ตรวจสภาพอากาศระดับพื้นที่ และเตรียมความพร้อมติดตามสุขภาพพืชด้วย GIS และดาวเทียม
        </p>

        {!user && (
          <Link
            to="/auth"
            className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            <LogIn className="h-4 w-4" />
            เข้าสู่ระบบ / สมัครสมาชิก
          </Link>
        )}
      </div>

      {/* สถานะการพัฒนา Satellite & GeoAI อย่างตรงไปตรงมา (ไม่มีข้อมูลจำลอง) */}
      <div className="flex items-start gap-3 rounded-2xl border border-stone-200 bg-white p-3.5 text-xs text-stone-600 shadow-sm dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">
        <Satellite className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
        <p>
          <strong className="font-semibold text-stone-900 dark:text-stone-100">
            สถานะระบบวิเคราะห์ดาวเทียม (NDVI/NDMI) & GeoAI:
          </strong>{' '}
          ระบบประมวลผลภาพดาวเทียม Sentinel-2 และแผนที่ขอบเขตแปลงอยู่ระหว่างเชื่อมต่อในเฟส 2–5 คุณสามารถบันทึกแปลงเกษตรและใช้งานเครื่องมือสนับสนุนทั้งหมดได้ตามปกติ
        </p>
      </div>

      {/* สรุปสภาพอากาศวันนี้ */}
      <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
            สภาพอากาศวันนี้
          </h3>
          <Link
            to="/weather"
            className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400"
          >
            ดู 7 วัน
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>

        {weatherQuery.isLoading && (
          <div className="h-16 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800" />
        )}

        {!weatherQuery.isLoading && weatherQuery.isError && (
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-red-50 p-3 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">
            <span className="flex items-center gap-1.5">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {mapWeatherError(weatherQuery.error)}
            </span>
            <button
              type="button"
              onClick={() => void weatherQuery.refetch()}
              className="touch-target inline-flex shrink-0 items-center gap-1 rounded-xl bg-red-600 px-3 text-xs font-semibold text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              ลองใหม่
            </button>
          </div>
        )}

        {!weatherQuery.isLoading && !weatherQuery.isError && weatherQuery.data && (
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-stone-50 p-3.5 dark:bg-stone-950">
            <div>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {weatherQuery.data.locationName}
              </p>
              <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                {describeWeatherCode(weatherQuery.data.currentWeatherCode)} • ความชื้น{' '}
                {Math.round(weatherQuery.data.currentHumidity)}%
              </p>
            </div>
            <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">
              {Math.round(weatherQuery.data.currentTemp)}°C
            </p>
          </div>
        )}
      </div>

      {/* สรุปสวนของฉัน & ตัวเตือนรดน้ำ (เมื่อเข้าสู่ระบบแล้ว) */}
      {user && (
        <div className="space-y-3 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
              สวนของฉัน ({gardens.length} รายการ)
            </h3>
            <Link
              to="/garden"
              className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400"
            >
              ดูทั้งหมด
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          {gardensQuery.isLoading && (
            <div className="h-16 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800" />
          )}

          {!gardensQuery.isLoading && gardensQuery.isError && (
            <div className="flex items-center justify-between gap-2 rounded-2xl bg-red-50 p-3 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">
              <span>ไม่สามารถโหลดข้อมูลสวนได้</span>
              <button
                type="button"
                onClick={() => void gardensQuery.refetch()}
                className="touch-target rounded-xl bg-red-600 px-3 text-xs font-semibold text-white"
              >
                ลองใหม่
              </button>
            </div>
          )}

          {!gardensQuery.isLoading && !gardensQuery.isError && gardens.length === 0 && (
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-stone-50 p-3.5 dark:bg-stone-950">
              <p className="text-xs text-stone-600 dark:text-stone-400">
                ยังไม่มีพืชในสวน เริ่มเพิ่มพืชต้นแรกได้เลย
              </p>
              <Link
                to="/garden/new"
                className="touch-target inline-flex shrink-0 items-center gap-1 rounded-xl bg-emerald-700 px-3 text-xs font-semibold text-white"
              >
                <Plus className="h-4 w-4" />
                เพิ่มพืช
              </Link>
            </div>
          )}

          {!gardensQuery.isLoading && !gardensQuery.isError && gardens.length > 0 && (
            <>
              {wateringAlerts.length > 0 ? (
                <div className="space-y-2">
                  {wateringAlerts.slice(0, 3).map(({ garden, reminder }) => (
                    <Link
                      key={garden.id}
                      to={`/garden/${garden.id}`}
                      className="touch-target flex items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs dark:border-amber-900/60 dark:bg-amber-950/40"
                    >
                      <span className="truncate font-semibold text-stone-900 dark:text-stone-100">
                        {garden.name}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 font-medium text-amber-800 dark:text-amber-300">
                        <Droplets className="h-3.5 w-3.5" />
                        {reminder}
                      </span>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="rounded-2xl bg-emerald-50/70 p-3 text-xs font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                  พืชทุกต้นในสวนดูแลครบตามกำหนดแล้ว
                </p>
              )}
            </>
          )}
        </div>
      )}

      {/* เมนูลัด */}
      <div className="space-y-2">
        <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">เมนูลัด</h3>
        <div className="grid grid-cols-2 gap-2.5">
          {QUICK_ACTIONS.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="touch-target flex items-center gap-2.5 rounded-2xl border border-stone-200 bg-white p-3.5 text-sm font-semibold text-stone-800 shadow-sm transition-colors hover:border-emerald-300 hover:bg-emerald-50/40 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-100 dark:hover:border-emerald-800 dark:hover:bg-emerald-950/30"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                <Icon className="h-5 w-5" />
              </span>
              <span className="truncate">{label}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
