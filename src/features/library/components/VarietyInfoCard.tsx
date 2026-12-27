import { Calendar, Clock, Droplets, Ruler, Sparkles, Sun, TrendingUp, Trees } from 'lucide-react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { VarietyWithDetails } from '../types'

interface VarietyInfoCardProps {
  variety: VarietyWithDetails
}

// แสดงรายละเอียดวิธีปลูก น้ำ แสง ปุ๋ย ระยะการเติบโต และกราฟเติบโต Recharts ของสายพันธุ์
export function VarietyInfoCard({ variety }: VarietyInfoCardProps) {
  const rows = [
    { icon: Ruler, label: 'ระยะปลูก', value: variety.spacing_m },
    {
      icon: Trees,
      label: 'จำนวนต้นต่อไร่',
      value: variety.trees_per_rai ? `${variety.trees_per_rai.toLocaleString()} ต้น/ไร่` : null,
    },
    { icon: Sun, label: 'แสงแดด', value: variety.sunlight },
    { icon: Droplets, label: 'การรดน้ำ', value: variety.water_note },
    { icon: Sparkles, label: 'การใส่ปุ๋ย', value: variety.fertilizer_note },
    {
      icon: Calendar,
      label: 'เริ่มเก็บเกี่ยว',
      value: variety.harvest_start_year ? `ประมาณปีที่ ${variety.harvest_start_year}` : null,
    },
  ].filter((item) => Boolean(item.value))

  const chartData = variety.growth_metrics.map((m) => ({
    age: `ปี ${m.age_year}`,
    heightM: m.height_cm != null ? Math.round((Number(m.height_cm) / 100) * 10) / 10 : null,
    canopyM: m.canopy_cm != null ? Math.round((Number(m.canopy_cm) / 100) * 10) / 10 : null,
    yieldKg: m.yield_kg_per_tree != null ? Number(m.yield_kg_per_tree) : null,
  }))

  return (
    <div className="space-y-4 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
          พันธุ์: {variety.name}
        </h3>
        {!variety.verified && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            <Clock className="h-3 w-3" />
            รอแอดมินตรวจ
          </span>
        )}
      </div>

      {variety.description && (
        <p className="text-sm text-stone-600 dark:text-stone-400">{variety.description}</p>
      )}

      <div className="grid grid-cols-1 gap-3">
        {rows.map(({ icon: Icon, label, value }) => (
          <div
            key={label}
            className="flex items-start gap-3 rounded-2xl bg-stone-50 p-3 dark:bg-stone-950"
          >
            <Icon className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <div className="min-w-0">
              <p className="text-xs font-medium text-stone-500 dark:text-stone-400">{label}</p>
              <p className="text-sm font-medium text-stone-900 dark:text-stone-100">{value}</p>
            </div>
          </div>
        ))}
      </div>

      {variety.growth_stages.length > 0 && (
        <div className="space-y-2 pt-1">
          <h4 className="text-sm font-bold text-stone-800 dark:text-stone-200">
            ระยะการเติบโต & เกณฑ์ดาวเทียม ({variety.growth_stages.length} ระยะ)
          </h4>
          <div className="space-y-2">
            {variety.growth_stages.map((stage) => (
              <div
                key={stage.id}
                className="rounded-2xl border border-stone-200 p-3 text-sm dark:border-stone-800"
              >
                <p className="font-semibold text-stone-900 dark:text-stone-100">
                  {stage.stage_order}. {stage.stage_name}
                  {stage.age_from_month != null && stage.age_to_month != null && (
                    <span className="ml-1.5 text-xs font-normal text-stone-500 dark:text-stone-400">
                      ({stage.age_from_month}–{stage.age_to_month} เดือน)
                    </span>
                  )}
                </p>
                {stage.note && (
                  <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                    {stage.note}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* กราฟ Recharts แสดงพัฒนาการความสูง/ทรงพุ่ม/ผลผลิตตามอายุจากตาราง growth_metrics */}
      {chartData.length > 0 && (
        <div className="space-y-2 pt-1">
          <h4 className="flex items-center gap-1.5 text-sm font-bold text-stone-800 dark:text-stone-200">
            <TrendingUp className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            พัฒนาการความสูง ทรงพุ่ม และผลผลิตตามอายุ
          </h4>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            ความสูง & ทรงพุ่ม (เมตร) และผลผลิตเฉลี่ย (กก./ต้น/ปี)
          </p>
          <div className="h-56 w-full rounded-2xl border border-stone-200 bg-stone-50/70 p-2 dark:border-stone-800 dark:bg-stone-950">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="age" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="heightM"
                  name="ความสูง (ม.)"
                  stroke="#047857"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="canopyM"
                  name="กว้างทรงพุ่ม (ม.)"
                  stroke="#0284c7"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="yieldKg"
                  name="ผลผลิต (กก./ต้น)"
                  stroke="#d97706"
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  )
}
