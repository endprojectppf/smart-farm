import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Layers,
  RefreshCw,
  Satellite,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { OBSERVATION_CATEGORY_LABELS } from '../../../lib/geoai'
import { mapAdminError } from '../api'
import {
  useAdminSatelliteOverviewQuery,
  useReviewFieldObservationMutation,
} from '../hooks/useAdmin'

const REVIEW_STATUS_LABELS: Record<string, string> = {
  pending_review: 'รอตรวจคุณภาพ',
  validated_ground_truth: 'ยืนยัน Ground Truth',
  rejected_noisy: 'ไม่ผ่านเกณฑ์',
}

const JOB_TYPE_LABELS: Record<string, string> = {
  satellite_sync: 'ซิงค์ดาวเทียม',
  geoai_analyze: 'วิเคราะห์ GeoAI',
}

const JOB_STATUS_LABELS: Record<string, string> = {
  pending: 'รอดำเนินการ',
  processing: 'กำลังประมวลผล',
  completed: 'สำเร็จ',
  failed: 'ล้มเหลว',
}

// แผงติดตามระบบดาวเทียม (Sentinel-2) & GeoAI สำหรับ Admin (แยก Platform Analytics ออกจาก GeoAI Quality)
export function AdminSatelliteMonitorPanel() {
  const { data, isLoading, isError, error, refetch, isFetching } = useAdminSatelliteOverviewQuery()
  const reviewMutation = useReviewFieldObservationMutation()
  const [reviewError, setReviewError] = useState<string | null>(null)

  const errMsg = error instanceof Error ? error.message.toLowerCase() : ''
  const isMissing009 =
    errMsg.includes('get_admin_satellite_overview') || errMsg.includes('satellite_scenes')

  const totalFeedback = (data?.observations_confirmed ?? 0) + (data?.observations_false_alarm ?? 0)
  const precisionPct =
    totalFeedback > 0
      ? Math.round(((data?.observations_confirmed ?? 0) / totalFeedback) * 100)
      : null
  const sufficientPct =
    data?.total_scenes_30d && data.total_scenes_30d > 0
      ? Math.round(((data.sufficient_scenes_30d ?? 0) / data.total_scenes_30d) * 100)
      : null

  const handleReviewObs = async (
    obsId: string,
    reviewStatus: 'validated_ground_truth' | 'rejected_noisy',
  ) => {
    setReviewError(null)
    try {
      await reviewMutation.mutateAsync({ obsId, reviewStatus })
    } catch (err) {
      setReviewError(mapAdminError(err))
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <div className="flex items-start gap-2.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            <Satellite className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
              ติดตามงานดาวเทียม (Sentinel-2) & GeoAI
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              แยกนับภาพจาก CDSE จริงกับข้อมูลสาธิต, อัตราสำเร็จของงานวิเคราะห์ และผลยืนยันภาคสนามจากเกษตรกร
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-60 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-200"
        >
          <RefreshCw className={['h-3.5 w-3.5', isFetching ? 'animate-spin' : ''].join(' ')} />
          รีเฟรช
        </button>
      </div>

      {isLoading && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-3xl bg-stone-200 dark:bg-stone-800" />
          ))}
        </div>
      )}

      {!isLoading && isError && (
        <div className="rounded-3xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-bold">
                {isMissing009
                  ? 'ยังไม่ได้รันไฟล์ 009_phase3_4_5_satellite_geoai.sql ใน Supabase'
                  : mapAdminError(error)}
              </p>
              {isMissing009 && (
                <p className="mt-1 text-xs">
                  กรุณารัน <code>supabase/migrations/009_phase3_4_5_satellite_geoai.sql</code>{' '}
                  และ Deploy Edge Functions <code>satellite-sync</code>, <code>geoai-analyze</code> เพื่อติดตามงานจริง
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {!isLoading && !isError && data && (
        <>
          {/* ส่วนที่ 1: Platform Analytics (โครงสร้างพื้นฐาน/API/ความพร้อมข้อมูล) */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold tracking-wide text-stone-500 uppercase dark:text-stone-400">
              1. สถิติการทำงานของระบบ (Platform Analytics)
            </h3>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
                <div className="flex items-center justify-between text-xs text-stone-500">
                  <span>แปลง GIS (มี Polygon)</span>
                  <Layers className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                </div>
                <p className="mt-2 text-2xl font-bold text-stone-900 dark:text-stone-100">
                  {data.polygon_plots} / {data.total_plots}
                </p>
                <p className="mt-1 text-[11px] text-stone-500">แปลงที่พร้อมคำนวณพื้นที่จากขอบเขต</p>
              </div>

              <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
                <div className="flex items-center justify-between text-xs text-stone-500">
                  <span>ภาพดาวเทียมที่แคช</span>
                  <Satellite className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                </div>
                <p className="mt-2 text-2xl font-bold text-stone-900 dark:text-stone-100">
                  {data.scenes_real.toLocaleString()} <span className="text-xs font-normal">CDSE</span>
                </p>
                <p className="mt-1 text-[11px] text-stone-500">
                  โหมดสาธิต (Demo): {data.scenes_demo.toLocaleString()} ฉาก
                </p>
              </div>

              <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
                <div className="flex items-center justify-between text-xs text-stone-500">
                  <span>งานวิเคราะห์ 30 วัน</span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                </div>
                <p className="mt-2 text-2xl font-bold text-stone-900 dark:text-stone-100">
                  {data.jobs_completed_30d.toLocaleString()} สำเร็จ
                </p>
                <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">
                  ล้มเหลว: {data.jobs_failed_30d.toLocaleString()} งาน
                </p>
              </div>

              <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
                <div className="flex items-center justify-between text-xs text-stone-500">
                  <span>ภาพปลอดเมฆใช้ได้ (30 วัน)</span>
                  <Sparkles className="h-4 w-4 text-sky-600" />
                </div>
                <p className="mt-2 text-2xl font-bold text-stone-900 dark:text-stone-100">
                  {sufficientPct != null ? `${sufficientPct}%` : '-'}
                </p>
                <p className="mt-1 text-[11px] text-stone-500">
                  ผ่านเกณฑ์ ≥40%: {data.sufficient_scenes_30d ?? 0}/{data.total_scenes_30d ?? 0} ฉาก
                </p>
              </div>
            </div>
          </div>

          {/* ส่วนที่ 2: GeoAI Quality Analytics (คัดกรองเฉพาะ Ground Truth ที่ตรวจแล้ว) */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold tracking-wide text-stone-500 uppercase dark:text-stone-400">
              2. คุณภาพการตรวจจับ GeoAI & Ground-Truth QC (ไม่รวมรายการรอตรวจเข้า Precision)
            </h3>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
                <span className="text-xs text-stone-500">แจ้งเตือนรอดำเนินการ</span>
                <p className="mt-2 text-2xl font-bold text-amber-700 dark:text-amber-400">
                  {data.open_alerts.toLocaleString()}
                </p>
                <p className="mt-1 text-[11px] text-stone-500">
                  ทั้งหมดใน 30 วัน: {data.anomalies_30d ?? 0} ครั้ง
                </p>
              </div>

              <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
                <span className="text-xs text-stone-500">Precision (Ground Truth)</span>
                <p className="mt-2 text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                  {precisionPct != null ? `${precisionPct}%` : '-'}
                </p>
                <p className="mt-1 text-[11px] text-stone-500">
                  ตรงจริง {data.observations_confirmed} • ปกติ/ฤดูกาล {data.observations_false_alarm}
                </p>
              </div>

              <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
                <span className="text-xs text-stone-500">รอแอดมินตรวจคุณภาพ</span>
                <p className="mt-2 text-2xl font-bold text-stone-900 dark:text-stone-100">
                  {(data.observations_pending_review ?? 0).toLocaleString()}
                </p>
                <p className="mt-1 text-[11px] text-stone-500">
                  รอคัดกรองก่อนนับเป็น Ground Truth
                </p>
              </div>

              <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
                <span className="text-xs text-stone-500">Ground Truth ที่ผ่าน/คัดออก</span>
                <p className="mt-2 text-2xl font-bold text-stone-900 dark:text-stone-100">
                  {data.observations_validated_total ?? totalFeedback} /{' '}
                  {data.observations_rejected_noisy ?? 0}
                </p>
                <p className="mt-1 text-[11px] text-stone-500">ผ่านการตรวจ / ตัดออกเพราะไม่ชัด</p>
              </div>
            </div>
          </div>

          {/* คิวตรวจสอบผลภาคสนาม (Ground-Truth Review) */}
          <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                  คิวตรวจสอบคุณภาพผลภาคสนาม (Ground-Truth Review)
                </h3>
              </div>
              {reviewError && <span className="text-xs text-red-600">{reviewError}</span>}
            </div>

            {!data.recent_observations || data.recent_observations.length === 0 ? (
              <p className="rounded-2xl bg-stone-50 p-4 text-center text-xs text-stone-500 dark:bg-stone-950">
                ยังไม่มีผลยืนยันภาคสนามจากผู้ใช้ (หรือยังไม่ได้รันไฟล์ 012_technical_review_geoai_quality.sql)
              </p>
            ) : (
              <div className="space-y-2">
                {data.recent_observations.map((obs) => (
                  <div
                    key={obs.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-100 bg-stone-50 p-3 text-xs dark:border-stone-800 dark:bg-stone-950"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-stone-900 dark:text-stone-100">
                          {obs.plot_name}
                        </span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-stone-600 dark:bg-stone-900 dark:text-stone-300">
                          {OBSERVATION_CATEGORY_LABELS[obs.observation_category ?? 'uncertain'] ??
                            obs.verdict}
                        </span>
                        <span
                          className={[
                            'rounded-full px-2 py-0.5 text-[10px] font-bold',
                            obs.review_status === 'validated_ground_truth'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              : obs.review_status === 'rejected_noisy'
                                ? 'bg-stone-200 text-stone-700 dark:bg-stone-800 dark:text-stone-300'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
                          ].join(' ')}
                        >
                          {REVIEW_STATUS_LABELS[obs.review_status ?? 'pending_review'] ??
                            obs.review_status ??
                            'รอตรวจคุณภาพ'}
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-600 dark:text-stone-300">
                        อาการ: {obs.observed_symptoms || '-'}
                        {obs.sub_location_note ? ` • จุด: ${obs.sub_location_note}` : ''}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        disabled={
                          reviewMutation.isPending || obs.review_status === 'validated_ground_truth'
                        }
                        onClick={() => void handleReviewObs(obs.id, 'validated_ground_truth')}
                        className="inline-flex min-h-8 items-center gap-1 rounded-xl bg-emerald-700 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        ผ่าน (Ground Truth)
                      </button>
                      <button
                        type="button"
                        disabled={reviewMutation.isPending || obs.review_status === 'rejected_noisy'}
                        onClick={() => void handleReviewObs(obs.id, 'rejected_noisy')}
                        className="inline-flex min-h-8 items-center gap-1 rounded-xl border border-stone-300 bg-white px-2.5 text-[11px] font-semibold text-stone-700 hover:bg-stone-100 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300"
                      >
                        <X className="h-3.5 w-3.5" />
                        คัดออก
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
            <h3 className="mb-3 text-sm font-bold text-stone-900 dark:text-stone-100">
              ประวัติงานประมวลผลล่าสุด (ไม่แสดงข้อมูลส่วนบุคคล)
            </h3>
            {data.recent_jobs.length === 0 ? (
              <p className="rounded-2xl bg-stone-50 p-4 text-center text-xs text-stone-500 dark:bg-stone-950">
                ยังไม่มีประวัติงานซิงค์ดาวเทียมหรือวิเคราะห์ GeoAI
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-stone-200 text-stone-500 dark:border-stone-800">
                      <th className="py-2 pr-3 font-semibold">ประเภทงาน</th>
                      <th className="py-2 pr-3 font-semibold">แหล่งข้อมูล</th>
                      <th className="py-2 pr-3 font-semibold">สถานะ</th>
                      <th className="py-2 pr-3 font-semibold">เวลาเริ่ม</th>
                      <th className="py-2 font-semibold">หมายเหตุ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recent_jobs.map((job) => (
                      <tr key={job.id} className="border-b border-stone-100 dark:border-stone-800/60">
                        <td className="py-2 pr-3 font-semibold text-stone-900 dark:text-stone-100">
                          {JOB_TYPE_LABELS[job.job_type] ?? job.job_type}
                        </td>
                        <td className="py-2 pr-3">
                          <span
                            className={[
                              'rounded-full px-2 py-0.5 text-[10px] font-bold',
                              job.source_mode === 'cdse'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
                            ].join(' ')}
                          >
                            {job.source_mode === 'cdse' ? 'Sentinel-2 (CDSE)' : 'สาธิต (Demo)'}
                          </span>
                        </td>
                        <td className="py-2 pr-3">
                          <span
                            className={[
                              'inline-flex items-center gap-1 font-semibold',
                              job.status === 'completed'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : job.status === 'failed'
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-amber-600',
                            ].join(' ')}
                          >
                            {job.status === 'failed' && <AlertTriangle className="h-3.5 w-3.5" />}
                            {JOB_STATUS_LABELS[job.status] ?? job.status}
                          </span>
                        </td>
                        <td className="py-2 pr-3 text-stone-500">
                          {new Date(job.created_at).toLocaleString('th-TH', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="py-2 text-stone-500">{job.error_message || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
