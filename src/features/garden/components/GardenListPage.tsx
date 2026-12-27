import {
  AlertCircle,
  BookOpen,
  Calculator,
  CalendarRange,
  CloudSun,
  Layers,
  MapPin,
  MessageCircle,
  Plus,
  RefreshCw,
  Ruler,
  Satellite,
  Sprout,
  Wallet,
} from 'lucide-react'
import { lazy, Suspense, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BackButton } from '../../../components/ui/BackButton'
import { ANOMALY_TYPE_LABELS } from '../../../lib/geoai'
import { useMyPlotsSummaryQuery } from '../../satellite/hooks/useSatellite'
import { saveWeatherLocation } from '../../weather/api'
import { mapGardenError } from '../api'
import { useMyGardensQuery } from '../hooks/useGardens'
import { GardenCard, type GardenSatelliteSummary } from './GardenCard'
import type { OverviewPlotFeature } from './PlotOverviewMap'

const PlotOverviewMap = lazy(() =>
  import('./PlotOverviewMap').then((m) => ({ default: m.PlotOverviewMap })),
)

// หน้าหลักจัดการฟาร์มและแปลง GIS (/garden) + แถบปุ่มฟังก์ชันเชื่อมโยงใช้งานร่วมกัน
export function GardenListPage() {
  const navigate = useNavigate()
  const { data: gardens, isLoading, isError, error, refetch } = useMyGardensQuery()
  const { data: plotSummaries } = useMyPlotsSummaryQuery()
  const [selectedGardenId, setSelectedGardenId] = useState<string>('')

  const summary = useMemo(() => {
    const list = gardens ?? []
    const satMap = new Map((plotSummaries ?? []).map((s) => [s.plot.garden_id, s]))
    const cardSatByGarden = new Map<string, GardenSatelliteSummary>()
    let totalRai = 0
    let gisCount = 0
    const mapPlots: OverviewPlotFeature[] = []

    for (const g of list) {
      const p = g.farm_plots?.[0] ?? null
      const sat = satMap.get(g.id)
      const rai = p?.calculated_area_rai ?? g.area_rai ?? 0
      if (rai > 0) totalRai += Number(rai)
      if (p?.boundary_geojson || (g.lat != null && g.lon != null)) {
        gisCount += 1
      }
      const ndviMean = sat?.latestIndex?.ndvi_mean != null ? Number(sat.latestIndex.ndvi_mean) : null
      const ndmiMean = sat?.latestIndex?.ndmi_mean != null ? Number(sat.latestIndex.ndmi_mean) : null
      const severity = sat?.latestAnomaly?.severity ?? null
      const isDemo = Boolean(sat?.latestIndex?.is_demo || sat?.latestAnomaly?.is_demo)

      cardSatByGarden.set(g.id, { ndviMean, severity, isDemo })

      mapPlots.push({
        id: p?.id ?? g.id,
        plotId: p?.id ?? null,
        gardenId: g.id,
        name: g.name,
        subtitle: g.plants?.name ?? null,
        areaRai: rai > 0 ? Number(rai) : null,
        provinceDistrict: [p?.district, p?.province].filter(Boolean).join(', ') || g.location_note,
        lat: p?.centroid_lat ?? g.lat,
        lon: p?.centroid_lon ?? g.lon,
        boundaryGeoJson: p?.boundary_geojson ?? null,
        ndviMean,
        ndmiMean,
        severity,
        isDemo,
      })
    }

    return {
      totalPlots: list.length,
      totalRai: Math.round(totalRai * 100) / 100,
      gisCount,
      mapPlots,
      cardSatByGarden,
    }
  }, [gardens, plotSummaries])

  const gardenList = gardens ?? []
  const activeGarden =
    gardenList.find((g) => g.id === selectedGardenId) ?? gardenList[0] ?? null
  const activePlot = activeGarden?.farm_plots?.[0] ?? null
  const activeSummary = activePlot
    ? (plotSummaries ?? []).find((s) => s.plot.id === activePlot.id) ?? null
    : null
  const activeAreaRai = activePlot?.calculated_area_rai ?? activeGarden?.area_rai ?? null
  const activeAreaNum =
    activeAreaRai != null && Number(activeAreaRai) > 0 ? Number(activeAreaRai) : null

  const activeChatQuestion = activeGarden
    ? `แปลง "${activeGarden.name}" (${activeGarden.plants?.name ?? 'ยางพารา'}${activeAreaNum != null ? `, ${activeAreaNum.toFixed(2)} ไร่` : ''}${activeSummary?.latestIndex?.ndvi_mean != null ? `, NDVI=${Number(activeSummary.latestIndex.ndvi_mean).toFixed(2)}` : ''}${activeSummary?.latestAnomaly ? `, สถานะ: ${ANOMALY_TYPE_LABELS[activeSummary.latestAnomaly.anomaly_type]}` : ''}) ควรดูแลหรือตรวจสอบอะไรเพิ่มเติม`
    : ''

  const handleOpenActiveWeather = () => {
    const lat = activePlot?.centroid_lat ?? activeGarden?.lat
    const lon = activePlot?.centroid_lon ?? activeGarden?.lon
    if (activeGarden && lat != null && lon != null) {
      const adminLabel = [activePlot?.district, activePlot?.province].filter(Boolean).join(', ')
      saveWeatherLocation({
        name: adminLabel || activeGarden.name,
        lat: Number(lat),
        lon: Number(lon),
        placeDetails: activePlot
          ? {
              subdistrict: activePlot.subdistrict,
              district: activePlot.district,
              province: activePlot.province,
              country: 'ประเทศไทย',
            }
          : null,
      })
    }
    navigate('/weather')
  }

  return (
    <section className="space-y-4">
      <BackButton fallbackTo="/" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
            ฟาร์มและแปลง GIS ของฉัน
          </h2>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            ปักหมุด วาดขอบเขตแปลงเกษตร คำนวณพื้นที่ไร่ และเชื่อมใช้เครื่องมือทั้งหมดจากหน้านี้
          </p>
        </div>

        <Link
          to="/garden/new"
          className="touch-target inline-flex shrink-0 items-center gap-1.5 rounded-2xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          <Plus className="h-4 w-4" />
          เพิ่มแปลง GIS
        </Link>
      </div>

      {/* สรุป KPI แปลงเกษตร */}
      {!isLoading && !isError && summary.totalPlots > 0 && (
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl border border-stone-200 bg-white p-3 shadow-sm dark:border-stone-800 dark:bg-stone-900">
            <span className="flex items-center gap-1 text-[11px] text-stone-500">
              <Sprout className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
              แปลงทั้งหมด
            </span>
            <p className="mt-1 text-lg font-bold text-stone-900 dark:text-stone-100">
              {summary.totalPlots} แปลง
            </p>
          </div>
          <div className="rounded-2xl border border-stone-200 bg-white p-3 shadow-sm dark:border-stone-800 dark:bg-stone-900">
            <span className="flex items-center gap-1 text-[11px] text-stone-500">
              <Ruler className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
              พื้นที่รวม
            </span>
            <p className="mt-1 text-lg font-bold text-emerald-700 dark:text-emerald-400">
              {summary.totalRai.toLocaleString()} ไร่
            </p>
          </div>
          <div className="rounded-2xl border border-stone-200 bg-white p-3 shadow-sm dark:border-stone-800 dark:bg-stone-900">
            <span className="flex items-center gap-1 text-[11px] text-stone-500">
              <Layers className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
              ปักพิกัดแล้ว
            </span>
            <p className="mt-1 text-lg font-bold text-stone-900 dark:text-stone-100">
              {summary.gisCount}/{summary.totalPlots}
            </p>
          </div>
        </div>
      )}

      {/* แถบปุ่มฟังก์ชันเชื่อมโยงใช้ควบคู่กับหน้า GIS */}
      {!isLoading && !isError && (
        <div className="space-y-2.5 rounded-3xl border border-emerald-200 bg-emerald-50/60 p-3.5 shadow-sm dark:border-emerald-900/60 dark:bg-emerald-950/20">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-stone-900 dark:text-stone-100">
              ใช้งานฟังก์ชันต่าง ๆ ควบคู่กับแปลง GIS
            </p>
            {gardenList.length > 0 && (
              <select
                aria-label="เลือกแปลงที่ต้องการเชื่อมโยงฟังก์ชัน"
                value={activeGarden?.id ?? ''}
                onChange={(e) => setSelectedGardenId(e.target.value)}
                className="min-h-9 max-w-full rounded-xl border border-emerald-200 bg-white px-2.5 text-xs font-semibold text-stone-800 outline-none focus:border-emerald-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
              >
                {gardenList.map((g) => {
                  const gRai = g.farm_plots?.[0]?.calculated_area_rai ?? g.area_rai
                  return (
                    <option key={g.id} value={g.id}>
                      แปลง: {g.name}
                      {gRai != null && Number(gRai) > 0 ? ` (${Number(gRai).toFixed(2)} ไร่)` : ''}
                    </option>
                  )
                })}
              </select>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            <Link
              to={activePlot ? `/plots/${activePlot.id}/analysis` : '/analysis'}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-2xl bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <Satellite className="h-4 w-4 shrink-0" />
              <span className="truncate">วิเคราะห์ดาวเทียม</span>
            </Link>

            <button
              type="button"
              onClick={handleOpenActiveWeather}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-2xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
            >
              <CloudSun className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <span className="truncate">พยากรณ์อากาศ</span>
            </button>

            <Link
              to={
                activeAreaNum != null
                  ? `/calculator?areaRai=${encodeURIComponent(activeAreaNum.toFixed(2))}&crop=${encodeURIComponent(activeGarden?.plants?.name ?? '')}`
                  : '/calculator'
              }
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-2xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
            >
              <Calculator className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <span className="truncate">คำนวณปุ๋ย/น้ำ</span>
            </Link>

            <Link
              to={
                activeGarden
                  ? `/planner?areaRai=${encodeURIComponent(activeAreaNum != null ? activeAreaNum.toFixed(2) : '1')}&name=${encodeURIComponent(activeGarden.name)}&trees=${encodeURIComponent(String(activeGarden.tree_count ?? 100))}`
                  : '/planner'
              }
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-2xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
            >
              <CalendarRange className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <span className="truncate">วางแผนทำไร่</span>
            </Link>

            <Link
              to={activeGarden ? `/ledger?gardenId=${activeGarden.id}` : '/ledger'}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-2xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
            >
              <Wallet className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <span className="truncate">บัญชีรับ-จ่าย</span>
            </Link>

            <Link
              to={activeChatQuestion ? `/chat?q=${encodeURIComponent(activeChatQuestion)}` : '/chat'}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-2xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
            >
              <MessageCircle className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <span className="truncate">ปรึกษาผู้ช่วย AI</span>
            </Link>

            <Link
              to={activeGarden?.plant_id ? `/library/${activeGarden.plant_id}` : '/library'}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-2xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
            >
              <BookOpen className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <span className="truncate">คลังความรู้พืช</span>
            </Link>
          </div>
        </div>
      )}

      {/* กำลังโหลด */}
      {isLoading && (
        <div className="space-y-3" aria-label="กำลังโหลดข้อมูลแปลงเกษตร">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="flex animate-pulse items-center gap-3.5 rounded-3xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-stone-900"
            >
              <div className="h-16 w-16 shrink-0 rounded-2xl bg-stone-200 dark:bg-stone-800" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-1/2 rounded-lg bg-stone-200 dark:bg-stone-800" />
                <div className="h-3 w-2/3 rounded-lg bg-stone-200 dark:bg-stone-800" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* เกิดข้อผิดพลาด */}
      {!isLoading && isError && (
        <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-900/60 dark:bg-red-950/40">
          <AlertCircle className="mx-auto h-8 w-8 text-red-600 dark:text-red-400" />
          <p className="mt-2 text-sm font-medium text-red-800 dark:text-red-200">
            {mapGardenError(error)}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-red-600 px-5 text-sm font-semibold text-white hover:bg-red-700"
          >
            <RefreshCw className="h-4 w-4" />
            ลองใหม่
          </button>
        </div>
      )}

      {/* ยังไม่มีแปลงเกษตร */}
      {!isLoading && !isError && (gardens?.length ?? 0) === 0 && (
        <div className="rounded-3xl border border-stone-200 bg-white p-8 text-center dark:border-stone-800 dark:bg-stone-900">
          <MapPin className="mx-auto h-10 w-10 text-emerald-700/70 dark:text-emerald-400/70" />
          <p className="mt-3 text-base font-semibold text-stone-800 dark:text-stone-200">
            ยังไม่มีแปลงเกษตรในระบบ
          </p>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            เริ่มเพิ่มแปลงแรกและวาดขอบเขตบนแผนที่ดาวเทียมเพื่อเตรียมพร้อมวิเคราะห์สุขภาพพืช
          </p>
          <Link
            to="/garden/new"
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-emerald-700 px-5 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            <Plus className="h-4 w-4" />
            เพิ่มแปลงแรกบนแผนที่
          </Link>
        </div>
      )}

      {/* แผนที่ภาพรวม + รายการแปลง */}
      {!isLoading && !isError && (gardens?.length ?? 0) > 0 && (
        <>
          <div className="rounded-3xl border border-stone-200 bg-white p-3.5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
            <Suspense
              fallback={<div className="h-[260px] animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800" />}
            >
              <PlotOverviewMap
                plots={summary.mapPlots}
                showHealthLegend
                onSelectGarden={(gid) => navigate(`/garden/${gid}`)}
                onAnalyzePlot={(pid) => navigate(`/plots/${pid}/analysis`)}
              />
            </Suspense>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {gardens!.map((item) => (
              <GardenCard
                key={item.id}
                item={item}
                satelliteSummary={summary.cardSatByGarden.get(item.id)}
              />
            ))}
          </div>
        </>
      )}
    </section>
  )
}
