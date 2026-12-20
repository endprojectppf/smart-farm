import { Layout, Maximize2, Route } from 'lucide-react'
import { useState } from 'react'
import { ROUTE_MAP_TABLE, WIREFRAMES_LIST } from '../data/wireframesData'
import type { WireframeDoc } from '../types'

interface Props {
  searchQuery: string
  onZoomImage: (src: string, title: string) => void
}

type DeviceFilter = 'ทั้งหมด' | WireframeDoc['device']

export function WireframesSection({ searchQuery, onZoomImage }: Props) {
  const [deviceFilter, setDeviceFilter] = useState<DeviceFilter>('ทั้งหมด')
  const q = searchQuery.trim().toLowerCase()

  const filtered = WIREFRAMES_LIST.filter((w) => {
    if (deviceFilter !== 'ทั้งหมด' && w.device !== deviceFilter) return false
    if (!q) return true
    return `${w.group} ${w.title} ${w.routeRef} ${w.description}`.toLowerCase().includes(q)
  })

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <h3 className="flex items-center gap-2 text-base font-bold text-stone-900 dark:text-stone-100">
          <Route className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
          บทที่ 8: แผนผังเส้นทาง (Routes) และ Wireframe ทุกหน้าจอ (Desktop 1440px & Mobile 390px)
        </h3>
        <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
          แสดงตาราง Routes ทั้งหมด 18 เส้นทาง, แผนผัง Sitemap และภาพร่าง UI ครบทุกหน้าจอ + State พิเศษ (กดที่ภาพเพื่อขยายเต็มจอ)
        </p>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50 dark:border-stone-800 dark:bg-stone-950">
                <th className="p-2 font-semibold">Route Path</th>
                <th className="p-2 font-semibold">Component</th>
                <th className="p-2 font-semibold">หน้าที่หลัก</th>
                <th className="p-2 font-semibold">การป้องกันสิทธิ์</th>
              </tr>
            </thead>
            <tbody>
              {ROUTE_MAP_TABLE.map((r) => (
                <tr key={r.path} className="border-b border-stone-100 dark:border-stone-800/70">
                  <td className="p-2 font-mono font-bold text-emerald-700 dark:text-emerald-400">{r.path}</td>
                  <td className="p-2 font-mono text-[11px]">{r.component}</td>
                  <td className="p-2 text-stone-700 dark:text-stone-300">{r.purpose}</td>
                  <td className="p-2 text-stone-600 dark:text-stone-400">{r.access}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 print:hidden">
        {(['ทั้งหมด', 'แผนผังรวม', 'Desktop 1440px', 'Mobile 390px', 'State พิเศษ'] as const).map((df) => (
          <button
            key={df}
            type="button"
            onClick={() => setDeviceFilter(df)}
            className={[
              'min-h-[38px] rounded-xl px-3 text-xs font-semibold',
              deviceFilter === df
                ? 'bg-emerald-700 text-white'
                : 'border border-stone-200 bg-white text-stone-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300',
            ].join(' ')}
          >
            {df}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map((wf) => (
          <article
            key={wf.id}
            className={[
              'break-inside-avoid rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900',
              wf.id === 'sitemap' ? 'md:col-span-2' : '',
            ].join(' ')}
          >
            <div className="mb-2 flex items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    {wf.device}
                  </span>
                  <span className="text-[11px] font-semibold text-stone-500">{wf.group}</span>
                </div>
                <h4 className="mt-1 flex items-center gap-1.5 text-sm font-bold text-stone-900 dark:text-stone-100">
                  <Layout className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                  {wf.title}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => onZoomImage(wf.svgPath, wf.title)}
                className="print:hidden inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-xl bg-stone-100 px-2.5 text-xs font-semibold text-stone-700 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-200"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                ขยาย
              </button>
            </div>
            <p className="mb-2 text-xs text-stone-600 dark:text-stone-300">{wf.description}</p>
            <button
              type="button"
              onClick={() => onZoomImage(wf.svgPath, wf.title)}
              className="block w-full overflow-hidden rounded-2xl border border-stone-200 bg-white dark:border-stone-700"
            >
              <img src={wf.svgPath} alt={wf.title} loading="lazy" className="h-auto w-full cursor-zoom-in" />
            </button>
          </article>
        ))}
      </div>
    </div>
  )
}
