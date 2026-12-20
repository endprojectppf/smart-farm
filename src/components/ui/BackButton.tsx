import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

interface BackButtonProps {
  /** เส้นทางปลายทางกรณีเปิดลิงก์ตรงและไม่มีประวัติเบราว์เซอร์ */
  fallbackTo?: string
  /** ถ้าหน้ามีขั้นตอนย่อยเปิดอยู่ ให้คืน true เพื่อถอยขั้นแทนการออกจากหน้า */
  onStepBack?: () => boolean
  /** แจ้งเตือนว่ามีข้อมูลที่ยังไม่บันทึก เพื่อถามยืนยันก่อนออก */
  hasUnsavedChanges?: boolean
  confirmMessage?: string
  ariaLabel?: string
}

// ปุ่มย้อนกลับมาตรฐาน (มุมบนซ้ายของเนื้อหา ขนาดแตะ >= 44px รองรับคีย์บอร์ด Tab/Enter)
export function BackButton({
  fallbackTo = '/',
  onStepBack,
  hasUnsavedChanges = false,
  confirmMessage = 'มีข้อมูลที่ยังไม่บันทึก ต้องการออกจากหน้านี้ใช่ไหม?',
  ariaLabel = 'ย้อนกลับไปหน้าก่อนหน้า',
}: BackButtonProps) {
  const navigate = useNavigate()
  const [askingConfirm, setAskingConfirm] = useState(false)

  const performBack = () => {
    const historyIdx =
      typeof window !== 'undefined' &&
      window.history.state &&
      typeof (window.history.state as { idx?: unknown }).idx === 'number'
        ? (window.history.state as { idx: number }).idx
        : 0

    if (historyIdx > 0) {
      navigate(-1)
    } else {
      navigate(fallbackTo, { replace: true })
    }
  }

  const handleClick = () => {
    if (onStepBack && onStepBack()) {
      return
    }
    if (hasUnsavedChanges) {
      setAskingConfirm(true)
      return
    }
    performBack()
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handleClick}
        aria-label={ariaLabel}
        className="touch-target inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-stone-200 bg-white px-4 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
      >
        <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>ย้อนกลับ</span>
      </button>

      {askingConfirm && (
        <div
          role="alertdialog"
          aria-label="ยืนยันการออกจากหน้า"
          className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-900/60 dark:bg-amber-950/40"
        >
          <p className="text-xs font-medium text-amber-900 dark:text-amber-200">
            {confirmMessage}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setAskingConfirm(false)}
              className="min-h-[44px] flex-1 rounded-xl border border-stone-300 bg-white text-xs font-semibold text-stone-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
            >
              อยู่หน้านี้ต่อ
            </button>
            <button
              type="button"
              onClick={performBack}
              className="min-h-[44px] flex-1 rounded-xl bg-amber-600 text-xs font-semibold text-white hover:bg-amber-700"
            >
              ยืนยันออก
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
