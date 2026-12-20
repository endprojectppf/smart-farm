import { AlertTriangle, ExternalLink, GitCommitHorizontal, Maximize2, Users } from 'lucide-react'
import {
  ACTORS_DATA,
  IMPLEMENTED_VS_RECOMMENDED,
  PROCESS_FLOWS_LIST,
  USE_CASE_ASSUMPTIONS,
  USE_CASES_LIST,
} from '../data/umlAndFlowsData'

interface Props {
  searchQuery: string
  onZoomImage: (src: string, title: string, sourceHref?: string) => void
}

export function UmlAndFlowsSection({ searchQuery, onZoomImage }: Props) {
  const q = searchQuery.trim().toLowerCase()
  const filteredUcs = q
    ? USE_CASES_LIST.filter((u) =>
        `${u.id} ${u.zone} ${u.name} ${u.routeRef} ${u.description}`.toLowerCase().includes(q),
      )
    : USE_CASES_LIST
  const filteredFlows = q
    ? PROCESS_FLOWS_LIST.filter((f) =>
        `${f.title} ${f.summary} ${f.steps.join(' ')} ${f.errorPaths}`.toLowerCase().includes(q),
      )
    : PROCESS_FLOWS_LIST

  return (
    <div className="space-y-5">
      {/* Use Case Diagram (UML) */}
      <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-stone-900 dark:text-stone-100">
              <Users className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
              บทที่ 3: แผนภาพ Use Case Diagram (UML มาตรฐาน)
            </h3>
            <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-400">
              แยก Actor 3 บทบาทบุคคล + 5 ระบบภายนอก พร้อม System Boundary, «include», «extend» และ Generalization
            </p>
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            <a
              href="/report-assets/diagrams/sources/use-case-diagram.puml"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-stone-200 px-3 text-xs font-semibold text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-200"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              โค้ด PlantUML (.puml)
            </a>
            <button
              type="button"
              onClick={() =>
                onZoomImage(
                  '/report-assets/diagrams/use-case-diagram.svg',
                  'แผนภาพ UML Use Case Diagram ทั้งระบบ',
                  '/report-assets/diagrams/sources/use-case-diagram.puml',
                )
              }
              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              ขยายภาพเต็มจอ
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            onZoomImage(
              '/report-assets/diagrams/use-case-diagram.svg',
              'แผนภาพ UML Use Case Diagram ทั้งระบบ',
              '/report-assets/diagrams/sources/use-case-diagram.puml',
            )
          }
          className="mt-3 block w-full overflow-hidden rounded-2xl border border-stone-200 bg-white text-left dark:border-stone-700"
        >
          <img
            src="/report-assets/diagrams/use-case-diagram.svg"
            alt="UML Use Case Diagram ระบบ Smart Farm Assistant"
            className="h-auto w-full cursor-zoom-in"
          />
        </button>

        <h4 className="mt-4 text-sm font-bold text-stone-900 dark:text-stone-100">
          3.1 คำอธิบายตัวแสดง (Actors — มนุษย์และระบบภายนอก)
        </h4>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50 dark:border-stone-800 dark:bg-stone-950">
                <th className="p-2.5 font-semibold">Actor</th>
                <th className="p-2.5 font-semibold">ประเภท</th>
                <th className="p-2.5 font-semibold">บทบาท</th>
                <th className="p-2.5 font-semibold">การสืบทอดสิทธิ์ / จุดเชื่อมต่อ</th>
              </tr>
            </thead>
            <tbody>
              {ACTORS_DATA.map((a) => (
                <tr key={a.name} className="border-b border-stone-100 dark:border-stone-800/70">
                  <td className="p-2.5 font-semibold">{a.name}</td>
                  <td className="p-2.5">
                    <span
                      className={[
                        'rounded-full px-2 py-0.5 text-[11px] font-semibold',
                        a.type === 'human'
                          ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-300',
                      ].join(' ')}
                    >
                      {a.type === 'human' ? 'ผู้ใช้งาน' : 'ระบบภายนอก'}
                    </span>
                  </td>
                  <td className="p-2.5 text-stone-600 dark:text-stone-300">{a.roleDetail}</td>
                  <td className="p-2.5 text-stone-600 dark:text-stone-300">{a.inheritanceOrEndpoint}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h4 className="mt-4 text-sm font-bold text-stone-900 dark:text-stone-100">
          3.2 รายละเอียดกรณีใช้งานทั้งหมด ({filteredUcs.length} Use Cases)
        </h4>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50 dark:border-stone-800 dark:bg-stone-950">
                <th className="p-2 font-semibold">รหัส</th>
                <th className="p-2 font-semibold">กลุ่มสิทธิ์</th>
                <th className="p-2 font-semibold">Use Case / เส้นทาง</th>
                <th className="p-2 font-semibold">คำอธิบายการทำงานจริง</th>
                <th className="p-2 font-semibold">ความสัมพันธ์ UML</th>
              </tr>
            </thead>
            <tbody>
              {filteredUcs.map((u) => (
                <tr key={u.id} className="border-b border-stone-100 dark:border-stone-800/70">
                  <td className="p-2 font-mono font-bold text-emerald-700 dark:text-emerald-400">{u.id}</td>
                  <td className="p-2 text-stone-600 dark:text-stone-300">{u.zone}</td>
                  <td className="p-2">
                    <p className="font-semibold">{u.name}</p>
                    <p className="font-mono text-[11px] text-stone-500">{u.routeRef}</p>
                  </td>
                  <td className="p-2 text-stone-600 dark:text-stone-300">{u.description}</td>
                  <td className="p-2 text-teal-700 dark:text-teal-300">{u.relations}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          <p className="flex items-center gap-1.5 font-bold">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            3.3 ขอบเขตระบบและข้อสมมติที่บันทึกไว้ชัดเจน (ไม่เขียนเกินโค้ดจริง)
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5">
            {USE_CASE_ASSUMPTIONS.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Process & Sequence Diagrams (9 ภาพ) */}
      <div className="space-y-4">
        <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <h3 className="flex items-center gap-2 text-base font-bold text-stone-900 dark:text-stone-100">
            <GitCommitHorizontal className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
            บทที่ 4: แผนภาพลำดับการใช้งานและการทำงาน (9 กระบวนการสำคัญ)
          </h3>
          <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-400">
            แสดง Flowchart และ Sequence Diagram ครบทุกฟีเจอร์ตั้งแต่ผู้ใช้เริ่มรายการ → ตรวจสิทธิ์/ข้อมูล → ฐานข้อมูล/API → ผลลัพธ์และเส้นทางผิดพลาด
          </p>
        </div>

        {filteredFlows.map((flow) => (
          <article
            key={flow.id}
            id={flow.id}
            className="break-inside-avoid rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-1">
                <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  {flow.kind}
                </span>
                <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100">{flow.title}</h4>
              </div>
              <div className="flex flex-wrap gap-2 print:hidden">
                <a
                  href={flow.sourcePath}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-stone-200 px-2.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-200"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Mermaid (.mmd)
                </a>
                <button
                  type="button"
                  onClick={() => onZoomImage(flow.svgPath, flow.title, flow.sourcePath)}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-emerald-700 px-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  ขยายภาพ
                </button>
              </div>
            </div>

            <p className="mt-2 text-xs text-stone-600 dark:text-stone-300">{flow.summary}</p>

            <button
              type="button"
              onClick={() => onZoomImage(flow.svgPath, flow.title, flow.sourcePath)}
              className="mt-3 block w-full overflow-hidden rounded-2xl border border-stone-200 bg-white text-left dark:border-stone-700"
            >
              <img src={flow.svgPath} alt={flow.title} loading="lazy" className="h-auto w-full cursor-zoom-in" />
            </button>

            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <div className="rounded-2xl bg-stone-50 p-3 text-xs dark:bg-stone-950">
                <p className="font-bold text-stone-900 dark:text-stone-100">ขั้นตอนสำคัญ:</p>
                <ol className="mt-1 list-decimal space-y-1 pl-4 text-stone-700 dark:text-stone-300">
                  {flow.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
              </div>
              <div className="rounded-2xl border border-amber-200/70 bg-amber-50/60 p-3 text-xs dark:border-amber-900/40 dark:bg-amber-950/20">
                <p className="font-bold text-amber-900 dark:text-amber-200">เส้นทางผิดพลาด / การยกเลิก / ข้อควรระวัง:</p>
                <p className="mt-1 text-stone-700 dark:text-stone-300">{flow.errorPaths}</p>
              </div>
            </div>
          </article>
        ))}

        {/* แยกพฤติกรรมที่มีจริง vs ข้อเสนอแนะ */}
        <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <h4 className="mb-3 text-sm font-bold text-stone-900 dark:text-stone-100">
            4.10 ตารางเปรียบเทียบพฤติกรรมที่มีอยู่จริงในโค้ด vs ข้อเสนอแนะเพิ่มเติม
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50 dark:border-stone-800 dark:bg-stone-950">
                  <th className="p-2.5 font-semibold">หัวข้อ</th>
                  <th className="p-2.5 font-semibold">ที่มีอยู่จริงในโค้ดปัจจุบัน (Implemented)</th>
                  <th className="p-2.5 font-semibold">ข้อเสนอแนะ / สิ่งที่รอปรับเพิ่ม (Pending / Recommended)</th>
                </tr>
              </thead>
              <tbody>
                {IMPLEMENTED_VS_RECOMMENDED.map((row) => (
                  <tr key={row.topic} className="border-b border-stone-100 dark:border-stone-800/70">
                    <td className="p-2.5 font-semibold">{row.topic}</td>
                    <td className="p-2.5 text-stone-700 dark:text-stone-300">{row.implemented}</td>
                    <td className="p-2.5 text-amber-800 dark:text-amber-300">{row.recommended}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
