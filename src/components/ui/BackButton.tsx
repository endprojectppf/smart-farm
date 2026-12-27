import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useOverlayOptional } from '../overlay/OverlayManager'
import { ConfirmDialog } from './FloatingWindow'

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

// ปุ่มย้อนกลับมาตรฐาน (ประสานงานกับ OverlayManager: ปิดหน้าต่างลอยก่อน -> ถอยขั้นย่อย -> ถามยืนยัน -> ย้อนหน้า)
export function BackButton({
  fallbackTo = '/',
  onStepBack,
  hasUnsavedChanges = false,
  confirmMessage = 'มีข้อมูลที่ยังไม่บันทึก ต้องการออกจากหน้านี้ใช่ไหม?',
  ariaLabel = 'ย้อนกลับไปหน้าก่อนหน้า',
}: BackButtonProps) {
  const navigate = useNavigate()
  const overlay = useOverlayOptional()
  const [askingConfirm, setAskingConfirm] = useState(false)

  const performBack = () => {
    setAskingConfirm(false)
    overlay?.closeAllOverlays({ skipHistoryBack: true })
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
    if (askingConfirm) {
      setAskingConfirm(false)
      return
    }
    if (overlay && overlay.dismissTopOverlay()) {
      return
    }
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
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label={ariaLabel}
        className="touch-target inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-stone-200 bg-white px-4 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
      >
        <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>ย้อนกลับ</span>
      </button>

      <ConfirmDialog
        open={askingConfirm}
        title="ยืนยันการออกจากหน้า"
        description={confirmMessage}
        cancelLabel="อยู่หน้านี้ต่อ"
        confirmLabel="ยืนยันออก"
        tone="warning"
        onCancel={() => setAskingConfirm(false)}
        onConfirm={performBack}
      />
    </>
  )
}
