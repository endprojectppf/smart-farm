import { Database, FolderLock, Globe, Server, Webhook } from 'lucide-react'
import {
  DB_TABLES,
  EDGE_FUNCTIONS_DATA,
  EXTERNAL_PUBLIC_APIS,
  MIGRATIONS_LIST,
  SQL_FUNCTIONS_AND_BUCKETS,
} from '../data/databaseAndApiData'
import { MERMAID_ER_DIAGRAM } from '../data/overviewAndArchData'
import { MermaidBlock } from './MermaidBlock'

interface Props {
  searchQuery: string
}

export function DatabaseSection({ searchQuery }: Props) {
  const q = searchQuery.trim().toLowerCase()
  const filteredTables = q
    ? DB_TABLES.filter((t) => `${t.group} ${t.name} ${t.columns} ${t.relationsAndRls}`.toLowerCase().includes(q))
    : DB_TABLES

  return (
    <div className="min-w-0 space-y-4">
      <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <h3 className="flex items-center gap-2 text-base font-bold text-stone-900 dark:text-stone-100">
          <Database className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
          บทที่ 6: โครงสร้างฐานข้อมูล PostgreSQL, RLS Policies และ Storage
        </h3>
        <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
          ครอบคลุมแผนภาพ ER Diagram, รายละเอียดครบทั้ง 22 ตาราง, Migration 001–006 + Seed, Triggers/RPC และ Storage Buckets
        </p>
      </div>

      <MermaidBlock
        title="6.1 แผนภาพความสัมพันธ์ฐานข้อมูล (ER Diagram — 22 ตาราง)"
        code={MERMAID_ER_DIAGRAM}
        caption="แสดงความสัมพันธ์ Primary Key / Foreign Key ระหว่างตารางผู้ใช้ คลังความรู้พืช สวน โรคพืช การเงิน วางแผน แชต และ Audit Log"
      />

      <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <h4 className="mb-3 text-sm font-bold text-stone-900 dark:text-stone-100">
          6.2 ลำดับไฟล์ SQL Migrations & Seed (supabase/)
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[500px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50 dark:border-stone-800 dark:bg-stone-950">
                <th className="p-2 font-semibold">ลำดับ</th>
                <th className="p-2 font-semibold">ไฟล์ SQL</th>
                <th className="p-2 font-semibold">สรุปสิ่งที่สร้าง/แก้ไข</th>
              </tr>
            </thead>
            <tbody>
              {MIGRATIONS_LIST.map((m) => (
                <tr key={m.file} className="border-b border-stone-100 dark:border-stone-800/70">
                  <td className="p-2 font-bold">{m.order}</td>
                  <td className="p-2 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">{m.file}</td>
                  <td className="p-2 text-stone-600 dark:text-stone-300">{m.desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <h4 className="mb-3 text-sm font-bold text-stone-900 dark:text-stone-100">
          6.3 รายละเอียดตารางทั้งหมด ({filteredTables.length} ตาราง — เปิด RLS ทุกตาราง)
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50 dark:border-stone-800 dark:bg-stone-950">
                <th className="p-2.5 font-semibold">กลุ่ม / ชื่อตาราง</th>
                <th className="p-2.5 font-semibold">Migration</th>
                <th className="p-2.5 font-semibold">คอลัมน์และชนิดข้อมูลหลัก</th>
                <th className="p-2.5 font-semibold">ความสัมพันธ์ & นโยบาย RLS</th>
              </tr>
            </thead>
            <tbody>
              {filteredTables.map((t) => (
                <tr key={t.name} className="border-b border-stone-100 dark:border-stone-800/70">
                  <td className="p-2.5">
                    <span className="block text-[10px] font-semibold text-stone-500">{t.group}</span>
                    <code className="font-mono font-bold text-emerald-800 dark:text-emerald-300">{t.name}</code>
                  </td>
                  <td className="p-2.5 font-mono text-[11px]">{t.migration}</td>
                  <td className="p-2.5 text-stone-700 dark:text-stone-300">{t.columns}</td>
                  <td className="p-2.5 text-stone-600 dark:text-stone-300">{t.relationsAndRls}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid min-w-0 gap-4 md:grid-cols-2">
        <div className="min-w-0 overflow-hidden rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <h4 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-stone-900 dark:text-stone-100">
            <Server className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            6.4 ฟังก์ชัน SQL (Triggers & RPC)
          </h4>
          <ul className="space-y-2 text-xs">
            {SQL_FUNCTIONS_AND_BUCKETS.functions.map((fn) => (
              <li key={fn.name} className="break-words rounded-2xl bg-stone-50 p-2.5 dark:bg-stone-950">
                <code className="break-all font-mono font-bold text-emerald-700 dark:text-emerald-400">{fn.name}</code>{' '}
                <span className="text-[11px] text-stone-500">({fn.file})</span>
                <p className="mt-0.5 text-stone-600 dark:text-stone-300">{fn.role}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="min-w-0 overflow-hidden rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <h4 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-stone-900 dark:text-stone-100">
            <FolderLock className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            6.5 Storage Buckets & Policies
          </h4>
          <ul className="space-y-2 text-xs">
            {SQL_FUNCTIONS_AND_BUCKETS.buckets.map((b) => (
              <li key={b.name} className="rounded-2xl bg-stone-50 p-2.5 dark:bg-stone-950">
                <code className="font-mono font-bold text-emerald-700 dark:text-emerald-400">{b.name}</code>{' '}
                <span className="text-[11px] text-stone-500">({b.access})</span>
                <p className="mt-0.5 text-stone-600 dark:text-stone-300">{b.policy}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

export function ApiAndEdgeSection({ searchQuery }: Props) {
  const q = searchQuery.trim().toLowerCase()
  const filteredEfs = q
    ? EDGE_FUNCTIONS_DATA.filter((e) =>
        `${e.name} ${e.url} ${e.requestExample} ${e.responseExample} ${e.errorCodes}`.toLowerCase().includes(q),
      )
    : EDGE_FUNCTIONS_DATA

  return (
    <div className="min-w-0 space-y-4">
      <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <h3 className="flex items-center gap-2 text-base font-bold text-stone-900 dark:text-stone-100">
          <Webhook className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
          บทที่ 7: API Endpoints, Edge Functions และบริการภายนอก
        </h3>
        <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
          ทุก Edge Function รันบน Supabase Deno Runtime และอ่าน GEMINI_API_KEY จาก Secret ฝั่งเซิร์ฟเวอร์เท่านั้น (ไม่เปิดเผย Key ในโค้ดฝั่งเว็บ)
        </p>
      </div>

      {filteredEfs.map((ef) => (
        <article
          key={ef.name}
          className="min-w-0 break-inside-avoid space-y-3 overflow-hidden rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900"
        >
          <div className="border-b border-stone-100 pb-2 dark:border-stone-800">
            <h4 className="text-sm font-bold text-emerald-800 dark:text-emerald-300">{ef.name}</h4>
            <p className="mt-1 break-all text-xs text-stone-600 dark:text-stone-300">
              <strong>Endpoint:</strong> <code className="font-mono text-emerald-700 dark:text-emerald-400">{ef.url}</code>
            </p>
            <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-300">
              <strong>Auth & Secrets:</strong> {ef.authRequirement} | Secrets: <code className="font-mono">{ef.secrets.join(', ')}</code>
            </p>
          </div>

          <ul className="list-disc space-y-1 pl-5 text-xs text-stone-700 dark:text-stone-300">
            {ef.limitsAndValidation.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>

          <div className="grid min-w-0 gap-3 md:grid-cols-2">
            <div className="min-w-0">
              <p className="mb-1 text-xs font-bold text-stone-900 dark:text-stone-100">ตัวอย่าง Request (Input JSON):</p>
              <pre className="w-full max-w-full overflow-x-auto rounded-2xl bg-stone-50 p-3 text-[11px] text-stone-800 dark:bg-stone-950 dark:text-stone-200">
                {ef.requestExample}
              </pre>
            </div>
            <div className="min-w-0">
              <p className="mb-1 text-xs font-bold text-stone-900 dark:text-stone-100">ตัวอย่าง Response (Output):</p>
              <pre className="w-full max-w-full overflow-x-auto rounded-2xl bg-stone-50 p-3 text-[11px] text-stone-800 dark:bg-stone-950 dark:text-stone-200">
                {ef.responseExample}
              </pre>
            </div>
          </div>

          <div className="break-words rounded-2xl bg-amber-50/70 p-2.5 text-xs text-amber-950 dark:bg-amber-950/30 dark:text-amber-200">
            <strong>รหัส Error ที่รองรับ:</strong> {ef.errorCodes} | <strong>ไฟล์:</strong>{' '}
            <code className="font-mono">{ef.sourceFile}</code>
          </div>
        </article>
      ))}

      <div className="min-w-0 overflow-hidden rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <h4 className="mb-3 flex items-center gap-2 text-sm font-bold text-stone-900 dark:text-stone-100">
          <Globe className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
          7.4 บริการ API สาธารณะฝั่ง Frontend (ไม่ต้องใช้ API Key)
        </h4>
        <div className="min-w-0 space-y-2">
          {EXTERNAL_PUBLIC_APIS.map((api) => (
            <div key={api.name} className="min-w-0 break-words rounded-2xl bg-stone-50 p-3 text-xs dark:bg-stone-950">
              <p className="font-bold text-stone-900 dark:text-stone-100">{api.name}</p>
              <p className="break-all font-mono text-[11px] text-emerald-700 dark:text-emerald-400">{api.endpoint}</p>
              <p className="mt-1 text-stone-700 dark:text-stone-300">{api.usage}</p>
              <p className="mt-0.5 text-stone-500">สิทธิ์/Key: {api.keyRequired} • ไฟล์: {api.sourceFile}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
