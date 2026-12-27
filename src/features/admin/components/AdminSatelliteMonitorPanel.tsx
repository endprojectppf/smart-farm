import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Layers,
  RefreshCw,
  Satellite,
  Sparkles,
} from 'lucide-react'
import { mapAdminError } from '../api'
import { useAdminSatelliteOverviewQuery } from '../hooks/useAdmin'

// แผงติดตามระบบดาวเทียม (Sentinel-2) และ GeoAI จริงสำหรับ Admin Workspace
export function AdminSatelliteMonitorPanel() {
  const { data, isLoading, isError, error, refetch, isFetching } = useAdminSatelliteOverviewQuery()

  const errMsg = error instanceof Error ? error.message.toLowerCase() : ''
  const isMissing009 =
    errMsg.includes('get_admin_satellite_overview') || errMsg.includes('satellite_scenes')

  const totalFeedback = (data?.observations_confirmed ?? 0) + (data?.observations_false_alarm ?? 0)
  const precisionPct =
    totalFeedback > 0
      ? Math.round(((data?.observations_confirmed ?? 0) / totalFeedback) * 100)
      : null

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
                <span>GeoAI Alerts & แม่นยำ</span>
                <Sparkles className="h-4 w-4 text-amber-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-stone-900 dark:text-stone-100">
                {data.open_alerts.toLocaleString()} แจ้งเตือน
              </p>
              <p className="mt-1 text-[11px] text-stone-500">
                {precisionPct != null
                  ? `ยืนยันตรงจริง ${precisionPct}% (${data.observations_confirmed}/${totalFeedback})`
                  : 'รอผลยืนยันภาคสนาม'}
              </p>
            </div>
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
                        <td className="py-2 pr-3 font-mono font-semibold text-stone-900 dark:text-stone-100">
                          {job.job_type}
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
                            {job.source_mode}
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
                            {job.status}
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
