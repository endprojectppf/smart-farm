import { LogIn, ShieldCheck, User as UserIcon } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { useOverlay } from '../overlay/OverlayManager'
import { FloatingDrawer, MobileBottomSheet } from '../ui/FloatingWindow'
import { SECONDARY_TOOL_ITEMS, SYSTEM_NAV_ITEMS } from './navigationConfig'

// เมนูด่วนรวมเครื่องมือเสริม (แสดงเป็น Bottom Sheet บนมือถือ และ Floating Drawer บน Desktop)
export function QuickMenuOverlay() {
  const { isOpen, closeOverlay } = useOverlay()
  const { user, profile, isAdmin } = useAuth()
  const { pathname } = useLocation()
  const open = isOpen('quick-menu')

  const isDesktopViewport =
    typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches

  const handleNavigateLink = (targetPath: string) => {
    const cleanTarget = targetPath.split('?')[0]
    closeOverlay('quick-menu', { skipHistoryBack: pathname !== cleanTarget })
  }

  const content = (
    <div className="space-y-4">
      <Link
        to="/auth"
        onClick={() => handleNavigateLink('/auth')}
        className="touch-target flex items-center justify-between rounded-2xl border border-stone-200 bg-stone-50 px-3.5 py-3 text-sm font-medium text-stone-800 transition-colors hover:bg-emerald-50 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-100 dark:hover:bg-emerald-950/40"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          {user ? (
            <UserIcon className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
          ) : (
            <LogIn className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
          )}
          <span className="truncate">
            {user ? profile?.full_name || user.email : 'เข้าสู่ระบบ / สมัครสมาชิก'}
          </span>
        </span>
        <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          {user ? 'บัญชีของฉัน' : 'เข้าสู่ระบบ'}
        </span>
      </Link>

      {isAdmin && (
        <Link
          to="/admin"
          onClick={() => handleNavigateLink('/admin')}
          className="touch-target flex items-center justify-between rounded-2xl border border-emerald-300 bg-emerald-50 px-3.5 py-3 text-sm font-semibold text-emerald-900 transition-colors hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
        >
          <span className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <span>Admin Workspace</span>
          </span>
          <span className="rounded-full bg-emerald-700 px-2.5 py-0.5 text-[11px] font-semibold text-white">
            เปิดจัดการ
          </span>
        </Link>
      )}

      <div className="space-y-1.5">
        <p className="px-1 text-xs font-bold text-stone-500 dark:text-stone-400">
          เครื่องมือและข้อมูลเกษตร
        </p>
        <div className="grid grid-cols-1 gap-1.5">
          {SECONDARY_TOOL_ITEMS.map(({ to, label, icon: Icon, badge }) => {
            const active = pathname === to || pathname.startsWith(`${to}/`)
            return (
              <Link
                key={to}
                to={to}
                onClick={() => handleNavigateLink(to)}
                className={[
                  'touch-target flex items-center justify-between rounded-2xl border px-3.5 py-2.5 text-sm font-medium transition-colors',
                  active
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                    : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-50 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-100 dark:hover:bg-stone-800',
                ].join(' ')}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                  <span>{label}</span>
                </span>
                <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                  {badge}
                </span>
              </Link>
            )
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <p className="px-1 text-xs font-bold text-stone-500 dark:text-stone-400">ระบบและคู่มือ</p>
        <div className="grid grid-cols-1 gap-1.5">
          {SYSTEM_NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              onClick={() => handleNavigateLink(to)}
              className="touch-target flex items-center justify-between rounded-2xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm font-medium text-stone-800 transition-colors hover:bg-stone-50 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-100 dark:hover:bg-stone-800"
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                <span>{label}</span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )

  if (isDesktopViewport) {
    return (
      <FloatingDrawer
        open={open}
        title="เมนูเครื่องมือทั้งหมด"
        subtitle="เครื่องมือสนับสนุนเกษตรกร การตั้งค่า และคู่มือ"
        side="right"
        onClose={() => closeOverlay('quick-menu')}
      >
        {content}
      </FloatingDrawer>
    )
  }

  return (
    <MobileBottomSheet
      open={open}
      title="เมนูและเครื่องมือเพิ่มเติม"
      subtitle="เลือกเครื่องมือหรือหน้าตั้งค่าที่ต้องการ (ปัดลงหรือกด Escape เพื่อปิด)"
      onClose={() => closeOverlay('quick-menu')}
    >
      {content}
    </MobileBottomSheet>
  )
}
