import { LogIn, ShieldCheck, User as UserIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../features/auth/hooks/useAuth'
import {
  PRIMARY_NAV_ITEMS,
  SECONDARY_TOOL_ITEMS,
  SYSTEM_NAV_ITEMS,
} from '../layout/navigationConfig'
import { BackButton } from './BackButton'

const CORE_LINKS = [
  ...PRIMARY_NAV_ITEMS.filter((item) => item.to === '/garden' || item.to === '/analysis').map(
    (item) => ({ to: item.to, label: item.label, icon: item.icon, badge: 'หลัก' }),
  ),
  ...SECONDARY_TOOL_ITEMS.filter((item) => item.to === '/library' || item.to === '/weather').map(
    (item) => ({ to: item.to, label: item.label, icon: item.icon, badge: 'พร้อมใช้งาน' }),
  ),
]

const UTILITY_LINKS = SECONDARY_TOOL_ITEMS.filter(
  (item) => item.to === '/calculator' || item.to === '/ledger' || item.to === '/planner',
)

// หน้าเมนูเพิ่มเติม จัดหมวดหมู่ตามโครงสร้าง Platform ใหม่ (เครื่องมือหลัก / เครื่องมือรอง / ระบบ & Admin)
export function MorePage() {
  const { user, profile, isAdmin } = useAuth()

  return (
    <section className="space-y-4">
      <BackButton fallbackTo="/" />
      <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">เมนูเพิ่มเติม</h2>

      <Link
        to="/auth"
        className="touch-target flex items-center justify-between rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm font-medium text-stone-800 shadow-sm transition-colors hover:bg-emerald-50 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-100 dark:hover:bg-emerald-950/40"
      >
        <span className="flex items-center gap-3">
          {user ? (
            <UserIcon className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
          ) : (
            <LogIn className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
          )}
          <span>
            {user ? `โปรไฟล์ (${profile?.full_name || user.email})` : 'เข้าสู่ระบบ / สมัครสมาชิก'}
          </span>
        </span>
        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          {user ? 'เข้าสู่ระบบแล้ว' : 'บัญชีผู้ใช้'}
        </span>
      </Link>

      {isAdmin && (
        <Link
          to="/admin"
          className="touch-target flex items-center justify-between rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-3.5 text-sm font-semibold text-emerald-900 shadow-sm transition-colors hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
        >
          <span className="flex items-center gap-3">
            <ShieldCheck className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
            <span>Admin Workspace (วิเคราะห์ระบบ & อนุมัติ)</span>
          </span>
          <span className="rounded-full bg-emerald-700 px-2.5 py-0.5 text-xs font-semibold text-white">
            เปิด Workspace
          </span>
        </Link>
      )}

      <div className="space-y-2">
        <p className="px-1 text-xs font-semibold text-stone-500 dark:text-stone-400">
          จัดการแปลงและองค์ความรู้
        </p>
        <div className="grid grid-cols-1 gap-2">
          {CORE_LINKS.map(({ to, label, icon: Icon, badge }) => (
            <Link
              key={to}
              to={to}
              className="touch-target flex items-center justify-between rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm font-medium text-stone-800 shadow-sm transition-colors hover:bg-emerald-50 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-100 dark:hover:bg-emerald-950/40"
            >
              <span className="flex items-center gap-3">
                <Icon className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                <span>{label}</span>
              </span>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                {badge}
              </span>
            </Link>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <p className="px-1 text-xs font-semibold text-stone-500 dark:text-stone-400">
          เครื่องมือสนับสนุนเกษตรกร
        </p>
        <div className="grid grid-cols-1 gap-2">
          {UTILITY_LINKS.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="touch-target flex items-center justify-between rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm font-medium text-stone-800 shadow-sm transition-colors hover:bg-emerald-50 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-100 dark:hover:bg-emerald-950/40"
            >
              <span className="flex items-center gap-3">
                <Icon className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                <span>{label}</span>
              </span>
              <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                เครื่องมือเสริม
              </span>
            </Link>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <p className="px-1 text-xs font-semibold text-stone-500 dark:text-stone-400">
          ระบบและเอกสาร
        </p>
        <div className="grid grid-cols-1 gap-2">
          {SYSTEM_NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="touch-target flex items-center justify-between rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm font-medium text-stone-800 shadow-sm transition-colors hover:bg-emerald-50 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-100 dark:hover:bg-emerald-950/40"
            >
              <span className="flex items-center gap-3">
                <Icon className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                <span>{label}</span>
              </span>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                พร้อมใช้งาน
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
