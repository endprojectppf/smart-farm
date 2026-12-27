import { Menu } from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { useOverlay } from '../overlay/OverlayManager'
import { PRIMARY_NAV_ITEMS } from './navigationConfig'

// แถบเมนูหลักด้านล่างสำหรับมือถือ (ซ่อนบนจอ Desktop >= 1024px ที่ใช้ Collapsible Sidebar)
export function BottomNav() {
  const { isOpen, toggleOverlay, closeAllOverlays } = useOverlay()
  const { pathname } = useLocation()
  const menuSheetOpen = isOpen('quick-menu') || pathname === '/more'

  return (
    <nav
      aria-label="เมนูหลัก"
      style={{ zIndex: 'var(--z-bottom-nav)' }}
      className="fixed inset-x-0 bottom-0 border-t border-stone-200 bg-white/95 backdrop-blur lg:hidden dark:border-stone-800 dark:bg-stone-950/95"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {PRIMARY_NAV_ITEMS.map(({ to, mobileLabel, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => closeAllOverlays({ skipHistoryBack: pathname !== to })}
            className={({ isActive }) =>
              [
                'touch-target flex flex-col items-center justify-center gap-0.5 py-2 text-xs font-medium transition-colors',
                isActive && !menuSheetOpen
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200',
              ].join(' ')
            }
          >
            <Icon className="h-5 w-5" />
            <span>{mobileLabel}</span>
          </NavLink>
        ))}

        <button
          type="button"
          aria-expanded={isOpen('quick-menu')}
          aria-haspopup="dialog"
          aria-label="เปิดเมนูเครื่องมือเพิ่มเติม"
          onClick={(e) =>
            toggleOverlay({
              id: 'quick-menu',
              surface: 'bottom-sheet',
              triggerElement: e.currentTarget,
            })
          }
          className={[
            'touch-target flex flex-col items-center justify-center gap-0.5 py-2 text-xs font-medium transition-colors',
            menuSheetOpen
              ? 'text-emerald-700 dark:text-emerald-400'
              : 'text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200',
          ].join(' ')}
        >
          <Menu className="h-5 w-5" />
          <span>เพิ่มเติม</span>
        </button>
      </div>
    </nav>
  )
}
