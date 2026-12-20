import {
  Calculator,
  CalendarRange,
  CloudSun,
  FileText,
  LogIn,
  Settings,
  ShieldCheck,
  Sprout,
  User as UserIcon,
  Wallet,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { BackButton } from './BackButton'

const MORE_LINKS = [
  { to: '/garden', label: 'สวนของฉัน', icon: Sprout, ready: true },
  { to: '/weather', label: 'พยากรณ์อากาศ', icon: CloudSun, ready: true },
  { to: '/calculator', label: 'เครื่องคำนวณ', icon: Calculator, ready: true },
  { to: '/ledger', label: 'บัญชีครัวเรือน', icon: Wallet, ready: true },
  { to: '/planner', label: 'วางแผนทำไร่', icon: CalendarRange, ready: true },
  { to: '/settings', label: 'ตั้งค่า', icon: Settings, ready: true },
  { to: '/docs', label: 'เอกสารระบบ (/docs)', icon: FileText, ready: true },
] as const

// หน้าเมนูเพิ่มเติมสำหรับเชื่อมไปยังฟีเจอร์ย่อยทั้งหมด
export function MorePage() {
  const { user, profile, isAdmin } = useAuth()

  return (
    <section className="space-y-3">
      <BackButton fallbackTo="/" />
      <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">เมนูเพิ่มเติม</h2>
      <div className="grid grid-cols-1 gap-2">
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
              {user
                ? `โปรไฟล์ (${profile?.full_name || user.email})`
                : 'เข้าสู่ระบบ / สมัครสมาชิก'}
            </span>
          </span>
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
            {user ? 'เข้าสู่ระบบแล้ว' : 'พร้อมใช้งาน'}
          </span>
        </Link>

        {MORE_LINKS.map(({ to, label, icon: Icon, ready }) => (
          <Link
            key={to}
            to={to}
            className="touch-target flex items-center justify-between rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm font-medium text-stone-800 shadow-sm transition-colors hover:bg-emerald-50 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-100 dark:hover:bg-emerald-950/40"
          >
            <span className="flex items-center gap-3">
              <Icon className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
              <span>{label}</span>
            </span>
            <span
              className={
                ready
                  ? 'rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                  : 'rounded-full bg-stone-100 px-2.5 py-0.5 text-xs text-stone-500 dark:bg-stone-800 dark:text-stone-400'
              }
            >
              {ready ? 'พร้อมใช้งาน' : 'กำลังพัฒนา'}
            </span>
          </Link>
        ))}

        {isAdmin && (
          <Link
            to="/admin"
            className="touch-target flex items-center justify-between rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm font-medium text-stone-800 shadow-sm transition-colors hover:bg-emerald-50 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-100 dark:hover:bg-emerald-950/40"
          >
            <span className="flex items-center gap-3">
              <ShieldCheck className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
              <span>ระบบจัดการแอดมิน</span>
            </span>
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              พร้อมใช้งาน
            </span>
          </Link>
        )}
      </div>
    </section>
  )
}
