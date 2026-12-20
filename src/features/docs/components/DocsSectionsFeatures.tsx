import { BookOpenCheck, Calculator, Database, Image as ImageIcon, Shield } from 'lucide-react'
import { useState } from 'react'
import { FEATURES_CATALOG } from '../data/featuresCatalogData'

interface Props {
  searchQuery: string
  onZoomImage: (src: string, title: string, sourceHref?: string) => void
}

export function FeaturesCatalogSection({ searchQuery, onZoomImage }: Props) {
  const [selectedId, setSelectedId] = useState<string>('all')
  const q = searchQuery.trim().toLowerCase()

  const filtered = FEATURES_CATALOG.filter((f) => {
    if (selectedId !== 'all' && f.id !== selectedId && !q) return false
    if (!q) return true
    const blob = [
      f.name,
      f.paths,
      f.access,
      f.purpose,
      f.dataRead,
      f.dataWrite,
      ...f.businessRulesAndFormulas,
      ...f.sourceFiles,
    ]
      .join(' ')
      .toLowerCase()
    return blob.includes(q)
  })

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <h3 className="flex items-center gap-2 text-base font-bold text-stone-900 dark:text-stone-100">
          <BookOpenCheck className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
          บทที่ 5: รายละเอียดสเปกฟีเจอร์ครบทั้ง 14 หน้าจอ (Feature Specifications)
        </h3>
        <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
          อธิบายครบ 12 หัวข้อต่อฟีเจอร์: เส้นทาง, สิทธิ์, องค์ประกอบหน้าจอ, ขั้นตอนใช้งาน, สูตรคำนวณจริง, ตาราง DB, สถานะพิเศษ, Responsive, ข้อจำกัด และซอร์สไฟล์
        </p>

        {!q && (
          <div className="mt-3 flex flex-wrap gap-1.5 print:hidden">
            <button
              type="button"
              onClick={() => setSelectedId('all')}
              className={[
                'min-h-[36px] rounded-xl px-3 text-xs font-semibold',
                selectedId === 'all'
                  ? 'bg-emerald-700 text-white'
                  : 'border border-stone-200 bg-stone-50 text-stone-700 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-300',
              ].join(' ')}
            >
              แสดงทั้งหมด (14)
            </button>
            {FEATURES_CATALOG.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setSelectedId(f.id)}
                className={[
                  'min-h-[36px] rounded-xl px-2.5 text-xs font-medium',
                  selectedId === f.id
                    ? 'bg-emerald-700 text-white'
                    : 'border border-stone-200 bg-white text-stone-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300',
                ].join(' ')}
              >
                {f.name.split('(')[0].trim()}
              </button>
            ))}
          </div>
        )}
      </div>

      {filtered.length === 0 && (
        <div className="rounded-3xl border border-stone-200 bg-white p-6 text-center text-xs text-stone-500 dark:border-stone-800 dark:bg-stone-900">
          ไม่พบฟีเจอร์ที่ตรงกับคำค้นหา "{searchQuery}"
        </div>
      )}

      {filtered.map((f) => (
        <article
          key={f.id}
          className="min-w-0 break-inside-avoid space-y-3 overflow-hidden rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900"
        >
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-stone-100 pb-3 dark:border-stone-800">
            <div>
              <h4 className="text-sm font-bold text-emerald-900 dark:text-emerald-300">{f.name}</h4>
              <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-400">
                <strong>Path:</strong> <code className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">{f.paths}</code>
              </p>
              <p className="mt-0.5 flex items-center gap-1 text-xs text-stone-600 dark:text-stone-300">
                <Shield className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                <span><strong>สิทธิ์การเข้าถึง:</strong> {f.access}</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5 print:hidden">
              <button
                type="button"
                onClick={() =>
                  onZoomImage(`/report-assets/wireframes/${f.wireframeId}.svg`, `Wireframe: ${f.name}`)
                }
                className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-stone-200 px-2.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-200"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                ดู Wireframe
              </button>
              {f.flowId && (
                <button
                  type="button"
                  onClick={() =>
                    onZoomImage(`/report-assets/diagrams/${f.flowId}.svg`, `Process Flow: ${f.name}`)
                  }
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-300"
                >
                  ดู Flow Diagram
                </button>
              )}
            </div>
          </div>

          <p className="text-xs text-stone-700 dark:text-stone-300">
            <strong>วัตถุประสงค์:</strong> {f.purpose}
          </p>

          <div className="min-w-0">
            <p className="mb-1.5 text-xs font-bold text-stone-900 dark:text-stone-100">องค์ประกอบบนหน้าจอ (UI Components):</p>
            <div className="w-full max-w-full overflow-x-auto">
              <table className="w-full min-w-[460px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200 bg-stone-50 dark:border-stone-800 dark:bg-stone-950">
                    <th className="p-2 font-semibold">ส่วนประกอบ</th>
                    <th className="p-2 font-semibold">ชนิด</th>
                    <th className="p-2 font-semibold">พฤติกรรม / การตรวจสอบ</th>
                  </tr>
                </thead>
                <tbody>
                  {f.uiComponents.map((ui) => (
                    <tr key={ui.part} className="border-b border-stone-100 dark:border-stone-800/70">
                      <td className="p-2 font-semibold">{ui.part}</td>
                      <td className="p-2 text-stone-500 dark:text-stone-400">{ui.kind}</td>
                      <td className="p-2 text-stone-700 dark:text-stone-300">{ui.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid min-w-0 gap-3 md:grid-cols-2">
            <div className="min-w-0 rounded-2xl bg-stone-50 p-3 text-xs dark:bg-stone-950">
              <p className="font-bold text-stone-900 dark:text-stone-100">ขั้นตอนการใช้งาน (User Steps):</p>
              <ol className="mt-1 list-decimal space-y-1 pl-4 text-stone-700 dark:text-stone-300">
                {f.userSteps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
            </div>

            <div className="min-w-0 rounded-2xl bg-emerald-50/50 p-3 text-xs dark:bg-emerald-950/20">
              <p className="flex items-center gap-1 font-bold text-emerald-900 dark:text-emerald-300">
                <Calculator className="h-3.5 w-3.5" />
                กฎทางธุรกิจ & สูตรคำนวณจริง:
              </p>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-stone-700 dark:text-stone-300">
                {f.businessRulesAndFormulas.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
              {f.formulaExample && (
                <p className="mt-2 rounded-xl bg-white p-2 text-[11px] font-medium text-emerald-800 dark:bg-stone-900 dark:text-emerald-300">
                  <strong>ตัวอย่างตัวเลข:</strong> {f.formulaExample}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-2 text-xs md:grid-cols-3">
            <div className="rounded-2xl border border-stone-100 p-2.5 dark:border-stone-800">
              <p className="font-bold">กำลังโหลด (Loading)</p>
              <p className="mt-0.5 text-stone-600 dark:text-stone-400">{f.specialStates.loading}</p>
            </div>
            <div className="rounded-2xl border border-stone-100 p-2.5 dark:border-stone-800">
              <p className="font-bold">ไม่มีข้อมูล (Empty)</p>
              <p className="mt-0.5 text-stone-600 dark:text-stone-400">{f.specialStates.empty}</p>
            </div>
            <div className="rounded-2xl border border-stone-100 p-2.5 dark:border-stone-800">
              <p className="font-bold">ผิดพลาด / ออฟไลน์ (Error)</p>
              <p className="mt-0.5 text-stone-600 dark:text-stone-400">{f.specialStates.errorOffline}</p>
            </div>
          </div>

          <div className="min-w-0 space-y-1 break-words rounded-2xl bg-stone-50 p-3 text-[11px] text-stone-600 dark:bg-stone-950 dark:text-stone-300">
            <p className="flex items-center gap-1">
              <Database className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <span><strong>อ่าน:</strong> {f.dataRead} | <strong>เขียน:</strong> {f.dataWrite}</span>
            </p>
            <p><strong>มือถือ / Responsive:</strong> {f.responsive}</p>
            <p><strong>ข้อจำกัดที่ทราบ:</strong> {f.limitations}</p>
            <p><strong>ไฟล์ซอร์ส:</strong> <code className="break-all font-mono">{f.sourceFiles.join(', ')}</code></p>
          </div>
        </article>
      ))}
    </div>
  )
}
