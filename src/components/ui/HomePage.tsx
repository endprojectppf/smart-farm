import {
  AlertCircle,
  AlertTriangle,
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
} from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { getWaterReminderText } from '../../features/garden/api'
import type { OverviewPlotFeature } from '../../features/garden/components/PlotOverviewMap'
import { useMyGardensQuery } from '../../features/garden/hooks/useGardens'
import { FARM_CROP_LABELS } from '../../features/garden/types'
import { useMyPlotsSummaryQuery } from '../../features/satellite/hooks/useSatellite'
import { getSavedWeatherLocation, mapWeatherError } from '../../features/weather/api'
import { useWeatherQuery } from '../../features/weather/hooks/useWeather'
import { ANOMALY_TYPE_LABELS, SEVERITY_META } from '../../lib/geoai'
import { trackSessionActive } from '../../lib/telemetry'
import { describeWeatherCode } from '../../lib/weather'

const PlotOverviewMap = lazy(() =>
  import('../../features/garden/components/PlotOverviewMap').then((m) => ({
    default: m.PlotOverviewMap,
  })),
)

const QUICK_ACTIONS = [
  { to: '/garden', label: 'แปลงเกษตร / GIS', icon: MapPin },
  { to: '/analysis', label: 'วิเคราะห์ดาวเทียม', icon: Satellite },
  { to: '/library', label: 'คลังพืชภาคใต้', icon: BookOpen },
  { to: '/chat', label: 'ผู้ช่วย AI', icon: MessageCircle },
  { to: '/weather', label: 'พยากรณ์อากาศ', icon: CloudSun },
  { to: '/calculator', label: 'เครื่องคำนวณ', icon: Calculator },
] as const

// หน้าแรกของแอป (/): ศูนย์รวมภาพรวมสุขภาพแปลง (NDVI/NDMI), สภาพอากาศ, แจ้งเตือน และทางลัดเครื่องมือ
export function HomePage() {
  const navigate = useNavigate()
  const { user, profile } = useAuth()
  const weatherLocation = getSavedWeatherLocation()
  const weatherQuery = useWeatherQuery(weatherLocation)
  const gardensQuery = useMyGardensQuery()
  const plotsSummaryQuery = useMyPlotsSummaryQuery()

  useEffect(() => {
    trackSessionActive('home')
  }, [])

  const gardens = gardensQuery.data ?? []
  const plotSummaries = plotsSummaryQuery.data ?? []

  const overviewPlots = useMemo<OverviewPlotFeature[]>(() => {
    const gList = gardensQuery.data ?? []
    const sList = plotsSummaryQuery.data ?? []
    const summaryByGarden = new Map(sList.map((s) => [s.plot.garden_id, s]))
    return gList.map((g) => {
      const p = g.farm_plots?.[0] ?? null
      const summary = summaryByGarden.get(g.id)
      const areaRai = p?.calculated_area_rai ?? g.area_rai ?? null
      return {
        id: p?.id ?? g.id,
        plotId: p?.id ?? null,
        gardenId: g.id,
        name: g.name,
        subtitle: p ? FARM_CROP_LABELS[p.crop_type] : g.plants?.name ?? null,
        areaRai: areaRai != null && Number(areaRai) > 0 ? Number(areaRai) : null,
        provinceDistrict: [p?.district, p?.province].filter(Boolean).join(', ') || g.location_note,
        lat: p?.centroid_lat ?? g.lat,
        lon: p?.centroid_lon ?? g.lon,
        boundaryGeoJson: p?.boundary_geojson ?? null,
        ndviMean: summary?.latestIndex?.ndvi_mean != null ? Number(summary.latestIndex.ndvi_mean) : null,
        ndmiMean: summary?.latestIndex?.ndmi_mean != null ? Number(summary.latestIndex.ndmi_mean) : null,
        severity: summary?.latestAnomaly?.severity ?? null,
        isDemo: Boolean(summary?.latestIndex?.is_demo || summary?.latestAnomaly?.is_demo),
      }
    })
  }, [gardensQuery.data, plotsSummaryQuery.data])

  const hasMapCoordinates = overviewPlots.some((p) => p.lat != null || p.boundaryGeoJson)
  const urgentAnomalies = plotSummaries.filter(
    (s) => s.latestAnomaly?.severity === 'alert' || s.latestAnomaly?.severity === 'critical',
  )
  const totalRai = gardens.reduce((sum, g) => {
    const pRai = g.farm_plots?.[0]?.calculated_area_rai ?? g.area_rai ?? 0
    return sum + Number(pRai || 0)
  }, 0)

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
            GIS + Sentinel-2 + GeoAI
          </span>
        </div>
        <h2 className="mt-1.5 text-lg font-bold text-stone-900 dark:text-stone-100">
          {displayName ? `สวัสดีคุณ${displayName}` : 'ยินดีต้อนรับสู่ Smart Farm Intelligence'}
        </h2>
        <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
          จัดการขอบเขตแปลง GIS วิเคราะห์ดัชนีพืช NDVI/NDMI จากดาวเทียม และตรวจความผิดปกติด้วย GeoAI ในที่เดียว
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

      {/* สรุปสุขภาพแปลงจากดาวเทียม & สวนของฉัน (เมื่อเข้าสู่ระบบแล้ว) */}
      {user && (
        <div className="space-y-3 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                แปลงเกษตรและสุขภาพดาวเทียม ({gardens.length} แปลง
                {totalRai > 0 ? ` • ${totalRai.toFixed(1)} ไร่` : ''})
              </h3>
            </div>
            <Link
              to="/analysis"
              className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400"
            >
              วิเคราะห์ทั้งหมด
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          {gardensQuery.isLoading && (
            <div className="h-16 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800" />
          )}

          {!gardensQuery.isLoading && gardensQuery.isError && (
            <div className="flex items-center justify-between gap-2 rounded-2xl bg-red-50 p-3 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">
              <span>ไม่สามารถโหลดข้อมูลแปลงได้</span>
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
                ยังไม่มีแปลงในระบบ เริ่มวาดขอบเขตแปลงแรกเพื่อติดตามจากดาวเทียมได้เลย
              </p>
              <Link
                to="/garden/new"
                className="touch-target inline-flex shrink-0 items-center gap-1 rounded-xl bg-emerald-700 px-3 text-xs font-semibold text-white"
              >
                <Plus className="h-4 w-4" />
                เพิ่มแปลง
              </Link>
            </div>
          )}

          {!gardensQuery.isLoading && !gardensQuery.isError && gardens.length > 0 && (
            <div className="space-y-3">
              {urgentAnomalies.slice(0, 2).map(({ plot, latestAnomaly }) => (
                <Link
                  key={`urgent-${plot.id}`}
                  to={`/plots/${plot.id}/analysis`}
                  className="flex items-start justify-between gap-2 rounded-2xl border border-orange-300 bg-orange-50 px-3.5 py-2.5 text-xs text-orange-950 hover:bg-orange-100/70 dark:border-orange-900/70 dark:bg-orange-950/40 dark:text-orange-200"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-orange-600 dark:text-orange-400" />
                    <div>
                      <p className="font-bold">
                        แจ้งเตือน GeoAI: {plot.plot_name} ({SEVERITY_META[latestAnomaly!.severity].label})
                      </p>
                      <p className="mt-0.5 text-[11px] opacity-90">
                        {ANOMALY_TYPE_LABELS[latestAnomaly!.anomaly_type]} — กดเพื่อดูแผนที่และยืนยันภาคสนาม
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="mt-0.5 h-4 w-4 shrink-0" />
                </Link>
              ))}

              {hasMapCoordinates && (
                <Suspense
                  fallback={
                    <div className="h-[220px] animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800" />
                  }
                >
                  <PlotOverviewMap
                    heightClassName="h-[220px] sm:h-[270px]"
                    plots={overviewPlots}
                    showHealthLegend
                    onSelectGarden={(gid) => navigate(`/garden/${gid}`)}
                    onAnalyzePlot={(pid) => navigate(`/plots/${pid}/analysis`)}
                  />
                </Suspense>
              )}

              {plotSummaries.slice(0, 3).map(({ plot, latestIndex, latestAnomaly }) => (
                <Link
                  key={plot.id}
                  to={`/plots/${plot.id}/analysis`}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-xs hover:border-emerald-300 dark:border-stone-800 dark:bg-stone-950"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate font-bold text-stone-900 dark:text-stone-100">
                        {plot.plot_name}
                      </span>
                      {latestIndex?.is_demo && (
                        <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                          Demo
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-stone-500">
                      {latestAnomaly
                        ? ANOMALY_TYPE_LABELS[latestAnomaly.anomaly_type]
                        : latestIndex
                          ? `อัปเดต ${latestIndex.observed_date}`
                          : 'กดเพื่อซิงค์ข้อมูลดาวเทียม'}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {latestIndex?.ndvi_mean != null && (
                      <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                        NDVI {Number(latestIndex.ndvi_mean).toFixed(2)}
                      </span>
                    )}
                    {latestAnomaly && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${SEVERITY_META[latestAnomaly.severity].badgeClass}`}
                      >
                        {SEVERITY_META[latestAnomaly.severity].label}
                      </span>
                    )}
                  </div>
                </Link>
              ))}

              {wateringAlerts.slice(0, 2).map(({ garden, reminder }) => (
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
              className="touch-target flex items-center gap-2 rounded-2xl border border-stone-200 bg-white px-3 py-3 text-xs leading-snug font-semibold text-stone-800 shadow-sm transition-colors hover:border-emerald-300 hover:bg-emerald-50/40 sm:gap-2.5 sm:p-3.5 sm:text-sm dark:border-stone-800 dark:bg-stone-900 dark:text-stone-100 dark:hover:border-emerald-800 dark:hover:bg-emerald-950/30"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 sm:h-9 sm:w-9 dark:bg-emerald-950 dark:text-emerald-300">
                <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
              </span>
              <span className="min-w-0 break-words">{label}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
