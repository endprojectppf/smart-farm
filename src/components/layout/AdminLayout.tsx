import {
  Activity,
  ArrowLeft,
  BarChart3,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Moon,
  Satellite,
  ShieldCheck,
  Sun,
} from 'lucide-react'
import { useState } from 'react'
import { Link, Outlet, useSearchParams } from 'react-router-dom'
import { parseAdminSection, type AdminSection } from '../../features/admin/types'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { useTheme, type FontScalePreset } from '../../hooks/useTheme'
import { isSupabaseConfigured } from '../../lib/supabase'
import { useOverlayOptional } from '../overlay/OverlayManager'

const ADMIN_GROUPS: Array<{
  groupId: string
  groupLabel: string
  items: Array<{
    id: AdminSection
    label: string
    description: string
    icon: typeof BarChart3
  }>
}> = [
  {
    groupId: 'analytics',
    groupLabel: 'Analytics',
    items: [
      {
        id: 'analytics',
        label: 'ภาพรวม & สถิติ',
        description: 'ผู้ใช้งานจริง, แปลง GIS และการใช้งานระบบ',
        icon: BarChart3,
      },
    ],
  },
  {
    groupId: 'management',
    groupLabel: 'Management',
    items: [
      {
        id: 'approvals',
        label: 'คิวอนุมัติ & คลังข้อมูล',
        description: 'ตรวจอนุมัติข้อมูลพืช สายพันธุ์ และประวัติตรวจ',
        icon: ClipboardCheck,
      },
    ],
  },
  {
    groupId: 'satellite_geoai',
    groupLabel: 'Satellite & GeoAI',
    items: [
      {
        id: 'satellite',
        label: 'ดาวเทียม & Ground-Truth QC',
        description: 'ติดตาม Sentinel-2, GeoAI และตรวจคุณภาพภาคสนาม',
        icon: Satellite,
      },
    ],
  },
  {
    groupId: 'system',
    groupLabel: 'System',
    items: [
      {
        id: 'health',
        label: 'สุขภาพระบบ',
        description: 'PostGIS, Edge Functions, API Latency และ Error',
        icon: Activity,
      },
    ],
  },
]

const ADMIN_SECTIONS = ADMIN_GROUPS.flatMap((g) => g.items)

const FONT_OPTIONS: { value: FontScalePreset; label: string }[] = [
  { value: 'small', label: 'เล็ก' },
  { value: 'medium', label: 'กลาง' },
  { value: 'large', label: 'ใหญ่' },
]

// โครงหน้า Admin Workspace แยกออกจากฝั่งผู้ใช้ทั่วไป (Collapsible Sidebar + Grouped Submenus)
export function AdminLayout() {
  const { theme, fontScale, toggleTheme, setFontScale } = useTheme()
  const { user, profile } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const overlay = useOverlayOptional()
  const activeSection = parseAdminSection(searchParams.get('section'))
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({})

  const selectSection = (section: AdminSection) => {
    overlay?.closeAllOverlays({ skipHistoryBack: true })
    const next = new URLSearchParams(searchParams)
    next.set('section', section)
    setSearchParams(next, { replace: true })
  }

  const toggleGroup = (groupId: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }))
  }

  return (
    <div className="min-h-dvh bg-stone-50 lg:flex dark:bg-stone-950">
      {/* Desktop Collapsible Grouped Sidebar */}
      <aside
        aria-label="แถบเมนูผู้ดูแลระบบ"
        className={[
          'hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-stone-200 lg:bg-white lg:transition-[width] lg:duration-150 dark:lg:border-stone-800 dark:lg:bg-stone-900',
          sidebarCollapsed ? 'lg:w-20 lg:p-3' : 'lg:w-72 lg:p-4',
        ].join(' ')}
      >
        <div className="space-y-4 overflow-y-auto pr-0.5">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white">
                <ShieldCheck className="h-5 w-5" />
              </span>
              {!sidebarCollapsed && (
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-stone-900 dark:text-stone-100">
                    Admin Workspace
                  </p>
                  <p className="truncate text-xs text-stone-500 dark:text-stone-400">
                    Smart Farm Intelligence
                  </p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              aria-label={sidebarCollapsed ? 'ขยายแถบแอดมิน' : 'พับแถบแอดมิน'}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-stone-200 text-stone-500 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-400 dark:hover:bg-stone-800"
            >
              {sidebarCollapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
          </div>

          <nav aria-label="เมนูผู้ดูแลระบบ" className="space-y-3">
            {ADMIN_GROUPS.map((group) => {
              const isGroupCollapsed = Boolean(collapsedGroups[group.groupId])
              return (
                <div key={group.groupId} className="space-y-1">
                  {!sidebarCollapsed && (
                    <button
                      type="button"
                      onClick={() => toggleGroup(group.groupId)}
                      aria-expanded={!isGroupCollapsed}
                      className="flex w-full items-center justify-between px-2 py-1 text-[11px] font-bold tracking-wider text-stone-400 uppercase hover:text-stone-700 dark:hover:text-stone-200"
                    >
                      <span>{group.groupLabel}</span>
                      <ChevronDown
                        className={[
                          'h-3.5 w-3.5 transition-transform duration-150',
                          isGroupCollapsed ? '-rotate-90' : '',
                        ].join(' ')}
                      />
                    </button>
                  )}

                  {(!isGroupCollapsed || sidebarCollapsed) && (
                    <div className="space-y-1">
                      {group.items.map(({ id, label, description, icon: Icon }) => {
                        const active = activeSection === id
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => selectSection(id)}
                            title={sidebarCollapsed ? label : undefined}
                            className={[
                              'flex min-h-[44px] w-full items-start gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors',
                              sidebarCollapsed ? 'items-center justify-center px-0' : '',
                              active
                                ? 'bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:ring-emerald-900'
                                : 'text-stone-700 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800',
                            ].join(' ')}
                          >
                            <Icon
                              className={[
                                'mt-0.5 h-5 w-5 shrink-0',
                                sidebarCollapsed ? 'mt-0' : '',
                                active ? 'text-emerald-700 dark:text-emerald-400' : 'text-stone-400',
                              ].join(' ')}
                            />
                            {!sidebarCollapsed && (
                              <div className="min-w-0">
                                <p className="text-sm font-semibold">{label}</p>
                                <p className="mt-0.5 text-[11px] leading-snug text-stone-500 dark:text-stone-400">
                                  {description}
                                </p>
                              </div>
                            )}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t border-stone-200 pt-4 dark:border-stone-800">
          {!sidebarCollapsed && (
            <div className="rounded-2xl bg-stone-50 p-3 text-xs dark:bg-stone-950">
              <p className="truncate font-semibold text-stone-800 dark:text-stone-200">
                {profile?.full_name || user?.email || 'ผู้ดูแลระบบ'}
              </p>
              <p className="mt-0.5 text-stone-500 dark:text-stone-400">สิทธิ์: Admin</p>
            </div>
          )}
          <Link
            to="/"
            title={sidebarCollapsed ? 'กลับสู่หน้าเกษตรกร' : undefined}
            className={[
              'flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-stone-300 bg-white px-3 text-sm font-semibold text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-200 dark:hover:bg-stone-800',
              sidebarCollapsed ? 'px-0' : '',
            ].join(' ')}
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span>กลับสู่หน้าเกษตรกร</span>}
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header
          style={{ zIndex: 'var(--z-sticky-header)' }}
          className="sticky top-0 border-b border-stone-200 bg-white/95 backdrop-blur dark:border-stone-800 dark:bg-stone-900/95"
        >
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
