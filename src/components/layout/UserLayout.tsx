import { Moon, ShieldCheck, Sprout, Sun } from 'lucide-react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { useTheme, type FontScalePreset } from '../../hooks/useTheme'
import { isSupabaseConfigured } from '../../lib/supabase'
import { BottomNav } from './BottomNav'

const FONT_OPTIONS: { value: FontScalePreset; label: string }[] = [
  { value: 'small', label: 'เล็ก' },
  { value: 'medium', label: 'กลาง' },
  { value: 'large', label: 'ใหญ่' },
]

// โครงหน้าหลักของเกษตรกร (User Workspace): รองรับทั้งมือถือและหน้าจอกว้างสำหรับ GIS/เอกสาร
export function UserLayout() {
  const { theme, fontScale, toggleTheme, setFontScale } = useTheme()
  const { isAdmin } = useAuth()
  const { pathname } = useLocation()
  const isWideRoute =
    pathname.startsWith('/docs') ||
    pathname.startsWith('/garden') ||
    pathname.startsWith('/analysis') ||
    pathname.startsWith('/plots')

  return (
    <div className="min-h-dvh pb-24 print:pb-0">
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/90 backdrop-blur print:hidden dark:border-stone-800 dark:bg-stone-950/90">
        <div
          className={[
            'mx-auto flex items-center justify-between gap-2 px-4 py-2.5',
            isWideRoute ? 'max-w-5xl' : 'max-w-lg',
          ].join(' ')}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              to="/"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white"
              aria-label="กลับหน้าแรก Smart Farm"
            >
              <Sprout className="h-5 w-5" />
            </Link>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold leading-tight text-stone-900 sm:text-base dark:text-stone-100">
                <span className="sm:hidden">Smart Farm</span>
                <span className="hidden sm:inline">Smart Farm Intelligence</span>
              </h1>
              <div className="flex items-center gap-1.5">
                <span className="truncate text-[11px] text-stone-500 dark:text-stone-400">
                  GIS • ดาวเทียม • เกษตรภาคใต้
                </span>
                {!isSupabaseConfigured && (
                  <span className="inline-block shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                    โหมดสาธิต
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {isAdmin && (
              <Link
                to="/admin"
                className="hidden min-h-9 items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 sm:inline-flex dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                แอดมิน
              </Link>
            )}

            <div
              className="flex items-center rounded-xl border border-stone-200 bg-stone-50 p-0.5 dark:border-stone-800 dark:bg-stone-900"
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
              className="touch-target flex items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
            >
              {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </header>

      <main
        className={[
          'mx-auto px-4 py-4 print:max-w-none print:p-0',
          isWideRoute ? 'max-w-5xl' : 'max-w-lg',
        ].join(' ')}
      >
        <Outlet />
      </main>

      <div className="print:hidden">
        <BottomNav />
      </div>
    </div>
  )
}
