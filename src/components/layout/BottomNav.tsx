import { Home, MapPin, Menu, MessageCircle, Satellite } from 'lucide-react'
import { NavLink } from 'react-router-dom'

const NAV_ITEMS = [
  { to: '/', label: 'หน้าแรก', icon: Home },
  { to: '/garden', label: 'แปลง GIS', icon: MapPin },
  { to: '/analysis', label: 'วิเคราะห์', icon: Satellite },
  { to: '/chat', label: 'ผู้ช่วย AI', icon: MessageCircle },
  { to: '/more', label: 'เพิ่มเติม', icon: Menu },
] as const

// แถบเมนูหลักด้านล่างสำหรับมือถือ (5 เมนูมาตรฐาน)
export function BottomNav() {
  return (
    <nav
      aria-label="เมนูหลัก"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200 bg-white/95 backdrop-blur dark:border-stone-800 dark:bg-stone-950/95"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              [
                'touch-target flex flex-col items-center justify-center gap-0.5 py-2 text-xs font-medium transition-colors',
                isActive
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200',
              ].join(' ')
            }
          >
            <Icon className="h-5 w-5" />
            <span>{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
