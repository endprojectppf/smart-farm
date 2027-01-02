import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Droplets,
  HelpCircle,
  Leaf,
  Loader2,
  MessageCircle,
  Printer,
  RefreshCw,
  Satellite,
  Sparkles,
} from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  ANOMALY_TYPE_LABELS,
  GEOAI_PRIORITY_DISCLAIMER,
  interpretNdmi,
  interpretNdvi,
  OBSERVATION_CATEGORY_LABELS,
  SEVERITY_META,
} from '../../../lib/geoai'
import { trackEvent } from '../../../lib/telemetry'
import type {
  AnomalyEvent,
  FarmPlot,
  FieldVerdict,
  ObservationCategory,
  VegetationIndex,
} from '../../../types/db'
import { useAuth } from '../../auth/hooks/useAuth'
import { buildLocalDemoIndices, mapSatelliteError } from '../api'
import {
  useFieldObservationMutation,
  usePlotAnalysisQuery,
  useRunGeoAiMutation,
  useSyncSatelliteMutation,
} from '../hooks/useSatellite'

interface PlotAnalysisSectionProps {
  plot: FarmPlot
  onPreviewUrlChange?: (url: string | null, bbox: number[] | null) => void
}

const VERDICT_OPTIONS: Array<{ value: FieldVerdict; label: string }> = [
  { value: 'confirmed_issue', label: 'พบอาการผิดปกติจริงตามที่แจ้ง' },
  { value: 'false_alarm_normal', label: 'เดินตรวจแล้วปกติ (ผลัดใบ/แสงเงา)' },
  { value: 'uncertain', label: 'ยังไม่แน่ใจ ต้องติดตามต่อ' },
]

const CATEGORY_OPTIONS: Array<{ value: ObservationCategory; label: string }> = [
  { value: 'no_issue', label: OBSERVATION_CATEGORY_LABELS.no_issue },
  { value: 'wintering', label: OBSERVATION_CATEGORY_LABELS.wintering },
  { value: 'yellow_leaf', label: OBSERVATION_CATEGORY_LABELS.yellow_leaf },
  { value: 'localized_damage', label: OBSERVATION_CATEGORY_LABELS.localized_damage },
  { value: 'uncertain', label: OBSERVATION_CATEGORY_LABELS.uncertain },
]

const BASELINE_SOURCE_LABELS: Record<string, string> = {
  same_plot_same_season: 'ฐานข้อมูลฤดูกาลเดียวกันของแปลงนี้',
  same_plot_history: 'ฐานข้อมูลประวัติแปลงนี้ (Median ปลอดเมฆ)',
  crop_phase_default: 'ฐานมาตรฐานพืช/ระยะการเจริญเติบโต (รอสะสมรอบภาพเพิ่ม)',
}

const REVIEW_BADGE_META: Record<string, { label: string; cls: string }> = {
  pending_review: {
    label: 'รอแอดมินตรวจคุณภาพ Ground Truth',
    cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  },
  validated_ground_truth: {
    label: 'ยืนยันเป็น Ground Truth แล้ว',
    cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  },
  rejected_noisy: {
    label: 'ไม่ผ่านเกณฑ์คุณภาพ (ตัดออกจากการคำนวณ)',
    cls: 'bg-stone-200 text-stone-700 dark:bg-stone-800 dark:text-stone-300',
  },
}

// แผงวิเคราะห์ดาวเทียม (NDVI/NDMI), Time-series, GeoAI และผลยืนยันภาคสนามของ 1 แปลง
export function PlotAnalysisSection({ plot, onPreviewUrlChange }: PlotAnalysisSectionProps) {
  const { user } = useAuth()
  const [mountNow] = useState(() => Date.now())
  const [daysWindow, setDaysWindow] = useState<number>(90)
  const [localDemoIndices, setLocalDemoIndices] = useState<VegetationIndex[] | null>(null)
  const [localDemoAnomaly, setLocalDemoAnomaly] = useState<AnomalyEvent | null>(null)
  const [syncNotice, setSyncNotice] = useState<{
    type: 'info' | 'warn' | 'need_demo'
    text: string
  } | null>(null)

  const [verdict, setVerdict] = useState<FieldVerdict>('confirmed_issue')
  const [obsCategory, setObsCategory] = useState<ObservationCategory>('yellow_leaf')
  const [symptomsInput, setSymptomsInput] = useState('')
  const [subLocationNote, setSubLocationNote] = useState('')
  const [obsPhotoFile, setObsPhotoFile] = useState<File | null>(null)
  const [obsNotes, setObsNotes] = useState('')
  const [obsSavedMsg, setObsSavedMsg] = useState<string | null>(null)
  const [copiedReport, setCopiedReport] = useState(false)

  const analysisQuery = usePlotAnalysisQuery(plot.id)
  const syncMutation = useSyncSatelliteMutation(plot.id)
  const geoAiMutation = useRunGeoAiMutation(plot.id)
  const obsMutation = useFieldObservationMutation()

  const bundle = analysisQuery.data
  const indices = useMemo(() => {
    if (bundle?.indices && bundle.indices.length > 0) return bundle.indices
    return localDemoIndices ?? []
  }, [bundle?.indices, localDemoIndices])

  const latestIndex = indices[indices.length - 1] ?? null
  const prevIndex = indices.length >= 2 ? indices[indices.length - 2] : null
  const anomalies = useMemo(() => {
    if (bundle?.anomalies && bundle.anomalies.length > 0) return bundle.anomalies
    return localDemoAnomaly ? [localDemoAnomaly] : []
  }, [bundle?.anomalies, localDemoAnomaly])
  const latestAnomaly = anomalies[0] ?? null

  const isAnyDemo = Boolean(latestIndex?.is_demo || latestAnomaly?.is_demo || localDemoIndices)
  const ndviMeta = interpretNdvi(latestIndex?.ndvi_mean, plot.rubber_phase)
  const ndmiMeta = interpretNdmi(latestIndex?.ndmi_mean)

  const latestScene = bundle?.latestScene ?? null
  const sceneMeta = (latestScene?.metadata ?? {}) as Record<string, unknown>
  const processingVersion =
    typeof sceneMeta.processing_version === 'string'
      ? sceneMeta.processing_version
      : latestAnomaly?.processing_version || (isAnyDemo ? 's2-l2a-v3.2-demo' : 's2-l2a-v3.2')
  const ndviBandsLabel =
    typeof sceneMeta.ndvi_bands === 'string' ? sceneMeta.ndvi_bands : 'B08 (10m NIR), B04 (10m Red)'
  const ndmiBandsLabel =
    typeof sceneMeta.ndmi_bands === 'string'
      ? sceneMeta.ndmi_bands
      : 'B08 (10m NIR), B11 (20m SWIR → 10m resampled)'
  const sclClasses = Array.isArray(sceneMeta.scl_masked_classes)
    ? sceneMeta.scl_masked_classes.join(', ')
    : '1, 3, 8, 9, 10'
  const validRatioNum =
    latestIndex?.valid_pixel_ratio != null ? Number(latestIndex.valid_pixel_ratio) : null
  const isSufficientPixels = validRatioNum == null ? true : validRatioNum >= 0.4
  const recentObservations = bundle?.observations ?? []

  const previewUrl = bundle?.previewSignedUrl ?? null
  const previewBbox = bundle?.latestScene?.bbox ?? null
  useEffect(() => {
    if (onPreviewUrlChange && bundle) {
      onPreviewUrlChange(previewUrl, previewBbox)
    }
  }, [onPreviewUrlChange, bundle, previewUrl, previewBbox])

  const chartData = useMemo(() => {
    const cutoffIso = new Date(mountNow - daysWindow * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10)
    return indices
      .filter((row) => row.observed_date >= cutoffIso)
      .map((row) => ({
        date: row.observed_date.slice(5),
        fullDate: row.observed_date,
        ndvi: row.ndvi_mean != null ? Number(row.ndvi_mean) : null,
        ndmi: row.ndmi_mean != null ? Number(row.ndmi_mean) : null,
        rainMm: row.rainfall_mm_7d != null ? Number(row.rainfall_mm_7d) : 0,
      }))
  }, [indices, daysWindow, mountNow])

  const handleSync = async (allowDemo: boolean) => {
    if (!user) return
    setSyncNotice(null)
    try {
      const res = await syncMutation.mutateAsync({
        userId: user.id,
        cropType: plot.crop_type,
        rubberPhase: plot.rubber_phase,
        days: daysWindow,
        allowDemo,
      })
      void trackEvent('satellite_sync', 'satellite', {
        mode: res.mode,
        is_demo: res.isDemo,
        synced: res.syncedCount,
      })

      if (!res.satelliteReady) {
        setSyncNotice({
          type: 'need_demo',
          text: res.message,
        })
        return
      }
      if (res.localDemoIndices) {
        setLocalDemoIndices(res.localDemoIndices)
      } else {
        setLocalDemoIndices(null)
        if (!res.isDemo) {
          setLocalDemoAnomaly(null)
        }
        const refetched = await analysisQuery.refetch()
        const refreshedIndices = refetched.data?.indices ?? []
        if (allowDemo && refreshedIndices.length === 0) {
          // กรณี Edge สำเร็จแต่ยังไม่มีแถวในฐานข้อมูล (เช่น ยังไม่รัน SQL 009) ให้แสดงชุดสาธิตบนหน้าเว็บทันที
          setLocalDemoIndices(
            buildLocalDemoIndices({
              plotId: plot.id,
              userId: user.id,
              cropType: plot.crop_type,
              rubberPhase: plot.rubber_phase,
              days: daysWindow,
            }),
          )
        }
      }
      setSyncNotice({
        type: res.isDemo ? 'warn' : 'info',
        text: res.message,
      })
    } catch (err) {
      const friendly = mapSatelliteError(err)
      const isMissingGeometry = friendly.includes('ขอบเขตแปลง')
      setSyncNotice({
        type: isMissingGeometry ? 'warn' : 'need_demo',
        text: friendly,
      })
    }
  }

  const handleAnalyzeGeoAi = async () => {
    if (!user || indices.length === 0) return
    setSyncNotice(null)
    try {
      const res = await geoAiMutation.mutateAsync({
        userId: user.id,
        cropType: plot.crop_type,
        rubberPhase: plot.rubber_phase,
        localIndices: indices,
      })
      void trackEvent('geoai_analyze', 'geoai', {
        severity: res.event.severity,
        anomaly_type: res.event.anomaly_type,
        is_demo: res.event.is_demo,
      })
      if (!res.usedServerEdge) {
        setLocalDemoAnomaly(res.event)
      } else {
        setLocalDemoAnomaly(null)
      }
      setSyncNotice({
        type: res.event.is_demo ? 'warn' : 'info',
        text: res.message,
      })
    } catch (err) {
      setSyncNotice({ type: 'warn', text: mapSatelliteError(err) })
    }
  }

  const handleSaveObservation = async (e: FormEvent) => {
    e.preventDefault()
    if (!user || !latestAnomaly) return
    setObsSavedMsg(null)
    try {
      await obsMutation.mutateAsync({
        anomalyId: latestAnomaly.id,
        plotId: plot.id,
        userId: user.id,
        verdict,
        observationCategory: obsCategory,
        observedSymptoms: symptomsInput,
        subLocationNote,
        photoFile: obsPhotoFile,
        notes: obsNotes,
      })
      void trackEvent('field_verify', 'geoai', { verdict, category: obsCategory })
      setSymptomsInput('')
      setSubLocationNote('')
      setObsPhotoFile(null)
      setObsNotes('')
      setObsSavedMsg(
        latestAnomaly.id.startsWith('local-')
          ? 'บันทึกผลการตรวจจำลองบนหน้าจอแล้ว (รัน SQL 009/012 และ Deploy Edge Function เพื่อบันทึกถาวร)'
          : 'บันทึกผลยืนยันภาคสนามเรียบร้อยแล้ว (สถานะ: รอแอดมินตรวจสอบคุณภาพเป็น Ground Truth)',
      )
    } catch (err) {
      setObsSavedMsg(mapSatelliteError(err))
    }
  }

  const deltaNdviDisplay =
    latestIndex?.ndvi_mean != null && prevIndex?.ndvi_mean != null
      ? Number(latestIndex.ndvi_mean) - Number(prevIndex.ndvi_mean)
      : null

  const handleCopyReport = async () => {
    const lines = [
      `รายงานติดตามแปลงเกษตร GIS & GeoAI: ${plot.plot_name}`,
      isAnyDemo ? '[โหมดสาธิต Demo Synthetic — ข้อมูลจำลองเพื่อการทดสอบ]' : '[ข้อมูลดาวเทียม Sentinel-2]',
      `ขนาดพื้นที่: ${plot.calculated_area_rai != null ? `${Number(plot.calculated_area_rai).toFixed(2)} ไร่` : '-'}`,
      `พิกัดกลาง: ${plot.centroid_lat != null && plot.centroid_lon != null ? `${Number(plot.centroid_lat).toFixed(5)}, ${Number(plot.centroid_lon).toFixed(5)}` : '-'}`,
      latestIndex
        ? `รอบข้อมูลล่าสุด: ${latestIndex.observed_date} | NDVI: ${latestIndex.ndvi_mean ?? '-'} | NDMI: ${latestIndex.ndmi_mean ?? '-'} | เมฆ: ${latestIndex.cloud_cover_pct ?? '-'}% | ฝน 7 วัน: ${latestIndex.rainfall_mm_7d ?? '-'} มม.`
        : 'รอบข้อมูลล่าสุด: ยังไม่ได้ซิงค์ข้อมูล',
      latestAnomaly
        ? `ผลวิเคราะห์ GeoAI: ${ANOMALY_TYPE_LABELS[latestAnomaly.anomaly_type]} (ระดับ: ${SEVERITY_META[latestAnomaly.severity].label}, Z-score: ${latestAnomaly.z_score_ndvi ?? '-'}, ΔNDVI: ${latestAnomaly.delta_ndvi ?? '-'})`
        : 'ผลวิเคราะห์ GeoAI: ยังไม่ได้รันการวิเคราะห์',
      latestAnomaly?.rule_summary ? `สรุปเชิงสถิติ: ${latestAnomaly.rule_summary}` : '',
      latestAnomaly?.seasonal_note ? `บริบทฤดูกาล: ${latestAnomaly.seasonal_note}` : '',
      latestAnomaly?.ai_explanation ? `\nคำแนะนำ GeoAI:\n${latestAnomaly.ai_explanation}` : '',
    ].filter(Boolean)

    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      setCopiedReport(true)
      setTimeout(() => setCopiedReport(false), 2000)
    } catch {
      // ข้ามหากเบราว์เซอร์ไม่รองรับ clipboard
    }
  }

  return (
    <div className="space-y-4">
      {/* แถบควบคุมดาวเทียม */}
      <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              <Satellite className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  ติดตามสุขภาพพืชด้วยดาวเทียม (Sentinel-2) & GeoAI
                </h3>
                {isAnyDemo ? (
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                    โหมดสาธิต (Demo Mode)
                  </span>
                ) : (
                  latestIndex && (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                      ข้อมูลดาวเทียมจริง Sentinel-2 (CDSE)
                    </span>
                  )
                )}
              </div>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                คำนวณ NDVI (ความเขียวทรงพุ่ม) และ NDMI (ความชื้นใบ) พร้อมคัดเมฆด้วย Sentinel-2 SCL
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-stone-200 bg-stone-50 p-0.5 dark:border-stone-800 dark:bg-stone-950">
              {[30, 90, 180].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDaysWindow(d)}
                  className={[
                    'min-h-9 rounded-lg px-2.5 text-xs font-semibold',
                    daysWindow === d
                      ? 'bg-emerald-700 text-white'
                      : 'text-stone-600 dark:text-stone-300',
                  ].join(' ')}
                >
                  {d} วัน
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void handleSync(false)}
              disabled={syncMutation.isPending}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {syncMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              ดึงข้อมูลดาวเทียม
            </button>
          </div>
        </div>

        {/* แจ้งเตือนสถานะ Migration 009 */}
        {bundle && !bundle.migrationReady && (
          <div className="mt-3 flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              ฐานข้อมูลดาวเทียมยังไม่พร้อม: กรุณารันไฟล์ <code>009_phase3_4_5_satellite_geoai.sql</code>{' '}
              ใน Supabase SQL Editor เพื่อบันทึกผลวิเคราะห์ถาวร (ระหว่างนี้ทดสอบโหมดสาธิตบนหน้าเว็บได้)
            </span>
          </div>
        )}

        {/* แจ้งเตือน Demo Mode หรือขออนุญาตจำลองอย่างโปร่งใส */}
        {isAnyDemo && (
          <div className="mt-3 flex items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <strong>โหมดสาธิต (Demo Synthetic):</strong> ข้อมูล NDVI/NDMI ด้านล่างเป็นชุดข้อมูลจำลองตามฤดูกาลภาคใต้เพื่อทดสอบระบบจนกว่าจะตั้งค่า <code>CDSE_CLIENT_ID</code> และ <code>CDSE_CLIENT_SECRET</code> บนเซิร์ฟเวอร์
            </span>
          </div>
        )}

        {syncNotice && (
          <div
            className={[
              'mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3 text-xs',
              syncNotice.type === 'need_demo' || syncNotice.type === 'warn'
                ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200',
            ].join(' ')}
          >
            <span>{syncNotice.text}</span>
            {syncNotice.type === 'need_demo' && (
              <button
                type="button"
                onClick={() => void handleSync(true)}
                disabled={syncMutation.isPending}
                className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl bg-amber-700 px-3 text-xs font-semibold text-white hover:bg-amber-800"
              >
                <Sparkles className="h-3.5 w-3.5" />
                ทดลองสร้างข้อมูลสาธิต (Demo Mode)
              </button>
            )}
          </div>
        )}
      </div>

      {/* Loading */}
      {analysisQuery.isLoading && (
        <div className="h-44 animate-pulse rounded-3xl bg-stone-200 dark:bg-stone-800" />
      )}

      {/* Error */}
      {!analysisQuery.isLoading && analysisQuery.isError && indices.length === 0 && (
        <div className="rounded-3xl border border-red-200 bg-red-50 p-5 text-center dark:border-red-900/60 dark:bg-red-950/40">
          <AlertCircle className="mx-auto h-7 w-7 text-red-600" />
          <p className="mt-1 text-sm text-red-800 dark:text-red-200">
            {mapSatelliteError(analysisQuery.error)}
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => void analysisQuery.refetch()}
              disabled={analysisQuery.isFetching}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              {analysisQuery.isFetching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              ลองใหม่
            </button>
            <button
              type="button"
              onClick={() => void handleSync(true)}
              disabled={syncMutation.isPending}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl border border-amber-300 bg-amber-50 px-4 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <Sparkles className="h-4 w-4" />
              ทดลองโหมดสาธิต (Demo)
            </button>
          </div>
        </div>
      )}

      {/* Empty State */}
      {!analysisQuery.isLoading && !analysisQuery.isError && indices.length === 0 && (
        <div className="rounded-3xl border border-stone-200 bg-white p-6 text-center dark:border-stone-800 dark:bg-stone-900">
          <Satellite className="mx-auto h-9 w-9 text-emerald-700/70 dark:text-emerald-400/70" />
          <p className="mt-2 text-sm font-bold text-stone-800 dark:text-stone-200">
            ยังไม่มีข้อมูลภาพดาวเทียมสำหรับแปลงนี้
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            กดปุ่ม <strong>"ดึงข้อมูลดาวเทียม"</strong> ด้านบนเพื่อเชื่อมต่อ Sentinel-2 หรือทดลองโหมดสาธิตเพื่อดูกราฟและ GeoAI
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => void handleSync(false)}
              disabled={syncMutation.isPending}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <RefreshCw className="h-4 w-4" />
              ดึงข้อมูลดาวเทียมจริง
            </button>
            <button
              type="button"
              onClick={() => void handleSync(true)}
              disabled={syncMutation.isPending}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl border border-amber-300 bg-amber-50 px-4 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <Sparkles className="h-4 w-4" />
              ทดลองโหมดสาธิต (Demo)
            </button>
          </div>
        </div>
      )}

      {/* KPI Cards + Chart + GeoAI Panel */}
      {indices.length > 0 && latestIndex && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-center justify-between text-xs text-stone-500">
                <span>NDVI (ความเขียวใบ)</span>
                <Leaf className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              </div>
              <p className={`mt-1.5 text-2xl font-bold ${ndviMeta.colorClass}`}>
                {latestIndex.ndvi_mean != null ? Number(latestIndex.ndvi_mean).toFixed(2) : '-'}
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-stone-600 dark:text-stone-300">
                {ndviMeta.label}
                {deltaNdviDisplay != null &&
                  ` (${deltaNdviDisplay >= 0 ? '+' : ''}${deltaNdviDisplay.toFixed(2)})`}
              </p>
            </div>

            <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-center justify-between text-xs text-stone-500">
                <span>NDMI (ความชื้นทรงพุ่ม)</span>
                <Droplets className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              </div>
              <p className={`mt-1.5 text-2xl font-bold ${ndmiMeta.colorClass}`}>
                {latestIndex.ndmi_mean != null ? Number(latestIndex.ndmi_mean).toFixed(2) : '-'}
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-stone-600 dark:text-stone-300">
                {ndmiMeta.label}
              </p>
            </div>

            <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-center justify-between text-xs text-stone-500">
                <span>เมฆ / คุณภาพภาพ</span>
                <Cloud className="h-4 w-4 text-stone-500" />
              </div>
              <p className="mt-1.5 text-2xl font-bold text-stone-900 dark:text-stone-100">
                {latestIndex.cloud_cover_pct != null
                  ? `${Number(latestIndex.cloud_cover_pct).toFixed(0)}%`
                  : '-'}
              </p>
              <p className="mt-0.5 text-[11px] text-stone-500">
                พิกเซลใช้ได้{' '}
                {latestIndex.valid_pixel_ratio != null
                  ? `${(Number(latestIndex.valid_pixel_ratio) * 100).toFixed(0)}%`
                  : '-'}
              </p>
            </div>

            <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-center justify-between text-xs text-stone-500">
                <span>อัปเดตล่าสุด / ฝน 7 วัน</span>
                <Activity className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              </div>
              <p className="mt-1.5 text-sm font-bold text-stone-900 dark:text-stone-100">
                {latestIndex.observed_date}
              </p>
              <p className="mt-1 text-[11px] text-stone-500">
                ฝนสะสม 7 วัน:{' '}
                {latestIndex.rainfall_mm_7d != null
                  ? `${Number(latestIndex.rainfall_mm_7d).toFixed(1)} มม.`
                  : '-'}
              </p>
            </div>
          </div>

          {/* เมทาดาตาคุณภาพภาพดาวเทียมและความละเอียดแบนด์ */}
          <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold text-stone-800 dark:text-stone-200">
                แหล่งข้อมูลภาพดาวเทียมและรายละเอียดแบนด์ (Provenance & Band Resolution)
              </h4>
              <span
                className={[
                  'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                  isSufficientPixels
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
                ].join(' ')}
              >
                {isSufficientPixels
                  ? 'ข้อมูลเพียงพอต่อการแปลผล (≥ 40%)'
                  : 'พิกเซลชัด < 40% — งดสรุปความผิดปกติ'}
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-1 gap-2 text-[11px] text-stone-600 sm:grid-cols-2 lg:grid-cols-4 dark:text-stone-300">
              <div className="rounded-xl bg-stone-50 p-2.5 dark:bg-stone-950">
                <span className="text-stone-400">Scene ID / รุ่นประมวลผล</span>
                <p className="mt-0.5 truncate font-mono font-semibold text-stone-800 dark:text-stone-100">
                  {latestScene?.scene_id ??
                    `${latestIndex.is_demo ? 'DEMO' : 'CDSE-S2L2A'}-${latestIndex.observed_date}`}
                </p>
                <p className="text-[10px] text-stone-500">เวอร์ชัน: {processingVersion}</p>
              </div>
              <div className="rounded-xl bg-stone-50 p-2.5 dark:bg-stone-950">
                <span className="text-stone-400">แบนด์ NDVI</span>
                <p className="mt-0.5 font-medium text-stone-800 dark:text-stone-100">
                  {ndviBandsLabel}
                </p>
                <p className="text-[10px] text-stone-500">กริดละเอียด ~10 เมตร</p>
              </div>
              <div className="rounded-xl bg-stone-50 p-2.5 dark:bg-stone-950">
                <span className="text-stone-400">แบนด์ NDMI</span>
                <p className="mt-0.5 font-medium text-stone-800 dark:text-stone-100">
                  {ndmiBandsLabel}
                </p>
                <p className="text-[10px] text-stone-500">
                  B11 (20 ม.) ถูก Resample เป็นกริด 10 ม.
                </p>
              </div>
              <div className="rounded-xl bg-stone-50 p-2.5 dark:bg-stone-950">
                <span className="text-stone-400">Cloud Mask (SCL)</span>
                <p className="mt-0.5 font-mono font-medium text-stone-800 dark:text-stone-100">
                  ตัดคลาส [{sclClasses}]
                </p>
                <p className="text-[10px] text-stone-500">
                  อ้างอิงเฉพาะพิกเซลไม่ติดเมฆ/เงาเมฆ
                </p>
              </div>
            </div>
          </div>

          {/* กราฟ Time-Series NDVI / NDMI + ปริมาณฝน */}
          <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                แนวโน้มดัชนีพืชและปริมาณฝน ({daysWindow} วัน)
              </h4>
              <span className="text-[11px] text-stone-500 dark:text-stone-400">
                เขียว: NDVI • ฟ้า: NDMI • เทาอ่อน: ฝน (มม.)
              </span>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis yAxisId="idx" domain={[-0.2, 1]} tick={{ fontSize: 11 }} />
                  <YAxis yAxisId="rain" orientation="right" tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar
                    yAxisId="rain"
                    dataKey="rainMm"
                    name="ฝน 7 วัน (มม.)"
                    fill="#94a3b8"
                    opacity={0.35}
                    radius={[4, 4, 0, 0]}
                  />
                  <Line
                    yAxisId="idx"
                    type="monotone"
                    dataKey="ndvi"
                    name="NDVI (ความเขียว)"
                    stroke="#047857"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                  <Line
                    yAxisId="idx"
                    type="monotone"
                    dataKey="ndmi"
                    name="NDMI (ความชื้น)"
                    stroke="#0284c7"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* แผงวิเคราะห์ GeoAI 3 ชั้น */}
          <div className="space-y-3 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                  การวิเคราะห์ความผิดปกติเชิงพื้นที่ (GeoAI Engine)
                </h4>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  คำนวณ Z-score + ฤดูผลัดใบยางพาราก่อนให้ AI สรุปคำแนะนำภาษาไทย
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleAnalyzeGeoAi()}
                disabled={geoAiMutation.isPending}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {geoAiMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                วิเคราะห์ด้วย GeoAI
              </button>
            </div>

            {!latestAnomaly ? (
              <p className="rounded-2xl bg-stone-50 p-4 text-center text-xs text-stone-500 dark:bg-stone-950">
                กดปุ่ม <strong>"วิเคราะห์ด้วย GeoAI"</strong> เพื่อให้ระบบตรวจหาความผิดปกติเชิงสถิติและสรุปแนวทางดูแลแปลง
              </p>
            ) : (
              <div
                className={`space-y-3 rounded-2xl border p-4 ${SEVERITY_META[latestAnomaly.severity].borderClass}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${SEVERITY_META[latestAnomaly.severity].badgeClass}`}
                    >
                      ระดับ: {SEVERITY_META[latestAnomaly.severity].label}
                    </span>
                    <span className="text-sm font-bold text-stone-900 dark:text-stone-100">
                      {ANOMALY_TYPE_LABELS[latestAnomaly.anomaly_type]}
                    </span>
                  </div>
                  <span className="text-xs text-stone-500">
                    ความเชื่อมั่น{' '}
                    {latestAnomaly.confidence != null
                      ? `${Math.round(Number(latestAnomaly.confidence) * 100)}%`
                      : '-'}
                    {latestAnomaly.multi_pass_confirmed ? ' • ยืนยันต่อเนื่อง ≥ 2 รอบ' : ''}
                  </span>
                </div>

                {/* ข้อกำหนดการใช้งาน GeoAI อย่างรับผิดชอบ */}
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] font-medium text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                  ⚠️ {GEOAI_PRIORITY_DISCLAIMER}
                </div>

                {/* ชั้นที่ 1: หลักฐานเชิงสถิติ (Deterministic Baseline & Variance Evidence) */}
                <div className="space-y-1.5 rounded-xl bg-stone-50 p-3 dark:bg-stone-950">
                  <p className="text-[11px] font-bold text-stone-700 dark:text-stone-200">
                    1) หลักฐานเชิงสถิติและการเปรียบเทียบฐานแปลง (Geospatial Statistical Evidence)
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-3 lg:grid-cols-6">
                    <div>
                      <span className="text-stone-500">NDVI ล่าสุด / ฐานแปลง</span>
                      <p className="font-mono font-bold text-stone-900 dark:text-stone-100">
                        {latestAnomaly.ndvi_mean != null ? Number(latestAnomaly.ndvi_mean).toFixed(2) : '-'} /{' '}
                        {latestAnomaly.baseline_ndvi != null
                          ? Number(latestAnomaly.baseline_ndvi).toFixed(2)
                          : '-'}
                      </p>
                    </div>
                    <div>
                      <span className="text-stone-500">Z-score (NDVI)</span>
                      <p className="font-mono font-bold text-stone-900 dark:text-stone-100">
                        {latestAnomaly.z_score_ndvi ?? '-'}
                      </p>
                    </div>
                    <div>
                      <span className="text-stone-500">Δ NDVI รอบก่อน</span>
                      <p className="font-mono font-bold text-stone-900 dark:text-stone-100">
                        {latestAnomaly.delta_ndvi ?? '-'}
                      </p>
                    </div>
                    <div>
                      <span className="text-stone-500">Δ NDMI ความชื้น</span>
                      <p className="font-mono font-bold text-stone-900 dark:text-stone-100">
                        {latestAnomaly.delta_ndmi ?? '-'}
                      </p>
                    </div>
                    <div>
                      <span className="text-stone-500">ความต่างในแปลง (SD)</span>
                      <p className="font-mono font-bold text-stone-900 dark:text-stone-100">
                        {latestAnomaly.spatial_std_ndvi ?? '-'}
                      </p>
                    </div>
                    <div>
                      <span className="text-stone-500">ขนาดแปลง / วันที่ภาพ</span>
                      <p className="font-mono font-bold text-stone-900 dark:text-stone-100">
                        {plot.calculated_area_rai != null
                          ? `${Number(plot.calculated_area_rai).toFixed(1)} ไร่`
                          : '-'}{' '}
                        • {latestAnomaly.detected_date.slice(5)}
                      </p>
                    </div>
                  </div>
                  {latestAnomaly.baseline_source && (
                    <p className="text-[11px] text-stone-500">
                      แหล่งค่าฐานเปรียบเทียบ:{' '}
                      {BASELINE_SOURCE_LABELS[latestAnomaly.baseline_source] ??
                        latestAnomaly.baseline_source}
                    </p>
                  )}
                </div>

                {latestAnomaly.seasonal_note && (
                  <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
                    บริบทฤดูกาลภาคใต้: {latestAnomaly.seasonal_note}
                  </p>
                )}

                {latestAnomaly.ai_explanation && (
                  <div className="space-y-1 rounded-xl bg-white/80 p-3 text-xs leading-relaxed text-stone-800 dark:bg-stone-900 dark:text-stone-200">
                    <p className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                      2) คำอธิบายและข้อแนะนำการเดินสำรวจ (AI Explanation)
                    </p>
                    <p className="whitespace-pre-wrap">{latestAnomaly.ai_explanation}</p>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 print:hidden">
                  <Link
                    to={`/chat?q=${encodeURIComponent(
                      `แปลง "${plot.plot_name}" พบสถานะ ${ANOMALY_TYPE_LABELS[latestAnomaly.anomaly_type]} (NDVI ${latestAnomaly.ndvi_mean ?? '-'}, NDMI ${latestAnomaly.ndmi_mean ?? '-'}) ควรเดินตรวจและดูแลต่ออย่างไร`,
                    )}`}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 dark:border-emerald-800 dark:bg-stone-900 dark:text-emerald-300"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    ถามผู้ช่วย AI เพิ่มเติมเรื่องแปลงนี้
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleCopyReport()}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
                  >
                    {copiedReport ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        คัดลอกรายงานแล้ว
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        คัดลอกรายงาน
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    พิมพ์รายงาน
                  </button>
                </div>

                {/* Ground-Truth Field Feedback */}
                <form
                  onSubmit={handleSaveObservation}
                  className="space-y-2 border-t border-stone-200 pt-3 dark:border-stone-800"
                >
                  <p className="flex items-center gap-1.5 text-xs font-bold text-stone-800 dark:text-stone-200">
                    {latestAnomaly.status === 'verified_issue' ||
                    latestAnomaly.status === 'verified_normal' ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <HelpCircle className="h-4 w-4 text-emerald-700" />
                    )}
                    บันทึกผลเดินตรวจแปลงจริง (ช่วยปรับปรุงความแม่นยำ GeoAI)
                  </p>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {VERDICT_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setVerdict(opt.value)}
                        className={[
                          'min-h-[40px] rounded-xl border px-2.5 text-xs font-semibold text-left transition-colors',
                          verdict === opt.value
                            ? 'border-emerald-700 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-200'
                            : 'border-stone-200 bg-white text-stone-700 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-300',
                        ].join(' ')}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-medium text-stone-600 dark:text-stone-300">
                        หมวดหมู่สิ่งที่พบจริงในแปลง
                      </span>
                      <select
                        value={obsCategory}
                        onChange={(e) => setObsCategory(e.target.value as ObservationCategory)}
                        className="min-h-[40px] w-full rounded-xl border border-stone-300 bg-white px-3 text-xs dark:border-stone-700 dark:bg-stone-950"
                      >
                        {CATEGORY_OPTIONS.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] font-medium text-stone-600 dark:text-stone-300">
                        จุดย่อย/โซนที่เดินตรวจ
                      </span>
                      <input
                        type="text"
                        value={subLocationNote}
                        onChange={(e) => setSubLocationNote(e.target.value)}
                        placeholder="เช่น มุมทิศตะวันออก, แนวร่องน้ำด้านล่าง"
                        className="min-h-[40px] w-full rounded-xl border border-stone-300 bg-white px-3 text-xs dark:border-stone-700 dark:bg-stone-950"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={symptomsInput}
                      onChange={(e) => setSymptomsInput(e.target.value)}
                      placeholder="อาการที่พบจริง (เช่น ใบร่วงมุมทิศเหนือ)"
                      className="min-h-[40px] rounded-xl border border-stone-300 bg-white px-3 text-xs dark:border-stone-700 dark:bg-stone-950"
                    />
                    <input
                      type="text"
                      value={obsNotes}
                      onChange={(e) => setObsNotes(e.target.value)}
                      placeholder="หมายเหตุเพิ่มเติม (ไม่บังคับ)"
                      className="min-h-[40px] rounded-xl border border-stone-300 bg-white px-3 text-xs dark:border-stone-700 dark:bg-stone-950"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 text-[11px] font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-300">
                      <span>{obsPhotoFile ? `แนบรูป: ${obsPhotoFile.name}` : 'แนบภาพถ่ายจุดตรวจ (ไม่บังคับ)'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => setObsPhotoFile(e.target.files?.[0] ?? null)}
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={obsMutation.isPending}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-stone-800 px-4 text-xs font-semibold text-white hover:bg-stone-900 disabled:opacity-60 dark:bg-emerald-700 dark:hover:bg-emerald-800"
                    >
                      {obsMutation.isPending ? 'กำลังบันทึก...' : 'ส่งผลตรวจภาคสนาม'}
                    </button>
                  </div>

                  {obsSavedMsg && (
                    <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      {obsSavedMsg}
                    </p>
                  )}

                  {recentObservations.length > 0 && (
                    <div className="mt-2 space-y-1.5 border-t border-stone-100 pt-2 dark:border-stone-800">
                      <p className="text-[11px] font-semibold text-stone-500">
                        ประวัติผลตรวจภาคสนามของแปลงนี้ล่าสุด:
                      </p>
                      {recentObservations.slice(0, 3).map((obs) => {
                        const reviewMeta =
                          REVIEW_BADGE_META[obs.review_status ?? 'pending_review'] ??
                          REVIEW_BADGE_META.pending_review
                        return (
                          <div
                            key={obs.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-stone-50 px-3 py-2 text-[11px] dark:bg-stone-950"
                          >
                            <div>
                              <span className="font-semibold text-stone-800 dark:text-stone-200">
                                {OBSERVATION_CATEGORY_LABELS[obs.observation_category ?? 'uncertain'] ??
                                  obs.verdict}
                              </span>
                              {obs.sub_location_note && (
                                <span className="text-stone-500"> • จุด: {obs.sub_location_note}</span>
                              )}
                              {obs.observed_symptoms && (
                                <p className="text-stone-500">{obs.observed_symptoms}</p>
                              )}
                            </div>
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${reviewMeta.cls}`}>
                              {reviewMeta.label}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </form>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
