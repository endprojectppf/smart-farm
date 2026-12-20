import { Calendar, Clock, Droplets, Ruler, Sparkles, Sun, Trees } from 'lucide-react'
import type { VarietyWithDetails } from '../types'

interface VarietyInfoCardProps {
  variety: VarietyWithDetails
}

// แสดงรายละเอียดวิธีปลูก น้ำ แสง ปุ๋ย และระยะการเติบโตของสายพันธุ์ที่เลือก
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
            ระยะการเติบโต ({variety.growth_stages.length} ระยะ)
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
                  <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">{stage.note}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
