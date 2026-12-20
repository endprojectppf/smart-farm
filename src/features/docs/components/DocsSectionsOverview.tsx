import { CheckCircle2, Cpu, FolderTree, Layers, Target } from 'lucide-react'
import {
  FEATURE_MATURITY_TABLE,
  FOLDER_STRUCTURE,
  MERMAID_DATA_FLOW,
  MERMAID_OVERVIEW_ARCH,
  OBJECTIVES,
  PROJECT_METADATA,
  TECH_STACK,
} from '../data/overviewAndArchData'
import { MermaidBlock } from './MermaidBlock'

interface Props {
  searchQuery: string
}

export function OverviewSection({ searchQuery }: Props) {
  const q = searchQuery.trim().toLowerCase()
  const filteredTech = q
    ? TECH_STACK.filter((t) => `${t.category} ${t.name} ${t.version} ${t.role}`.toLowerCase().includes(q))
    : TECH_STACK
  const filteredMaturity = q
    ? FEATURE_MATURITY_TABLE.filter((m) => `${m.name} ${m.level} ${m.note}`.toLowerCase().includes(q))
    : FEATURE_MATURITY_TABLE

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/30">
        <h3 className="text-base font-bold text-emerald-900 dark:text-emerald-200">
          บทที่ 1: ภาพรวมระบบ (System Overview) — {PROJECT_METADATA.title}
        </h3>
        <p className="mt-1 text-xs text-stone-700 dark:text-stone-300">
          {PROJECT_METADATA.subtitle} • ข้อมูลอ้างอิงจากโค้ดจริง ณ วันที่ {PROJECT_METADATA.versionDate}
        </p>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-xs text-stone-700 dark:text-stone-300">
          {PROJECT_METADATA.designPrinciples.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </div>

      <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-stone-900 dark:text-stone-100">
          <Target className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
          1.1 วัตถุประสงค์และขอบเขตความสามารถ (8 ประการ)
        </h4>
        <ol className="list-decimal space-y-1.5 pl-5 text-xs text-stone-700 dark:text-stone-300">
          {OBJECTIVES.map((obj) => (
            <li key={obj}>{obj}</li>
          ))}
        </ol>
      </div>

      <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <h4 className="mb-3 flex items-center gap-2 text-sm font-bold text-stone-900 dark:text-stone-100">
          <Cpu className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
          1.2 เทคโนโลยีและเวอร์ชันที่ใช้จริง (อ้างอิงจาก package.json)
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50 dark:border-stone-800 dark:bg-stone-950">
                <th className="p-2.5 font-semibold">หมวดหมู่</th>
                <th className="p-2.5 font-semibold">เทคโนโลยี</th>
                <th className="p-2.5 font-semibold">เวอร์ชัน</th>
                <th className="p-2.5 font-semibold">บทบาทในระบบ</th>
              </tr>
            </thead>
            <tbody>
              {filteredTech.map((t) => (
                <tr key={t.name} className="border-b border-stone-100 dark:border-stone-800/70">
                  <td className="p-2.5 font-medium text-emerald-800 dark:text-emerald-300">{t.category}</td>
                  <td className="p-2.5 font-semibold">{t.name}</td>
                  <td className="p-2.5 font-mono text-[11px]">{t.version}</td>
                  <td className="p-2.5 text-stone-600 dark:text-stone-300">{t.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <h4 className="mb-3 flex items-center gap-2 text-sm font-bold text-stone-900 dark:text-stone-100">
          <CheckCircle2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
          1.3 ระดับความสมบูรณ์ของทุกโมดูลในระบบปัจจุบัน
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50 dark:border-stone-800 dark:bg-stone-950">
                <th className="p-2.5 font-semibold">โมดูล / เส้นทาง</th>
                <th className="p-2.5 font-semibold">สถานะ</th>
                <th className="p-2.5 font-semibold">รายละเอียดการทำงานจริง</th>
              </tr>
            </thead>
            <tbody>
              {filteredMaturity.map((m) => (
                <tr key={m.name} className="border-b border-stone-100 dark:border-stone-800/70">
                  <td className="p-2.5 font-semibold">{m.name}</td>
                  <td className="p-2.5">
                    <span className="inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                      {m.level}
                    </span>
                  </td>
                  <td className="p-2.5 text-stone-600 dark:text-stone-300">{m.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export function ArchitectureSection() {
  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <h3 className="flex items-center gap-2 text-base font-bold text-stone-900 dark:text-stone-100">
          <Layers className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
          บทที่ 2: สถาปัตยกรรมระบบและโครงสร้างซอร์สโค้ด (Architecture)
        </h3>
        <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
          แสดงการเชื่อมโยงระหว่างฝั่งเบราว์เซอร์ (React + PWA), บริการฟรีภายนอก (Open-Meteo, Nominatim), Supabase Platform และ Google Gemini API ผ่าน Edge Functions
        </p>
      </div>

      <MermaidBlock
        title="2.1 แผนภาพสถาปัตยกรรมภาพรวม (System Architecture)"
        code={MERMAID_OVERVIEW_ARCH}
        caption="แสดงองค์ประกอบหลักฝั่ง Client, บริการสาธารณะ, Supabase (Auth/Postgres/Storage/Realtime/Edge Functions) และ Gemini AI"
      />

      <MermaidBlock
        title="2.2 ลำดับการไหลของข้อมูลผ่าน AI Edge Functions & Fallback Chain"
        code={MERMAID_DATA_FLOW}
        caption="ทุกการเรียก Gemini API ต้องผ่าน Deno Edge Function เพื่อป้องกัน GEMINI_API_KEY และมีระบบสลับโมเดลสำรองเมื่อเกิด 503/429"
      />

      <div className="min-w-0 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-stone-900 dark:text-stone-100">
          <FolderTree className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
          2.3 โครงสร้างโฟลเดอร์ซอร์สโค้ด (Feature-based Architecture)
        </h4>
        <pre className="w-full max-w-full overflow-x-auto rounded-2xl bg-stone-50 p-3 text-[11px] leading-relaxed text-stone-800 dark:bg-stone-950 dark:text-stone-200">
          {FOLDER_STRUCTURE}
        </pre>
        <div className="mt-3 space-y-1.5 text-xs text-stone-600 dark:text-stone-300">
          <p>• <strong>การอ่าน/เขียนข้อมูล:</strong> Component → TanStack Query Hook → api.ts → Supabase Client (ตรวจ RLS ทุกคำสั่ง)</p>
          <p>• <strong>การซิงค์แบบ Realtime:</strong> หน้า Library และ Admin เปิด supabase.channel() รับการเปลี่ยนแปลงจาก plants, varieties, diseases, diagnosis_cases และสั่ง invalidateQueries ทันที</p>
          <p>• <strong>การย่อรูปฝั่งเบราว์เซอร์:</strong> โมดูล Garden (&lt;= 1280px) และ Plant Doctor (&lt;= 1024px JPEG 0.8) ย่อด้วย Canvas ก่อนอัปโหลดเพื่อลดแบนด์วิดท์</p>
        </div>
      </div>
    </div>
  )
}
