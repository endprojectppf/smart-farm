import { Activity, AlertCircle, CheckCircle2, Clock, Database, RefreshCw, ShieldCheck } from 'lucide-react'
import { isSupabaseConfigured } from '../../../lib/supabase'
import { mapAdminError } from '../api'
import { useAdminHealthQuery } from '../hooks/useAdmin'

// แผงตรวจสอบสุขภาพระบบ, สถานะ PostGIS และสถิติ Edge Functions (24 ชั่วโมงล่าสุด)
export function AdminHealthPanel() {
  const { data, isLoading, isError, error, refetch, isFetching } = useAdminHealthQuery()

  const errMsg = error instanceof Error ? error.message.toLowerCase() : ''
  const isMissing007 =
    errMsg.includes('get_admin_system_health') || errMsg.includes('ai_request_logs')

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <div>
          <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
            สุขภาพระบบและความพร้อมโครงสร้างพื้นฐาน
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            ตรวจสอบสถานะ Supabase, PostGIS, คิวงานอนุมัติ และประสิทธิภาพ Edge Functions (ไม่มีการแสดง Key/Secret)
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-60 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-200"
        >
          <RefreshCw className={['h-3.5 w-3.5', isFetching ? 'animate-spin' : ''].join(' ')} />
          ตรวจสอบใหม่
        </button>
      </div>

      {isLoading && <div className="h-32 animate-pulse rounded-3xl bg-stone-200 dark:bg-stone-800" />}

      {!isLoading && isError && (
        <div className="rounded-3xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-bold">
                {isMissing007
                  ? 'ยังไม่ได้รันไฟล์ 007_phase1_security_telemetry.sql ใน Supabase'
                  : mapAdminError(error)}
              </p>
              {isMissing007 && (
                <p className="mt-1 text-xs">
                  หลังจากรัน SQL 007 แล้ว ระบบจะตรวจสอบสถานะ PostGIS และสถิติ Edge Functions แบบเรียลไทม์ได้ทันที
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {!isLoading && !isError && data && (
        <>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-center justify-between text-xs text-stone-500">
                <span>การเชื่อมต่อ Supabase</span>
                <Database className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              </div>
              <p className="mt-2 flex items-center gap-1.5 text-sm font-bold text-stone-900 dark:text-stone-100">
                <CheckCircle2
                  className={[
                    'h-4 w-4',
                    isSupabaseConfigured ? 'text-emerald-600' : 'text-amber-500',
                  ].join(' ')}
                />
                {isSupabaseConfigured ? 'เชื่อมต่อ Production แล้ว' : 'โหมดสาธิต (.env ยังไม่ตั้ง)'}
              </p>
            </div>

            <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-center justify-between text-xs text-stone-500">
                <span>ส่วนขยาย PostGIS</span>
                <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              </div>
              <p className="mt-2 text-sm font-bold text-stone-900 dark:text-stone-100">
                {data.has_postgis ? 'เปิดใช้งานแล้ว' : 'ยังไม่เปิด (ตรวจสอบ 008_phase2_gis_postgis.sql)'}
              </p>
            </div>

            <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-center justify-between text-xs text-stone-500">
                <span>คิวรออนุมัติ</span>
                <Clock className="h-4 w-4 text-amber-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-stone-900 dark:text-stone-100">
                {data.pending_approvals.toLocaleString()} รายการ
              </p>
            </div>

            <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-center justify-between text-xs text-stone-500">
                <span>เรียก AI (24 ชม.)</span>
                <Activity className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-stone-900 dark:text-stone-100">
                {data.ai_24h.total.toLocaleString()} ครั้ง
              </p>
              <p className="mt-1 text-[11px] text-stone-500">
                Error: {data.ai_24h.errors} • Rate limit: {data.ai_24h.rate_limited} • เฉลี่ย{' '}
                {data.ai_24h.avg_latency_ms} ms
              </p>
            </div>
          </div>

          <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
            <h3 className="mb-3 text-sm font-bold text-stone-900 dark:text-stone-100">
              รายละเอียด Edge Functions ใน 24 ชั่วโมงล่าสุด
            </h3>
            {data.ai_24h.by_function.length === 0 ? (
              <p className="rounded-2xl bg-stone-50 p-4 text-center text-xs text-stone-500 dark:bg-stone-950">
                ยังไม่มีประวัติการเรียก Edge Functions ในช่วง 24 ชั่วโมงที่ผ่านมา
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-stone-200 text-stone-500 dark:border-stone-800">
                      <th className="py-2 pr-4 font-semibold">Function</th>
                      <th className="py-2 pr-4 font-semibold">ทั้งหมด</th>
                      <th className="py-2 pr-4 font-semibold">ล้มเหลว</th>
                      <th className="py-2 pr-4 font-semibold">ติด Rate Limit</th>
                      <th className="py-2 font-semibold">Latency เฉลี่ย</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.ai_24h.by_function.map((fn) => (
                      <tr key={fn.function_name} className="border-b border-stone-100 dark:border-stone-800/60">
                        <td className="py-2.5 pr-4 font-mono font-semibold text-stone-900 dark:text-stone-100">
                          {fn.function_name}
                        </td>
                        <td className="py-2.5 pr-4">{fn.total.toLocaleString()}</td>
                        <td className="py-2.5 pr-4 text-red-600 dark:text-red-400">
                          {fn.errors.toLocaleString()}
                        </td>
                        <td className="py-2.5 pr-4 text-amber-600 dark:text-amber-400">
                          {fn.rate_limited.toLocaleString()}
                        </td>
                        <td className="py-2.5">{fn.avg_latency_ms.toLocaleString()} ms</td>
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
