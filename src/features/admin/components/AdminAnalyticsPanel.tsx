import { Activity, AlertCircle, Database, RefreshCw, ShieldAlert, Sprout, Users } from 'lucide-react'
import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { isSupabaseConfigured } from '../../../lib/supabase'
import { mapAdminError } from '../api'
import { useAdminAnalyticsQuery } from '../hooks/useAdmin'

const FEATURE_LABELS: Record<string, string> = {
  home: 'หน้าแรก / ภาพรวม',
  garden: 'แปลงเกษตร / GIS',
  satellite: 'ดาวเทียม Sentinel-2',
  geoai: 'วิเคราะห์ GeoAI',
  library: 'คลังความรู้พืช',
  chat: 'ผู้ช่วย AI',
  weather: 'พยากรณ์อากาศ',
  calculator: 'เครื่องคำนวณ',
  ledger: 'บัญชีครัวเรือน',
  planner: 'วางแผนทำไร่',
  settings: 'ตั้งค่า',
  admin: 'Admin Workspace',
  auth: 'เข้าสู่ระบบ / โปรไฟล์',
  docs: 'เอกสารระบบ',
  plantdoctor: 'หมอพืช (รุ่นเดิม)',
}

// แผงสถิติการใช้งานจริงสำหรับ Admin (รวมยอดแบบไม่เปิดเผยข้อมูลส่วนบุคคล PII)
export function AdminAnalyticsPanel() {
  const [days, setDays] = useState(14)
  const { data, isLoading, isError, error, refetch, isFetching } = useAdminAnalyticsQuery(days)

  const errMsg = error instanceof Error ? error.message.toLowerCase() : ''
  const isMissing007 =
    errMsg.includes('get_admin_analytics_summary') || errMsg.includes('telemetry_events')

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <div>
          <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
            วิเคราะห์การใช้งานระบบจริง (Real Telemetry)
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            นับจากเหตุการณ์จริงแบบแยก Session เพื่อไม่นับการรีเฟรชซ้ำ และไม่เปิดเผยอีเมลหรือพิกัดส่วนตัว
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-stone-200 bg-stone-50 p-0.5 dark:border-stone-800 dark:bg-stone-950">
            {[7, 14, 30].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={[
                  'min-h-9 rounded-lg px-3 text-xs font-semibold',
                  days === d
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
            onClick={() => void refetch()}
            disabled={isFetching}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-60 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-200"
          >
            <RefreshCw className={['h-3.5 w-3.5', isFetching ? 'animate-spin' : ''].join(' ')} />
            รีเฟรช
          </button>
        </div>
      </div>

      {!isSupabaseConfigured && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          กำลังทำงานในโหมดสาธิต (ไม่ได้เชื่อม Supabase) — ตัวเลขสถิติจะเป็น 0 จนกว่าจะเชื่อมต่อฐานข้อมูลจริง
        </div>
      )}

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
            <div className="space-y-1">
              <p className="font-bold">
                {isMissing007
                  ? 'ยังไม่ได้อัปเดตฐานข้อมูล Phase 1 (007_phase1_security_telemetry.sql)'
                  : mapAdminError(error)}
              </p>
              {isMissing007 && (
                <p className="text-xs">
                  กรุณารันไฟล์ <code>supabase/migrations/007_phase1_security_telemetry.sql</code>{' '}
                  ใน Supabase SQL Editor เพื่อเปิดใช้งานตาราง telemetry และ RPC สถิติ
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
              <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                <span>ผู้ใช้งานวันนี้ (DAU)</span>
                <Users className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-stone-900 dark:text-stone-100">
                {data.dau.toLocaleString()}
              </p>
              <p className="mt-1 text-[11px] text-stone-500">
                7 วัน: {data.wau.toLocaleString()} • 30 วัน: {data.mau.toLocaleString()}
              </p>
            </div>

            <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                <span>สมาชิกทั้งหมด</span>
                <Database className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-stone-900 dark:text-stone-100">
                {data.registered_users.toLocaleString()}
              </p>
              <p className="mt-1 text-[11px] text-stone-500">บัญชีในระบบ Supabase</p>
            </div>

            <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                <span>แปลงเกษตรที่บันทึก</span>
                <Sprout className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-stone-900 dark:text-stone-100">
                {data.total_gardens.toLocaleString()}
              </p>
              <p className="mt-1 text-[11px] text-stone-500">
                พื้นที่รวม {Number(data.total_area_rai || 0).toLocaleString()} ไร่
              </p>
            </div>

            <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                <span>เหตุการณ์ ({data.window_days} วัน)</span>
                <Activity className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-stone-900 dark:text-stone-100">
                {data.events_period.toLocaleString()}
              </p>
              <p className="mt-1 text-[11px] text-stone-500">
                ข้อผิดพลาดที่บันทึก: {data.error_events_period.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* กราฟแนวโน้มรายวัน */}
            <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm lg:col-span-2 dark:border-stone-800 dark:bg-stone-900">
              <h3 className="mb-3 text-sm font-bold text-stone-900 dark:text-stone-100">
                กิจกรรมรายวัน ({data.window_days} วันล่าสุด)
              </h3>
              {data.events_period === 0 ? (
                <div className="flex h-56 items-center justify-center rounded-2xl bg-stone-50 text-center text-xs text-stone-500 dark:bg-stone-950">
                  ยังไม่มีข้อมูลเหตุการณ์ในช่วงเวลานี้ (ระบบจะเริ่มบันทึกเมื่อมีผู้ใช้เข้าใช้งาน)
                </div>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.daily_series}>
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(v) => String(v).slice(5)} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="active_sessions" name="Session ที่ใช้งาน" fill="#047857" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="total_events" name="เหตุการณ์ทั้งหมด" fill="#10b981" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* ตารางแยกตามโมดูล */}
            <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
              <h3 className="mb-3 text-sm font-bold text-stone-900 dark:text-stone-100">
                ความนิยมแยกตามฟีเจอร์
              </h3>
              {data.feature_breakdown.length === 0 ? (
                <p className="rounded-2xl bg-stone-50 p-4 text-center text-xs text-stone-500 dark:bg-stone-950">
                  ยังไม่มีเหตุการณ์แยกตามฟีเจอร์
                </p>
              ) : (
                <div className="space-y-2">
                  {data.feature_breakdown.map((row) => (
                    <div
                      key={row.feature}
                      className="flex items-center justify-between rounded-2xl bg-stone-50 px-3 py-2 text-xs dark:bg-stone-950"
                    >
                      <span className="font-medium text-stone-800 dark:text-stone-200">
                        {FEATURE_LABELS[row.feature] ?? row.feature}
                      </span>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        {row.total_events.toLocaleString()} ครั้ง ({row.unique_sessions} session)
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-2xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-xs text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-400">
            <ShieldAlert className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <span>
              นโยบายความเป็นส่วนตัว: ฟังก์ชัน RPC ฝั่งฐานข้อมูลคัดกรองข้อมูลส่วนบุคคล (PII) ออกทั้งหมดก่อนส่งมาแสดงผลบนหน้า Admin
            </span>
          </div>
        </>
      )}
    </div>
  )
}
