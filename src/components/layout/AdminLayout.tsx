import {
  Activity,
  ArrowLeft,
  BarChart3,
  ClipboardCheck,
  Moon,
  Satellite,
  ShieldCheck,
  Sun,
} from 'lucide-react'
import { Link, Outlet, useSearchParams } from 'react-router-dom'
import { parseAdminSection, type AdminSection } from '../../features/admin/types'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { useTheme, type FontScalePreset } from '../../hooks/useTheme'
import { isSupabaseConfigured } from '../../lib/supabase'

const ADMIN_SECTIONS: Array<{
  id: AdminSection
  label: string
  description: string
  icon: typeof BarChart3
}> = [
  {
    id: 'analytics',
    label: 'ภาพรวม & สถิติ',
    description: 'ผู้ใช้งานจริง, แปลง GIS และการใช้งานระบบ',
    icon: BarChart3,
  },
  {
    id: 'approvals',
    label: 'คิวอนุมัติ & คลังข้อมูล',
    description: 'ตรวจอนุมัติข้อมูลพืช สายพันธุ์ และประวัติตรวจ',
    icon: ClipboardCheck,
  },
  {
    id: 'satellite',
    label: 'ดาวเทียม & GeoAI',
    description: 'ติดตามงานประมวลผล Sentinel-2 และเหตุผิดปกติ',
    icon: Satellite,
  },
  {
    id: 'health',
    label: 'สุขภาพระบบ',
    description: 'PostGIS, Edge Functions, API Latency และ Error',
    icon: Activity,
  },
]

const FONT_OPTIONS: { value: FontScalePreset; label: string }[] = [
  { value: 'small', label: 'เล็ก' },
  { value: 'medium', label: 'กลาง' },
  { value: 'large', label: 'ใหญ่' },
]

// โครงหน้า Admin Workspace แยกออกจากฝั่งผู้ใช้ทั่วไป (รองรับจอ Desktop Sidebar + Mobile Top Nav)
export function AdminLayout() {
  const { theme, fontScale, toggleTheme, setFontScale } = useTheme()
  const { user, profile } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeSection = parseAdminSection(searchParams.get('section'))

  const selectSection = (section: AdminSection) => {
    const next = new URLSearchParams(searchParams)
    next.set('section', section)
    setSearchParams(next, { replace: true })
  }

  return (
    <div className="min-h-dvh bg-stone-50 lg:flex dark:bg-stone-950">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-stone-200 lg:bg-white lg:p-4 dark:lg:border-stone-800 dark:lg:bg-stone-900">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-1">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-stone-900 dark:text-stone-100">
                Admin Workspace
              </p>
              <p className="truncate text-xs text-stone-500 dark:text-stone-400">
                Smart Farm Intelligence
              </p>
            </div>
          </div>

          <nav aria-label="เมนูผู้ดูแลระบบ" className="space-y-1.5">
            {ADMIN_SECTIONS.map(({ id, label, description, icon: Icon }) => {
              const active = activeSection === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => selectSection(id)}
                  className={[
                    'flex w-full items-start gap-3 rounded-2xl px-3.5 py-3 text-left transition-colors',
                    active
                      ? 'bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:ring-emerald-900'
                      : 'text-stone-700 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800',
                  ].join(' ')}
                >
                  <Icon
                    className={[
                      'mt-0.5 h-5 w-5 shrink-0',
                      active ? 'text-emerald-700 dark:text-emerald-400' : 'text-stone-400',
                    ].join(' ')}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{label}</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-stone-500 dark:text-stone-400">
                      {description}
                    </p>
                  </div>
                </button>
              )
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t border-stone-200 pt-4 dark:border-stone-800">
          <div className="rounded-2xl bg-stone-50 p-3 text-xs dark:bg-stone-950">
            <p className="font-semibold text-stone-800 dark:text-stone-200">
              {profile?.full_name || user?.email || 'ผู้ดูแลระบบ'}
            </p>
            <p className="mt-0.5 text-stone-500 dark:text-stone-400">สิทธิ์: Admin</p>
          </div>
          <Link
            to="/"
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-stone-300 bg-white px-3 text-sm font-semibold text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            <ArrowLeft className="h-4 w-4" />
            กลับสู่หน้าเกษตรกร
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur dark:border-stone-800 dark:bg-stone-900/95">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <Link
                to="/"
                className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-2.5 text-xs font-semibold text-stone-700 hover:bg-stone-100 lg:hidden dark:border-stone-800 dark:bg-stone-950 dark:text-stone-200"
              >
                <ArrowLeft className="h-4 w-4" />
                หน้าหลัก
              </Link>
              <div className="min-w-0">
                <h1 className="truncate text-sm font-bold text-stone-900 sm:text-base dark:text-stone-100">
                  {ADMIN_SECTIONS.find((s) => s.id === activeSection)?.label}
                </h1>
                {!isSupabaseConfigured && (
                  <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                    โหมดสาธิต
                  </span>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <div
                className="flex items-center rounded-xl border border-stone-200 bg-stone-50 p-0.5 dark:border-stone-800 dark:bg-stone-950"
                role="group"
                aria-label="ขนาดตัวอักษร"
              >
                {FONT_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setFontScale(opt.value)}
                    className={[
                      'min-h-9 rounded-lg px-2 text-xs font-medium transition-colors',
                      fontScale === opt.value
                        ? 'bg-emerald-700 text-white'
                        : 'text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-white',
                    ].join(' ')}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'เปลี่ยนเป็นโหมดสว่าง' : 'เปลี่ยนเป็นโหมดมืด'}
                className="touch-target flex items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-200"
              >
                {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {/* Mobile Section Pills */}
          <div className="flex gap-1.5 overflow-x-auto border-t border-stone-100 px-4 py-2 lg:hidden dark:border-stone-800">
            {ADMIN_SECTIONS.map(({ id, label, icon: Icon }) => {
              const active = activeSection === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => selectSection(id)}
                  className={[
                    'inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold',
                    active
                      ? 'bg-emerald-700 text-white'
                      : 'border border-stone-200 bg-white text-stone-700 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-300',
                  ].join(' ')}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              )
            })}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
