import {
  AlertCircle,
  ArrowRight,
  Calculator,
  CalendarRange,
  CloudSun,
  Layers,
  MapPin,
  Plus,
  RefreshCw,
  Ruler,
  Satellite,
  SlidersHorizontal,
  Wallet,
} from 'lucide-react'
import { lazy, Suspense, useCallback, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useOverlay } from '../../../components/overlay/OverlayManager'
import { BackButton } from '../../../components/ui/BackButton'
import { FloatingDrawer } from '../../../components/ui/FloatingWindow'
import { getBboxFromPoints, extractLatLonPoints, formatThaiRaiText } from '../../../lib/geo'
import { ANOMALY_TYPE_LABELS, SEVERITY_META } from '../../../lib/geoai'
import { BASEMAP_TILES, type BasemapKind } from '../../../lib/leafletHelpers'
import { FARM_CROP_LABELS } from '../../garden/types'
import { saveWeatherLocation } from '../../weather/api'
import { mapSatelliteError } from '../api'
import { useMyPlotsSummaryQuery } from '../hooks/useSatellite'
import { PlotAnalysisSection } from './PlotAnalysisSection'

const PlotOverviewMap = lazy(() =>
  import('../../garden/components/PlotOverviewMap').then((m) => ({ default: m.PlotOverviewMap })),
)

// หน้าวิเคราะห์ดาวเทียม & GeoAI (/analysis และ /plots/:plotId/analysis)
export function PlotAnalysisPage() {
  const navigate = useNavigate()
  const { plotId } = useParams<{ plotId: string }>()
  const { data: summaries, isLoading, isError, error, refetch } = useMyPlotsSummaryQuery()
  const [selectedPlotId, setSelectedPlotId] = useState<string>('')
  const [overlayUrl, setOverlayUrl] = useState<string | null>(null)
  const [overlayBbox, setOverlayBbox] = useState<number[] | null>(null)
  const [showDemoGrid, setShowDemoGrid] = useState(true)
  const [basemap, setBasemap] = useState<BasemapKind>('satellite')
  const [showLabels, setShowLabels] = useState(true)
  const { isOpen, toggleOverlay, closeOverlay } = useOverlay()
  const toolPanelOpen = isOpen('tool-menu')

  const list = summaries ?? []
  const activeSummary = useMemo(() => {
    const items = summaries ?? []
    if (plotId) return items.find((s) => s.plot.id === plotId) ?? null
    if (selectedPlotId) return items.find((s) => s.plot.id === selectedPlotId) ?? items[0] ?? null
    return items[0] ?? null
  }, [summaries, plotId, selectedPlotId])

  const rasterBounds = useMemo<[[number, number], [number, number]] | null>(() => {
    if (!activeSummary) return null
    if (overlayBbox && overlayBbox.length === 4) {
      return [
        [overlayBbox[1], overlayBbox[0]],
        [overlayBbox[3], overlayBbox[2]],
      ]
    }
    const pts = extractLatLonPoints(activeSummary.plot.boundary_geojson)
    return getBboxFromPoints(pts)
  }, [activeSummary, overlayBbox])

  const handlePreviewUrlChange = useCallback((url: string | null, bbox: number[] | null) => {
    setOverlayUrl((prev) => (prev === url ? prev : url))
    setOverlayBbox((prev) => (prev === bbox ? prev : bbox))
  }, [])

  const latestIdx = activeSummary?.latestIndex ?? null
  const demoGridOverlay =
    showDemoGrid && !overlayUrl && latestIdx?.is_demo && latestIdx.ndvi_mean != null
      ? {
          meanNdvi: Number(latestIdx.ndvi_mean),
          stdNdvi: Number(latestIdx.ndvi_std ?? 0.08),
          isDemo: true,
        }
      : null

  return (
    <section className="space-y-4">
      <BackButton fallbackTo={plotId ? `/garden/${activeSummary?.plot.garden_id ?? ''}` : '/'} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
            วิเคราะห์ดาวเทียมและ GeoAI รายแปลง
          </h2>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            ดูดัชนีพืช NDVI / NDMI, กราฟแนวโน้มเทียบน้ำฝน และความผิดปกติเชิงพื้นที่
          </p>
        </div>

        <Link
          to="/garden/new"
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl border border-stone-200 bg-white px-3.5 text-xs font-semibold text-stone-800 hover:bg-stone-50 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200"
        >
          <Plus className="h-4 w-4 text-emerald-700" />
          เพิ่มแปลง GIS
        </Link>
      </div>

      {isLoading && (
        <div className="space-y-3">
          <div className="h-24 animate-pulse rounded-3xl bg-stone-200 dark:bg-stone-800" />
          <div className="h-56 animate-pulse rounded-3xl bg-stone-200 dark:bg-stone-800" />
        </div>
      )}

      {!isLoading && isError && (
        <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-900/60 dark:bg-red-950/40">
          <AlertCircle className="mx-auto h-8 w-8 text-red-600" />
          <p className="mt-2 text-sm text-red-800 dark:text-red-200">{mapSatelliteError(error)}</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-3 inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl bg-red-600 px-4 text-xs font-semibold text-white"
          >
            <RefreshCw className="h-4 w-4" />
            ลองใหม่
          </button>
        </div>
      )}

      {!isLoading && !isError && list.length === 0 && (
        <div className="rounded-3xl border border-stone-200 bg-white p-8 text-center dark:border-stone-800 dark:bg-stone-900">
          <Satellite className="mx-auto h-10 w-10 text-emerald-700/70 dark:text-emerald-400/70" />
          <p className="mt-3 text-base font-bold text-stone-900 dark:text-stone-100">
            ยังไม่มีแปลงเกษตรที่บันทึกขอบเขต GIS
          </p>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            เริ่มปักหมุดหรือวาดขอบเขตแปลงในเมนู "แปลง GIS" ก่อน จึงจะดึงข้อมูลดาวเทียม Sentinel-2 มาวิเคราะห์ได้
          </p>
          <Link
            to="/garden/new"
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-emerald-700 px-5 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            ไปวาดขอบเขตแปลงแรก
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      {!isLoading && !isError && list.length > 0 && !activeSummary && (
        <div className="rounded-3xl border border-stone-200 bg-white p-8 text-center dark:border-stone-800 dark:bg-stone-900">
          <Satellite className="mx-auto h-9 w-9 text-emerald-700/70 dark:text-emerald-400/70" />
          <p className="mt-2 text-base font-bold text-stone-900 dark:text-stone-100">
            ไม่พบแปลงเกษตรที่เลือกในระบบ
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            แปลงนี้อาจถูกลบหรือยังไม่ได้บันทึกขอบเขต GIS กรุณาเลือกแปลงอื่นจากหน้ารวม
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Link
              to="/analysis"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              ดูแปลงทั้งหมด
            </Link>
            <Link
              to="/garden"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl border border-stone-200 bg-white px-4 text-xs font-semibold text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
            >
              กลับหน้าแปลงเกษตร
            </Link>
          </div>
        </div>
      )}

      {!isLoading && !isError && list.length > 0 && activeSummary && (
        <>
          {/* ตัวเลือกแปลงเมื่อดูจาก /analysis */}
          {!plotId && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {list.map(({ plot, latestIndex, latestAnomaly }) => {
                const isSelected = plot.id === activeSummary.plot.id
                return (
                  <button
                    key={plot.id}
                    type="button"
                    onClick={() => {
                      setSelectedPlotId(plot.id)
                      setOverlayUrl(null)
                      setOverlayBbox(null)
                    }}
                    className={[
                      'flex flex-col justify-between rounded-2xl border p-3.5 text-left transition-colors',
                      isSelected
                        ? 'border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-500 dark:border-emerald-500 dark:bg-emerald-950/30'
                        : 'border-stone-200 bg-white hover:border-emerald-300 dark:border-stone-800 dark:bg-stone-900',
                    ].join(' ')}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-bold text-stone-900 dark:text-stone-100">
                          {plot.plot_name}
                        </span>
                        {latestAnomaly && (
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${SEVERITY_META[latestAnomaly.severity].badgeClass}`}
                          >
                            {SEVERITY_META[latestAnomaly.severity].label}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                        <span>{FARM_CROP_LABELS[plot.crop_type]}</span>
                        {plot.calculated_area_rai != null && (
                          <span className="inline-flex items-center gap-0.5">
                            <Ruler className="h-3 w-3" />
                            {Number(plot.calculated_area_rai).toFixed(2)} ไร่
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between border-t border-stone-100 pt-2 text-[11px] dark:border-stone-800">
                      <span>
                        NDVI:{' '}
                        <strong>
                          {latestIndex?.ndvi_mean != null
                            ? Number(latestIndex.ndvi_mean).toFixed(2)
                            : 'รอซิงค์'}
                        </strong>
                      </span>
                      <span className="truncate text-stone-500">
                        {latestAnomaly
                          ? ANOMALY_TYPE_LABELS[latestAnomaly.anomaly_type]
                          : [plot.district, plot.province].filter(Boolean).join(', ') || 'พร้อมวิเคราะห์'}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          )}

          {/* แผนที่ขอบเขต + ปุ่มเปิด Contextual Tool Panel (ไม่วางหลายปุ่มรกบังพื้นที่) */}
          <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2 text-xs font-semibold text-stone-800 dark:text-stone-200">
                <MapPin className="h-4 w-4 shrink-0 text-emerald-700" />
                <span className="truncate">{activeSummary.plot.plot_name}</span>
                <span className="shrink-0 text-stone-500">
                  ({formatThaiRaiText(activeSummary.plot.calculated_area_rai)})
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={`/garden/${activeSummary.plot.garden_id}`}
                  className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-semibold text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-200"
                >
                  รายละเอียดแปลง
                </Link>
                <button
                  type="button"
                  aria-expanded={toolPanelOpen}
                  aria-haspopup="dialog"
                  onClick={(e) =>
                    toggleOverlay({
                      id: 'tool-menu',
                      surface: 'drawer',
                      triggerElement: e.currentTarget,
                    })
                  }
                  className={[
                    'inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors',
                    toolPanelOpen
                      ? 'bg-emerald-700 text-white'
                      : 'border border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200',
                  ].join(' ')}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  ชั้นข้อมูล & เครื่องมือ
                </button>
              </div>
            </div>
            <Suspense
              fallback={<div className="h-[260px] animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800" />}
            >
              <PlotOverviewMap
                heightClassName="h-[260px] sm:h-[340px]"
                rasterOverlayUrl={overlayUrl}
                rasterOverlayBounds={rasterBounds}
                demoGridOverlay={demoGridOverlay}
                basemapOverride={basemap}
                showLabelsOverride={showLabels}
                hideMapControls
                showHealthLegend
                plots={[
                  {
                    id: activeSummary.plot.id,
                    plotId: activeSummary.plot.id,
                    gardenId: activeSummary.plot.garden_id,
                    name: activeSummary.plot.plot_name,
                    subtitle: FARM_CROP_LABELS[activeSummary.plot.crop_type],
                    areaRai: activeSummary.plot.calculated_area_rai,
                    provinceDistrict: [activeSummary.plot.district, activeSummary.plot.province]
                      .filter(Boolean)
                      .join(', '),
                    lat: activeSummary.plot.centroid_lat,
                    lon: activeSummary.plot.centroid_lon,
                    boundaryGeoJson: activeSummary.plot.boundary_geojson,
                    ndviMean: latestIdx?.ndvi_mean != null ? Number(latestIdx.ndvi_mean) : null,
                    ndmiMean: latestIdx?.ndmi_mean != null ? Number(latestIdx.ndmi_mean) : null,
                    severity: activeSummary.latestAnomaly?.severity ?? null,
                    isDemo: Boolean(latestIdx?.is_demo),
                  },
                ]}
              />
            </Suspense>
          </div>

          {/* Contextual Tool Panel (Map Layers + Linked Farm Tools) */}
          <FloatingDrawer
            open={toolPanelOpen}
            title="เครื่องมือแผนที่และแปลงเกษตร"
            subtitle={activeSummary.plot.plot_name}
            side="right"
            onClose={() => closeOverlay('tool-menu')}
          >
            <div className="space-y-5">
              <div className="space-y-2.5">
                <p className="text-xs font-bold text-stone-500 uppercase dark:text-stone-400">
                  ชั้นข้อมูลแผนที่ (Map Layers)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {(['satellite', 'street'] as const).map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => setBasemap(kind)}
                      className={[
                        'min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-2xl border px-3 text-xs font-semibold',
                        basemap === kind
                          ? 'border-emerald-700 bg-emerald-700 text-white'
                          : 'border-stone-200 bg-white text-stone-700 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-200',
                      ].join(' ')}
                    >
                      <Layers className="h-4 w-4" />
                      {BASEMAP_TILES[kind].label}
                    </button>
                  ))}
                </div>

                {basemap === 'satellite' && (
                  <button
                    type="button"
                    onClick={() => setShowLabels((v) => !v)}
                    className={[
                      'flex min-h-[44px] w-full items-center justify-between rounded-2xl border px-3.5 text-xs font-semibold',
                      showLabels
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                        : 'border-stone-200 bg-white text-stone-700 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-300',
                    ].join(' ')}
                  >
                    <span>ซ้อนชื่อถนนและหมู่บ้าน (Hybrid Labels)</span>
                    <span>{showLabels ? 'เปิด' : 'ปิด'}</span>
                  </button>
                )}

                {!overlayUrl && latestIdx?.is_demo && latestIdx.ndvi_mean != null && (
                  <button
                    type="button"
                    onClick={() => setShowDemoGrid((v) => !v)}
                    className={[
                      'flex min-h-[44px] w-full items-center justify-between rounded-2xl border px-3.5 text-xs font-semibold',
                      showDemoGrid
                        ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
                        : 'border-stone-200 bg-white text-stone-700 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-300',
                    ].join(' ')}
                  >
                    <span>ชั้นจำลองโซน NDVI (Demo Grid)</span>
                    <span>{showDemoGrid ? 'เปิด' : 'ปิด'}</span>
                  </button>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-stone-500 uppercase dark:text-stone-400">
                  เครื่องมือวิเคราะห์และจัดการแปลงนี้
                </p>
                <div className="grid grid-cols-1 gap-2">
                  <Link
                    to={`/garden/${activeSummary.plot.garden_id}`}
                    onClick={() => closeOverlay('tool-menu', { skipHistoryBack: true })}
                    className="touch-target flex items-center gap-2.5 rounded-2xl border border-stone-200 bg-white px-3.5 text-xs font-semibold text-stone-800 hover:bg-stone-50 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-200"
                  >
                    <MapPin className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                    รายละเอียดและประวัติกิจกรรมแปลง GIS
                  </Link>
                  <Link
                    to={
                      activeSummary.plot.calculated_area_rai != null &&
                      Number(activeSummary.plot.calculated_area_rai) > 0
                        ? `/calculator?areaRai=${encodeURIComponent(Number(activeSummary.plot.calculated_area_rai).toFixed(2))}`
                        : '/calculator'
                    }
                    onClick={() => closeOverlay('tool-menu', { skipHistoryBack: true })}
                    className="touch-target flex items-center gap-2.5 rounded-2xl border border-stone-200 bg-white px-3.5 text-xs font-semibold text-stone-800 hover:bg-stone-50 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-200"
                  >
                    <Calculator className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                    คำนวณปุ๋ย/น้ำจากพื้นที่แปลงนี้
                  </Link>
                  <Link
                    to={`/planner?areaRai=${encodeURIComponent(activeSummary.plot.calculated_area_rai != null && Number(activeSummary.plot.calculated_area_rai) > 0 ? Number(activeSummary.plot.calculated_area_rai).toFixed(2) : '1')}&name=${encodeURIComponent(activeSummary.plot.plot_name)}`}
                    onClick={() => closeOverlay('tool-menu', { skipHistoryBack: true })}
                    className="touch-target flex items-center gap-2.5 rounded-2xl border border-stone-200 bg-white px-3.5 text-xs font-semibold text-stone-800 hover:bg-stone-50 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-200"
                  >
                    <CalendarRange className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                    วางแผนต้นทุน-รายได้และกำไรสุทธิ
                  </Link>
                  <Link
                    to={`/ledger?gardenId=${activeSummary.plot.garden_id}`}
                    onClick={() => closeOverlay('tool-menu', { skipHistoryBack: true })}
                    className="touch-target flex items-center gap-2.5 rounded-2xl border border-stone-200 bg-white px-3.5 text-xs font-semibold text-stone-800 hover:bg-stone-50 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-200"
                  >
                    <Wallet className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                    บันทึกรายรับ-รายจ่ายของแปลงนี้
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      const p = activeSummary.plot
                      if (p.centroid_lat != null && p.centroid_lon != null) {
                        saveWeatherLocation({
                          name: [p.district, p.province].filter(Boolean).join(', ') || p.plot_name,
                          lat: Number(p.centroid_lat),
                          lon: Number(p.centroid_lon),
                          placeDetails: {
                            subdistrict: p.subdistrict,
                            district: p.district,
                            province: p.province,
                            country: 'ประเทศไทย',
                          },
                        })
                      }
                      closeOverlay('tool-menu', { skipHistoryBack: true })
                      navigate('/weather')
                    }}
                    className="touch-target flex items-center gap-2.5 rounded-2xl border border-stone-200 bg-white px-3.5 text-left text-xs font-semibold text-stone-800 hover:bg-stone-50 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-200"
                  >
                    <CloudSun className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                    เช็กพยากรณ์อากาศ 7 วัน ณ จุดแปลงนี้
                  </button>
                </div>
              </div>
            </div>
          </FloatingDrawer>

          {/* แผงวิเคราะห์ดาวเทียม + GeoAI */}
          <PlotAnalysisSection
            key={activeSummary.plot.id}
            plot={activeSummary.plot}
            onPreviewUrlChange={handlePreviewUrlChange}
          />
        </>
      )}
    </section>
  )
}
