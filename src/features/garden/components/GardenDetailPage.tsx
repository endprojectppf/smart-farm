import {
  AlertCircle,
  AlertTriangle,
  Calculator,
  Calendar,
  CalendarRange,
  CloudSun,
  Layers,
  MapPin,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  Ruler,
  Satellite,
  Sprout,
  Trash2,
  Trees,
  Wallet,
} from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { BackButton } from '../../../components/ui/BackButton'
import { formatThaiRaiText } from '../../../lib/geo'
import { ANOMALY_TYPE_LABELS, SEVERITY_META } from '../../../lib/geoai'
import { useAuth } from '../../auth/hooks/useAuth'
import { usePlotAnalysisQuery } from '../../satellite/hooks/useSatellite'
import { saveWeatherLocation } from '../../weather/api'
import { mapGardenError } from '../api'
import {
  useDeleteGardenLogMutation,
  useDeleteGardenMutation,
  useGardenDetailQuery,
} from '../hooks/useGardens'
import {
  ACTIVITY_LABELS,
  FARM_CROP_LABELS,
  RUBBER_PHASE_LABELS,
  type GardenActivityType,
} from '../types'
import { ActivityLogForm } from './ActivityLogForm'

const PlotOverviewMap = lazy(() =>
  import('./PlotOverviewMap').then((m) => ({ default: m.PlotOverviewMap })),
)

function formatThaiDate(dateStr: string) {
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return dateStr
  return date.toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' })
}

// หน้ารายละเอียดแปลงเกษตรและข้อมูล GIS (/garden/:id)
export function GardenDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()
  const { data: garden, isLoading, isError, error, refetch } = useGardenDetailQuery(id)
  const deleteGardenMutation = useDeleteGardenMutation()
  const deleteLogMutation = useDeleteGardenLogMutation()

  const [showLogForm, setShowLogForm] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [imgError, setImgError] = useState(false)

  const routeState = location.state as { gisWarning?: string | null } | null
  const gisWarning = routeState?.gisWarning ?? null

  const handleDeleteGarden = async () => {
    if (!garden || !user) return
    await deleteGardenMutation.mutateAsync({ gardenId: garden.id, userId: user.id })
    navigate('/garden', { replace: true })
  }

  const primaryPlot = garden?.farm_plots?.[0] ?? null
  const analysisQuery = usePlotAnalysisQuery(primaryPlot?.id)
  const latestPlotIndex = analysisQuery.data?.indices?.[analysisQuery.data.indices.length - 1] ?? null
  const latestPlotAnomaly = analysisQuery.data?.anomalies?.[0] ?? null
  const areaRai = primaryPlot?.calculated_area_rai ?? garden?.area_rai ?? null
  const centroidLat = primaryPlot?.centroid_lat ?? garden?.lat ?? null
  const centroidLon = primaryPlot?.centroid_lon ?? garden?.lon ?? null
  const adminLocation = [primaryPlot?.subdistrict, primaryPlot?.district, primaryPlot?.province]
    .filter(Boolean)
    .join(' / ')
  const imageSrc = garden?.photo_url || garden?.plants?.image_url || null

  const handleCheckPlotWeather = () => {
    if (centroidLat != null && centroidLon != null && garden) {
      saveWeatherLocation({
        name: adminLocation || garden.name,
        lat: Number(centroidLat),
        lon: Number(centroidLon),
        placeDetails: primaryPlot
          ? {
              subdistrict: primaryPlot.subdistrict,
              district: primaryPlot.district,
              province: primaryPlot.province,
              country: 'ประเทศไทย',
            }
          : null,
      })
    }
    navigate('/weather')
  }

  return (
    <section className="space-y-4">
      <BackButton
        fallbackTo="/garden"
        onStepBack={() => {
          if (confirmDelete) {
            setConfirmDelete(false)
            return true
          }
          if (showLogForm) {
            setShowLogForm(false)
            return true
          }
          return false
        }}
      />

      {gisWarning && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{gisWarning}</span>
        </div>
      )}

      {isLoading && (
        <div className="animate-pulse space-y-4 rounded-3xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
          <div className="h-44 rounded-2xl bg-stone-200 dark:bg-stone-800" />
          <div className="h-6 w-1/2 rounded-lg bg-stone-200 dark:bg-stone-800" />
          <div className="h-24 rounded-2xl bg-stone-200 dark:bg-stone-800" />
        </div>
      )}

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

      {!isLoading && !isError && !garden && (
        <div className="rounded-3xl border border-stone-200 bg-white p-8 text-center dark:border-stone-800 dark:bg-stone-900">
          <Sprout className="mx-auto h-9 w-9 text-emerald-700/60 dark:text-emerald-400/60" />
          <p className="mt-2 text-base font-medium text-stone-700 dark:text-stone-300">
            ไม่พบข้อมูลแปลงเกษตรรายการนี้
          </p>
        </div>
      )}

      {!isLoading && !isError && garden && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* คอลัมน์ซ้าย: แผนที่ขอบเขต GIS + ข้อมูลพิกัด + สถานะดาวเทียม */}
          <div className="space-y-4 lg:col-span-7">
            <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
              {primaryPlot?.boundary_geojson || (centroidLat != null && centroidLon != null) ? (
                <Suspense
                  fallback={<div className="h-[300px] animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800" />}
                >
                  <PlotOverviewMap
                    heightClassName="h-[280px] sm:h-[340px]"
                    plots={[
                      {
                        id: primaryPlot?.id ?? garden.id,
                        gardenId: garden.id,
                        name: garden.name,
                        subtitle: garden.plants?.name ?? null,
                        areaRai,
                        provinceDistrict: adminLocation || garden.location_note,
                        lat: centroidLat,
                        lon: centroidLon,
                        boundaryGeoJson: primaryPlot?.boundary_geojson ?? null,
                        ndviMean:
                          latestPlotIndex?.ndvi_mean != null
                            ? Number(latestPlotIndex.ndvi_mean)
                            : null,
                        ndmiMean:
                          latestPlotIndex?.ndmi_mean != null
                            ? Number(latestPlotIndex.ndmi_mean)
                            : null,
                        severity: latestPlotAnomaly?.severity ?? null,
                        isDemo: Boolean(latestPlotIndex?.is_demo),
                      },
                    ]}
                  />
                </Suspense>
              ) : (
                <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 p-6 text-center dark:border-stone-700 dark:bg-stone-950">
                  <MapPin className="mx-auto h-8 w-8 text-stone-400" />
                  <p className="mt-2 text-sm font-semibold text-stone-700 dark:text-stone-300">
                    แปลงนี้ยังไม่ได้ปักหมุดหรือวาดขอบเขต GIS
                  </p>
                  <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                    กดแก้ไขเพื่อวาดขอบเขตบนแผนที่ดาวเทียมและเตรียมวิเคราะห์ NDVI/NDMI
                  </p>
                  <Link
                    to={`/garden/${garden.id}/edit`}
                    className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    กำหนดขอบเขตบนแผนที่
                  </Link>
                </div>
              )}

              {/* ค่าเชิงพื้นที่ */}
              <div className="mt-3 grid grid-cols-1 gap-2 rounded-2xl bg-stone-50 p-3 text-xs sm:grid-cols-2 dark:bg-stone-950">
                <div>
                  <span className="inline-flex items-center gap-1 text-stone-500">
                    <Ruler className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                    ขนาดพื้นที่แปลง
                  </span>
                  <p className="mt-0.5 font-bold text-stone-900 dark:text-stone-100">
                    {formatThaiRaiText(areaRai)}
                  </p>
                </div>
                <div>
                  <span className="inline-flex items-center gap-1 text-stone-500">
                    <MapPin className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                    พิกัดกลาง (Lat, Lon)
                  </span>
                  <p className="mt-0.5 font-mono font-semibold text-stone-900 dark:text-stone-100">
                    {centroidLat != null && centroidLon != null
                      ? `${Number(centroidLat).toFixed(5)}, ${Number(centroidLon).toFixed(5)}`
                      : '-'}
                  </p>
                </div>
                {primaryPlot && (
                  <>
                    <div>
                      <span className="inline-flex items-center gap-1 text-stone-500">
                        <Layers className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                        ประเภทและระยะการเติบโต
                      </span>
                      <p className="mt-0.5 font-semibold text-stone-900 dark:text-stone-100">
                        {FARM_CROP_LABELS[primaryPlot.crop_type]} •{' '}
                        {RUBBER_PHASE_LABELS[primaryPlot.rubber_phase]}
                      </p>
                    </div>
                    <div>
                      <span className="text-stone-500">พื้นที่ปกครอง / ปีที่ปลูก</span>
                      <p className="mt-0.5 font-semibold text-stone-900 dark:text-stone-100">
                        {adminLocation || '-'}
                        {primaryPlot.planting_year ? ` (ค.ศ. ${primaryPlot.planting_year})` : ''}
                      </p>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* การ์ดเข้าสู่หน้าวิเคราะห์ดาวเทียม (NDVI / NDMI) & GeoAI */}
            <div className="space-y-3 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                  <Satellite className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                    การวิเคราะห์ภาพดาวเทียม (NDVI / NDMI) & GeoAI
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                    {primaryPlot
                      ? 'ติดตามดัชนีความเขียว (NDVI) ความชื้นทรงพุ่ม (NDMI) แนวโน้มรายแปลง และตรวจความผิดปกติเชิงพื้นที่ได้ทันที'
                      : 'กรุณากดแก้ไขเพื่อปักหมุดหรือวาดขอบเขตแปลงบนแผนที่ก่อนเริ่มวิเคราะห์ภาพดาวเทียม'}
                  </p>
                </div>
              </div>

              {primaryPlot && (latestPlotIndex || latestPlotAnomaly) && (
                <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs dark:border-stone-800 dark:bg-stone-950">
                  {latestPlotIndex?.ndvi_mean != null && (
                    <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                      NDVI {Number(latestPlotIndex.ndvi_mean).toFixed(2)}
                    </span>
                  )}
                  {latestPlotIndex?.ndmi_mean != null && (
                    <span className="font-mono font-semibold text-sky-700 dark:text-sky-400">
                      NDMI {Number(latestPlotIndex.ndmi_mean).toFixed(2)}
                    </span>
                  )}
                  {latestPlotAnomaly && (
                    <>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${SEVERITY_META[latestPlotAnomaly.severity].badgeClass}`}
                      >
                        {SEVERITY_META[latestPlotAnomaly.severity].label}
                      </span>
                      <span className="truncate text-stone-600 dark:text-stone-300">
                        {ANOMALY_TYPE_LABELS[latestPlotAnomaly.anomaly_type]}
                      </span>
                    </>
                  )}
                  {latestPlotIndex?.is_demo && (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                      Demo
                    </span>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {primaryPlot && (
                  <Link
                    to={`/plots/${primaryPlot.id}/analysis`}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    <Satellite className="h-4 w-4" />
                    วิเคราะห์ดาวเทียม & GeoAI
                  </Link>
                )}
                {areaRai != null && Number(areaRai) > 0 && (
                  <>
                    <Link
                      to={`/calculator?areaRai=${encodeURIComponent(String(Number(areaRai).toFixed(2)))}&crop=${encodeURIComponent(garden.plants?.name ?? '')}`}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-semibold text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-200"
                    >
                      <Calculator className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                      คำนวณปุ๋ย/น้ำแปลงนี้
                    </Link>
                    <Link
                      to={`/planner?areaRai=${encodeURIComponent(String(Number(areaRai).toFixed(2)))}&name=${encodeURIComponent(garden.name)}&trees=${encodeURIComponent(String(garden.tree_count ?? 100))}`}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-semibold text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-200"
                    >
                      <CalendarRange className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                      วางแผนต้นทุน/กำไร
                    </Link>
                  </>
                )}
                <Link
                  to={`/ledger?gardenId=${garden.id}`}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-semibold text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-200"
                >
                  <Wallet className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                  บัญชีรับ-จ่ายแปลงนี้
                </Link>
                <button
                  type="button"
                  onClick={handleCheckPlotWeather}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-semibold text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-200"
                >
                  <CloudSun className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                  ดูพยากรณ์อากาศจุดแปลงนี้
                </button>
                <Link
                  to="/chat"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-semibold text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-200"
                >
                  <MessageCircle className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                  ปรึกษาผู้ช่วย AI
                </Link>
              </div>
            </div>
          </div>

          {/* คอลัมน์ขวา: ข้อมูลทั่วไป, จัดการแปลง และประวัติกิจกรรม */}
          <div className="space-y-4 lg:col-span-5">
            <div className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm dark:border-stone-800 dark:bg-stone-900">
              <div className="flex h-40 w-full items-center justify-center bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                {imageSrc && !imgError ? (
                  <img
                    src={imageSrc}
                    alt={garden.name}
                    className="h-full w-full object-cover"
                    onError={() => setImgError(true)}
                  />
                ) : (
                  <Sprout className="h-14 w-14" />
                )}
              </div>

              <div className="space-y-3 p-5">
                <div>
                  <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">
                    {garden.name}
                  </h2>
                  {garden.plants && (
                    <p className="text-sm text-emerald-700 dark:text-emerald-400">
                      ชนิดพืช: {garden.plants.name}
                      {primaryPlot?.variety_name ? ` (${primaryPlot.variety_name})` : ''}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-3 text-sm text-stone-600 dark:text-stone-300">
                  {garden.tree_count != null && (
                    <span className="inline-flex items-center gap-1.5">
                      <Trees className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                      {garden.tree_count.toLocaleString()} ต้น
                    </span>
                  )}
                  {garden.planted_on && (
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                      บันทึกเมื่อ {formatThaiDate(garden.planted_on)}
                    </span>
                  )}
                  {garden.location_note && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                      {garden.location_note}
                    </span>
                  )}
                </div>

                <div className="flex gap-2 pt-1">
                  <Link
                    to={`/garden/${garden.id}/edit`}
                    className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl border border-stone-200 bg-stone-50 text-sm font-semibold text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
                  >
                    <Pencil className="h-4 w-4" />
                    แก้ไขแปลง/แผนที่
                  </Link>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl border border-red-200 bg-red-50 text-sm font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                  >
                    <Trash2 className="h-4 w-4" />
                    ลบ
                  </button>
                </div>

                {confirmDelete && (
                  <div className="space-y-2 rounded-2xl border border-red-200 bg-red-50 p-3.5 dark:border-red-900/60 dark:bg-red-950/40">
                    <p className="text-sm font-medium text-red-800 dark:text-red-200">
                      ยืนยันลบ "{garden.name}" ขอบเขต GIS และประวัติกิจกรรมทั้งหมดใช่ไหม?
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="min-h-[44px] flex-1 rounded-xl border border-stone-300 bg-white text-sm font-semibold text-stone-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
                      >
                        ยกเลิก
                      </button>
                      <button
                        type="button"
                        disabled={deleteGardenMutation.isPending}
                        onClick={() => void handleDeleteGarden()}
                        className="min-h-[44px] flex-1 rounded-xl bg-red-600 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                      >
                        {deleteGardenMutation.isPending ? 'กำลังลบ...' : 'ยืนยันลบ'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {!showLogForm ? (
              <button
                type="button"
                onClick={() => setShowLogForm(true)}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-4 py-3 text-base font-semibold text-white hover:bg-emerald-800"
              >
                <Plus className="h-5 w-5" />
                บันทึกกิจกรรม
              </button>
            ) : (
              <ActivityLogForm gardenId={garden.id} onDone={() => setShowLogForm(false)} />
            )}

            <div className="space-y-2.5">
              <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                ประวัติกิจกรรม ({garden.garden_logs.length})
              </h3>

              {garden.garden_logs.length === 0 ? (
                <div className="rounded-3xl border border-stone-200 bg-white p-5 text-center text-sm text-stone-500 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-400">
                  ยังไม่มีประวัติกิจกรรม กดปุ่ม "บันทึกกิจกรรม" ด้านบนเพื่อเริ่มต้น
                </div>
              ) : (
                <div className="space-y-2">
                  {garden.garden_logs.map((log) => {
                    const label =
                      ACTIVITY_LABELS[log.log_type as GardenActivityType] ?? 'อื่น ๆ'
                    return (
                      <div
                        key={log.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-stone-900"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                              {label}
                            </span>
                            <span className="text-xs text-stone-500 dark:text-stone-400">
                              {formatThaiDate(log.logged_at)}
                            </span>
                          </div>
                          {log.note && (
                            <p className="mt-1 text-sm text-stone-700 dark:text-stone-300">
                              {log.note}
                            </p>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={deleteLogMutation.isPending}
                          onClick={() =>
                            void deleteLogMutation.mutateAsync({
                              logId: log.id,
                              gardenId: garden.id,
                            })
                          }
                          aria-label="ลบกิจกรรม"
                          className="touch-target flex shrink-0 items-center justify-center rounded-xl text-stone-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
