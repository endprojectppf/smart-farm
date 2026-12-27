import { Clock, Layers, Satellite, Sparkles } from 'lucide-react'

const PIPELINE_ROADMAP = [
  {
    phase: 'Phase 2',
    title: 'GIS Foundation & PostGIS Plot Boundaries',
    detail: 'เปิดส่วนขยาย PostGIS, สร้างตาราง farm_plots (Polygon GeoJSON + GIST Index + คำนวณพื้นที่ไร่อัตโนมัติ) และแผนที่ Leaflet',
    icon: Layers,
    status: 'ลำดับถัดไป',
  },
  {
    phase: 'Phase 3–4',
    title: 'Sentinel-2 Satellite Pipeline (CDSE) & NDVI/NDMI',
    detail: 'เชื่อม Copernicus CDSE Statistical/Process API พร้อมตัดเมฆด้วย SCL, แคชค่าดัชนีพืชและกราฟ Time-series รายแปลง',
    icon: Satellite,
    status: 'วางโครงสร้างแล้ว',
  },
  {
    phase: 'Phase 5',
    title: 'GeoAI Statistical Anomaly Engine & Farmer Verification',
    detail: 'คำนวณค่าผิดปกติ (Z-score, Delta เทียบฤดูผลัดใบยางพาราภาคใต้) และให้ Gemini อธิบายคำแนะนำเชิงพื้นที่จากตัวเลขจริง',
    icon: Sparkles,
    status: 'รอข้อมูลจาก Phase 3–4',
  },
] as const

// แผงติดตามระบบดาวเทียมและ GeoAI (แสดงสถานะจริงตามแผนเฟส 2–5 โดยไม่มีข้อมูลจำลอง)
export function AdminSatelliteMonitorPanel() {
  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            <Satellite className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
              คิวงานดาวเทียม (Sentinel-2) & GeoAI Monitor
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
              ขณะนี้อยู่ใน <strong className="text-emerald-700 dark:text-emerald-400">Phase 1</strong>{' '}
              (แยก Admin Workspace, ปิดช่องโหว่ความปลอดภัย และเตรียมระบบ Telemetry) ยังไม่ได้สร้างตารางคิวงานดาวเทียมและ GeoAI ในฐานข้อมูล จึงยังไม่แสดงตัวเลขหรือภาพดาวเทียมจำลอง
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        {PIPELINE_ROADMAP.map(({ phase, title, detail, icon: Icon, status }) => (
          <div
            key={phase}
            className="flex flex-col justify-between rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  {phase}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-500 dark:text-stone-400">
                  <Clock className="h-3.5 w-3.5" />
                  {status}
                </span>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <Icon className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">{title}</h3>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                {detail}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
