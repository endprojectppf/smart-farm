import { Sprout } from 'lucide-react'

// Component Mascot แบบ placeholder (เว้นพื้นที่มุมขวาล่างเหนือ Bottom Navigation)
export function Mascot() {
  return (
    <div
      className="pointer-events-none fixed right-4 bottom-20 z-30 flex items-center gap-2"
      aria-label="ผู้ช่วยมาสคอต (กำลังพัฒนา)"
    >
      <div className="pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full border-2 border-emerald-600/30 bg-emerald-50 text-emerald-700 shadow-md dark:border-emerald-400/30 dark:bg-emerald-950/90 dark:text-emerald-300">
        <Sprout className="h-6 w-6" />
      </div>
    </div>
  )
}
