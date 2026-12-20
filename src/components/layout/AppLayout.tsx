import { Moon, Sprout, Sun } from 'lucide-react'
import { Outlet, useLocation } from 'react-router-dom'
import { useTheme, type FontScalePreset } from '../../hooks/useTheme'
import { isSupabaseConfigured } from '../../lib/supabase'
import { Mascot } from '../mascot/Mascot'
import { BottomNav } from './BottomNav'

const FONT_OPTIONS: { value: FontScalePreset; label: string }[] = [
  { value: 'small', label: 'เล็ก' },
  { value: 'medium', label: 'กลาง' },
  { value: 'large', label: 'ใหญ่' },
]

// โครงหน้าหลักของแอป: ส่วนหัว + เนื้อหา + Mascot + Bottom Navigation
export function AppLayout() {
  const { theme, fontScale, toggleTheme, setFontScale } = useTheme()
  const { pathname } = useLocation()
  const isDocsRoute = pathname.startsWith('/docs')

  return (
    <div className="min-h-dvh pb-24 print:pb-0">
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/90 backdrop-blur print:hidden dark:border-stone-800 dark:bg-stone-950/90">
        <div
          className={[
            'mx-auto flex items-center justify-between gap-2 px-4 py-2.5',
            isDocsRoute ? 'max-w-5xl' : 'max-w-lg',
          ].join(' ')}
        >
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-700 text-white">
              <Sprout className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-base font-bold leading-tight text-stone-900 dark:text-stone-100">
                ผู้ช่วยประจำสวน
              </h1>
              {!isSupabaseConfigured && (
                <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                  โหมดสาธิต
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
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
          isDocsRoute ? 'max-w-5xl' : 'max-w-lg',
        ].join(' ')}
      >
        <Outlet />
      </main>

      <div className="print:hidden">
        <Mascot />
        <BottomNav />
      </div>
    </div>
  )
}
