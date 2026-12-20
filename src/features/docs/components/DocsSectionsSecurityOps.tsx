import { Activity, CheckSquare, HelpCircle, History, Lock, Rocket, ShieldCheck } from 'lucide-react'
import {
  CHANGELOG_ITEMS,
  DB_PERMISSIONS_MATRIX,
  GLOSSARY_AND_FAQ,
  MANUAL_TEST_CASES,
  PERFORMANCE_METRICS,
  ROUTE_PERMISSIONS_MATRIX,
  SECURITY_MEASURES,
  SETUP_DEPLOY_STEPS,
  VOICE_LEDGER_12_TESTS,
} from '../data/securityTestingDeployData'

interface Props {
  searchQuery: string
}

export function SecurityAndRolesSection({ searchQuery }: Props) {
  const q = searchQuery.trim().toLowerCase()
  const filteredRoutes = q
    ? ROUTE_PERMISSIONS_MATRIX.filter((r) => `${r.path} ${r.guest} ${r.user} ${r.admin} ${r.guard}`.toLowerCase().includes(q))
    : ROUTE_PERMISSIONS_MATRIX

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <h3 className="flex items-center gap-2 text-base font-bold text-stone-900 dark:text-stone-100">
          <ShieldCheck className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
          บทที่ 9: ตารางสิทธิ์การใช้งาน (Roles) และมาตรการความปลอดภัย (Security)
        </h3>
        <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
          ควบคุมสิทธิ์แบบ Defense-in-Depth ทั้ง Route Guard ฝั่ง UI, Supabase Auth JWT และ PostgreSQL RLS + RPC ฝั่งเซิร์ฟเวอร์
        </p>
      </div>

      <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <h4 className="mb-3 text-sm font-bold text-stone-900 dark:text-stone-100">
          9.1 เมทริกซ์สิทธิ์การเข้าถึงหน้าเว็บ (Routes Matrix)
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50 dark:border-stone-800 dark:bg-stone-950">
                <th className="p-2 font-semibold">เส้นทาง (Path)</th>
                <th className="p-2 font-semibold">ผู้เยี่ยมชม (Guest)</th>
                <th className="p-2 font-semibold">สมาชิก (user)</th>
                <th className="p-2 font-semibold">แอดมิน (admin)</th>
                <th className="p-2 font-semibold">ตัวป้องกัน (Guard)</th>
              </tr>
            </thead>
            <tbody>
              {filteredRoutes.map((r) => (
                <tr key={r.path} className="border-b border-stone-100 dark:border-stone-800/70">
                  <td className="p-2 font-mono font-bold text-emerald-700 dark:text-emerald-400">{r.path}</td>
                  <td className="p-2 text-stone-600 dark:text-stone-300">{r.guest}</td>
                  <td className="p-2 text-stone-600 dark:text-stone-300">{r.user}</td>
                  <td className="p-2 text-stone-700 dark:text-stone-200">{r.admin}</td>
                  <td className="p-2 font-semibold text-teal-700 dark:text-teal-300">{r.guard}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h4 className="mt-4 mb-2 text-sm font-bold text-stone-900 dark:text-stone-100">
          9.2 สิทธิ์การอ่าน/เขียนฐานข้อมูลและ RPC (PostgreSQL RLS)
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50 dark:border-stone-800 dark:bg-stone-950">
                <th className="p-2 font-semibold">กลุ่มตาราง / RPC</th>
                <th className="p-2 font-semibold">ผู้เยี่ยมชม</th>
                <th className="p-2 font-semibold">สมาชิก (user)</th>
                <th className="p-2 font-semibold">แอดมิน (admin)</th>
              </tr>
            </thead>
            <tbody>
              {DB_PERMISSIONS_MATRIX.map((d) => (
                <tr key={d.group} className="border-b border-stone-100 dark:border-stone-800/70">
                  <td className="p-2 font-mono text-[11px] font-semibold">{d.group}</td>
                  <td className="p-2 text-stone-600 dark:text-stone-300">{d.guest}</td>
                  <td className="p-2 text-stone-600 dark:text-stone-300">{d.user}</td>
                  <td className="p-2 font-medium text-emerald-800 dark:text-emerald-300">{d.admin}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {SECURITY_MEASURES.map((sec) => (
          <div
            key={sec.title}
            className="break-inside-avoid rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900"
          >
            <h4 className="flex items-center gap-1.5 text-sm font-bold text-stone-900 dark:text-stone-100">
              <Lock className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
              {sec.title}
            </h4>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs text-stone-700 dark:text-stone-300">
              {sec.points.map((pt) => (
                <li key={pt}>{pt}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}

export function TestingAndOpsSection({ searchQuery }: Props) {
  const q = searchQuery.trim().toLowerCase()
  const filteredMainTests = q
    ? MANUAL_TEST_CASES.filter((t) => `${t.id} ${t.module} ${t.steps} ${t.expected}`.toLowerCase().includes(q))
    : MANUAL_TEST_CASES
  const filteredVoiceTests = q
    ? VOICE_LEDGER_12_TESTS.filter((t) => `${t.id} ${t.module} ${t.steps} ${t.expected}`.toLowerCase().includes(q))
    : VOICE_LEDGER_12_TESTS

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <h3 className="flex items-center gap-2 text-base font-bold text-stone-900 dark:text-stone-100">
          <Activity className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
          บทที่ 10: ประสิทธิภาพ การทดสอบ คู่มือติดตั้ง ประวัติการอัปเกรด และ FAQ
        </h3>
      </div>

      {/* ประสิทธิภาพ */}
      <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <h4 className="mb-3 text-sm font-bold text-stone-900 dark:text-stone-100">
          10.1 รายงานประสิทธิภาพ งบประมาณ และการเพิ่มความเร็วระบบ
        </h4>
        <div className="grid gap-2.5 md:grid-cols-2">
          {PERFORMANCE_METRICS.map((pm) => (
            <div key={pm.metric} className="rounded-2xl bg-stone-50 p-3 text-xs dark:bg-stone-950">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-stone-900 dark:text-stone-100">{pm.metric}</span>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  {pm.value}
                </span>
              </div>
              <p className="mt-1 text-stone-600 dark:text-stone-300">{pm.detail}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ชุดทดสอบหลัก */}
      <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <h4 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-stone-900 dark:text-stone-100">
          <CheckSquare className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
          10.2 รายการทดสอบระบบด้วยมือทุกฟีเจอร์ (T-01 ถึง T-14)
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50 dark:border-stone-800 dark:bg-stone-950">
                <th className="p-2 font-semibold">รหัส</th>
                <th className="p-2 font-semibold">ฟีเจอร์</th>
                <th className="p-2 font-semibold">ขั้นตอนการทดสอบ</th>
                <th className="p-2 font-semibold">ผลลัพธ์ที่คาดหวัง</th>
              </tr>
            </thead>
            <tbody>
              {filteredMainTests.map((t) => (
                <tr key={t.id} className="border-b border-stone-100 dark:border-stone-800/70">
                  <td className="p-2 font-mono font-bold text-emerald-700 dark:text-emerald-400">{t.id}</td>
                  <td className="p-2 font-semibold">{t.module}</td>
                  <td className="p-2 text-stone-600 dark:text-stone-300">{t.steps}</td>
                  <td className="p-2 text-stone-700 dark:text-stone-200">{t.expected}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h4 className="mt-5 mb-2 text-sm font-bold text-stone-900 dark:text-stone-100">
          10.3 ชุดทดสอบเฉพาะปุ่มพูดบัญชีครัวเรือน AI (12 กรณี)
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50 dark:border-stone-800 dark:bg-stone-950">
                <th className="p-2 font-semibold">รหัส</th>
                <th className="p-2 font-semibold">กรณีทดสอบ</th>
                <th className="p-2 font-semibold">สิ่งที่ทดสอบ</th>
                <th className="p-2 font-semibold">ผลลัพธ์ที่คาดหวัง</th>
              </tr>
            </thead>
            <tbody>
              {filteredVoiceTests.map((t) => (
                <tr key={t.id} className="border-b border-stone-100 dark:border-stone-800/70">
                  <td className="p-2 font-mono font-bold text-teal-700 dark:text-teal-300">{t.id}</td>
                  <td className="p-2 font-semibold">{t.module}</td>
                  <td className="p-2 text-stone-600 dark:text-stone-300">{t.steps}</td>
                  <td className="p-2 text-stone-700 dark:text-stone-200">{t.expected}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* คู่มือติดตั้งและ Deploy */}
      <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <h4 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-stone-900 dark:text-stone-100">
          <Rocket className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
          10.4 ขั้นตอนการติดตั้ง ตั้งค่า Supabase และ Deploy ขึ้น Production
        </h4>
        <div className="grid gap-3 md:grid-cols-2">
          {SETUP_DEPLOY_STEPS.map((st) => (
            <div key={st.step} className="rounded-2xl bg-stone-50 p-3 text-xs dark:bg-stone-950">
              <p className="font-bold text-emerald-800 dark:text-emerald-300">{st.step}</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 font-mono text-[11px] text-stone-700 dark:text-stone-300">
                {st.commands.map((cmd) => (
                  <li key={cmd}>{cmd}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Changelog & Glossary/FAQ */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <h4 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-stone-900 dark:text-stone-100">
            <History className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            10.5 สรุปการอัปเกรดระบบรอบล่าสุด (Changelog)
          </h4>
          <ul className="space-y-1.5 text-xs text-stone-700 dark:text-stone-300">
            {CHANGELOG_ITEMS.map((c) => (
              <li key={c} className="rounded-xl bg-stone-50 px-3 py-2 dark:bg-stone-950">
                {c}
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-3 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <h4 className="flex items-center gap-1.5 text-sm font-bold text-stone-900 dark:text-stone-100">
            <HelpCircle className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            10.6 คำศัพท์สำคัญและคำถามที่พบบ่อย (Glossary & FAQ)
          </h4>
          <div className="space-y-1.5 text-xs">
            {GLOSSARY_AND_FAQ.glossary.map((g) => (
              <div key={g.term} className="rounded-xl bg-stone-50 px-3 py-2 dark:bg-stone-950">
                <strong className="text-emerald-800 dark:text-emerald-300">{g.term}:</strong>{' '}
                <span className="text-stone-700 dark:text-stone-300">{g.meaning}</span>
              </div>
            ))}
          </div>
          <div className="space-y-2 border-t border-stone-100 pt-2 text-xs dark:border-stone-800">
            {GLOSSARY_AND_FAQ.faq.map((f) => (
              <div key={f.q}>
                <p className="font-bold text-stone-900 dark:text-stone-100">{f.q}</p>
                <p className="text-stone-600 dark:text-stone-300">{f.a}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
