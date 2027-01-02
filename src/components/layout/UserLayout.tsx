import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  LogIn,
  Moon,
  ShieldCheck,
  Sprout,
  Sun,
  User as UserIcon,
} from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { useTheme, type FontScalePreset } from '../../hooks/useTheme'
import { isSupabaseConfigured } from '../../lib/supabase'
import { useOverlay } from '../overlay/useOverlay'
import { BottomNav } from './BottomNav'
import { DESKTOP_EXTRA_MAIN_ITEMS, PRIMARY_NAV_ITEMS } from './navigationConfig'
import { QuickMenuOverlay } from './QuickMenuOverlay'

const FONT_OPTIONS: { value: FontScalePreset; label: string }[] = [
  { value: 'small', label: 'เล็ก' },
  { value: 'medium', label: 'กลาง' },
  { value: 'large', label: 'ใหญ่' },
]

const SIDEBAR_COLLAPSE_KEY = 'smart-farm-user-sidebar-collapsed'

function getInitialCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === 'true'
  } catch {
    return false
  }
}

// โครงหน้าหลักของเกษตรกร (User Workspace):
// - Desktop (>=1024px): Collapsible Sidebar ทางซ้ายแสดงเมนูหลัก + Drawer เครื่องมือรอง
// - Mobile (<1024px): Sticky Header + BottomNav + Bottom Sheet
export function UserLayout() {
  const { theme, fontScale, toggleTheme, setFontScale } = useTheme()
  const { user, profile, isAdmin } = useAuth()
  const { pathname } = useLocation()
  const { toggleOverlay, isOpen } = useOverlay()
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(getInitialCollapsed)

  const handleToggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev
      try {
        localStorage.setItem(SIDEBAR_COLLAPSE_KEY, String(next))
      } catch {
        // ข้ามเมื่อ localStorage ถูกปิด
      }
      return next
    })
  }

  const isWideRoute =
    pathname.startsWith('/docs') ||
    pathname.startsWith('/garden') ||
    pathname.startsWith('/analysis') ||
    pathname.startsWith('/plots') ||
    pathname.startsWith('/library')

  const sidebarItems = [...PRIMARY_NAV_ITEMS, ...DESKTOP_EXTRA_MAIN_ITEMS]

  return (
    <div className="min-h-dvh bg-stone-50/40 pb-24 lg:flex lg:pb-0 dark:bg-stone-950">
      {/* Desktop Collapsible Sidebar (แสดงบน >= 1024px) */}
      <aside
        aria-label="แถบนำทางหลักฝั่งซ้าย"
        className={[
          'hidden print:hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-stone-200 lg:bg-white lg:transition-[width] lg:duration-150 dark:lg:border-stone-800 dark:lg:bg-stone-900',
          sidebarCollapsed ? 'lg:w-20 lg:p-3' : 'lg:w-64 lg:p-4',
        ].join(' ')}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <Link
              to="/"
              className="flex min-w-0 items-center gap-2.5"
              aria-label="กลับหน้าแรก Smart Farm"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white">
                <Sprout className="h-5 w-5" />
              </span>
              {!sidebarCollapsed && (
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-stone-900 dark:text-stone-100">
                    Smart Farm
                  </p>
                  <p className="truncate text-[11px] text-stone-500 dark:text-stone-400">
                    GIS • Sentinel-2 • GeoAI
                  </p>
                </div>
              )}
            </Link>

            <button
              type="button"
              onClick={handleToggleSidebar}
              aria-label={sidebarCollapsed ? 'ขยายแถบเมนูซ้าย' : 'พับแถบเมนูซ้าย'}
              title={sidebarCollapsed ? 'ขยายแถบเมนู' : 'พับแถบเมนู'}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-stone-200 text-stone-500 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-400 dark:hover:bg-stone-800"
            >
              {sidebarCollapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
          </div>

          <nav aria-label="เมนูหลักฝั่งซ้าย" className="space-y-1">
            {sidebarItems.map((item) => {
              const Icon = item.icon
              const end = 'end' in item ? item.end : false
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={end}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    [
                      'flex min-h-[44px] items-center gap-3 rounded-2xl px-3 text-sm font-medium transition-colors',
                      sidebarCollapsed ? 'justify-center px-0' : '',
                      isActive
                        ? 'bg-emerald-50 font-semibold text-emerald-900 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:ring-emerald-900'
                        : 'text-stone-700 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800',
                    ].join(' ')
                  }
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                </NavLink>
              )
            })}

            <button
              type="button"
              aria-expanded={isOpen('quick-menu')}
              aria-haspopup="dialog"
              title={sidebarCollapsed ? 'เครื่องมือและเมนูทั้งหมด' : undefined}
              onClick={(e) =>
                toggleOverlay({
                  id: 'quick-menu',
                  surface: 'drawer',
                  triggerElement: e.currentTarget,
                })
              }
              className={[
                'flex min-h-[44px] w-full items-center gap-3 rounded-2xl px-3 text-sm font-medium transition-colors',
                sidebarCollapsed ? 'justify-center px-0' : '',
                isOpen('quick-menu')
                  ? 'bg-emerald-700 text-white'
                  : 'text-stone-700 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800',
              ].join(' ')}
            >
              <LayoutGrid className="h-5 w-5 shrink-0" />
              {!sidebarCollapsed && <span className="truncate">เครื่องมือทั้งหมด</span>}
            </button>
          </nav>
        </div>

        <div className="space-y-2 border-t border-stone-200 pt-3 dark:border-stone-800">
          {isAdmin && (
            <Link
              to="/admin"
              title={sidebarCollapsed ? 'Admin Workspace' : undefined}
              className={[
                'flex min-h-[42px] items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300',
                sidebarCollapsed ? 'justify-center px-0' : '',
              ].join(' ')}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              {!sidebarCollapsed && <span className="truncate">Admin Workspace</span>}
            </Link>
          )}

          <Link
            to="/auth"
            title={sidebarCollapsed ? (user ? 'โปรไฟล์ของฉัน' : 'เข้าสู่ระบบ') : undefined}
            className={[
              'flex min-h-[42px] items-center gap-2.5 rounded-2xl border border-stone-200 bg-stone-50 px-3 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-200',
              sidebarCollapsed ? 'justify-center px-0' : '',
            ].join(' ')}
          >
            {user ? (
              <UserIcon className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
            ) : (
              <LogIn className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
            )}
            {!sidebarCollapsed && (
              <span className="truncate">
                {user ? profile?.full_name || user.email : 'เข้าสู่ระบบ / สมัคร'}
              </span>
            )}
          </Link>
        </div>
      </aside>

      {/* Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header
          style={{ zIndex: 'var(--z-sticky-header)' }}
          className="sticky top-0 border-b border-stone-200 bg-white/95 backdrop-blur print:hidden dark:border-stone-800 dark:bg-stone-950/95"
        >
          <div
            className={[
              'mx-auto flex items-center justify-between gap-2 px-4 py-2.5',
              isWideRoute ? 'max-w-6xl' : 'max-w-3xl',
            ].join(' ')}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <Link
                to="/"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white lg:hidden"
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
                  <span className="text-[10px] leading-tight text-stone-500 sm:text-[11px] dark:text-stone-400">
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
                  className="hidden min-h-9 items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 sm:inline-flex lg:hidden dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  แอดมิน
                </Link>
              )}

              <button
                type="button"
                aria-expanded={isOpen('quick-menu')}
                aria-haspopup="dialog"
                onClick={(e) =>
                  toggleOverlay({
                    id: 'quick-menu',
                    surface: 'drawer',
                    triggerElement: e.currentTarget,
                  })
                }
                className="hidden min-h-9 items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-2.5 text-xs font-semibold text-stone-700 hover:bg-stone-100 lg:inline-flex dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
              >
                <LayoutGrid className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                เครื่องมือทั้งหมด
              </button>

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
            'mx-auto w-full px-4 py-4 print:max-w-none print:p-0',
            isWideRoute ? 'max-w-6xl' : 'max-w-3xl',
          ].join(' ')}
        >
          <Outlet />
        </main>
      </div>

      <QuickMenuOverlay />

      <div className="print:hidden">
        <BottomNav />
      </div>
    </div>
  )
}
