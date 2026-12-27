import { X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'

interface FloatingModalProps {
  open: boolean
  title: string
  subtitle?: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  maxWidthClass?: string
  zLevel?: 'modal' | 'confirm'
  headerLeading?: ReactNode
  headerActions?: ReactNode
}

// มาตรฐาน Modal กลาง: รองรับ Backdrop Click, Scroll Internal, Focus Entry, ขนาดมือถือ-เดสก์ท็อป
export function FloatingModal({
  open,
  title,
  subtitle,
  onClose,
  children,
  footer,
  maxWidthClass = 'max-w-2xl',
  zLevel = 'modal',
  headerLeading,
  headerActions,
}: FloatingModalProps) {
  const panelRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    const raf = requestAnimationFrame(() => {
      panelRef.current?.focus()
    })
    return () => cancelAnimationFrame(raf)
  }, [open, title])

  if (!open) return null

  const zStyle = zLevel === 'confirm' ? { zIndex: 'var(--z-confirm)' } : { zIndex: 'var(--z-modal)' }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-sf-floating-surface="true"
      style={zStyle}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className="sf-fade-in fixed inset-0 flex items-end justify-center bg-black/50 p-0 backdrop-blur-[1px] sm:items-center sm:p-4 print:hidden"
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`sf-scale-in flex max-h-[92dvh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl outline-none sm:rounded-3xl dark:border dark:border-stone-800 dark:bg-stone-900`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-stone-200 px-4 py-3 dark:border-stone-800">
          <div className="flex min-w-0 items-center gap-2">
            {headerLeading}
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold text-stone-900 sm:text-base dark:text-stone-100">
                {title}
              </h3>
              {subtitle && (
                <p className="truncate text-[11px] text-stone-500 dark:text-stone-400">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {headerActions}
            <button
              type="button"
              onClick={onClose}
              aria-label={`ปิด ${title}`}
              className="touch-target flex items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 hover:text-stone-800 focus-visible:outline-2 focus-visible:outline-emerald-600 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">{children}</div>

        {footer && (
          <div className="border-t border-stone-200 bg-stone-50 px-4 py-3 dark:border-stone-800 dark:bg-stone-950">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}

interface FloatingDrawerProps {
  open: boolean
  title: string
  subtitle?: string
  onClose: () => void
  children: ReactNode
  side?: 'right' | 'left'
  widthClass?: string
}

// มาตรฐาน Side Drawer (Desktop) / Bottom Sheet (Mobile) สำหรับ Contextual Tools และ Navigation
export function FloatingDrawer({
  open,
  title,
  subtitle,
  onClose,
  children,
  side = 'right',
  widthClass = 'sm:max-w-md',
}: FloatingDrawerProps) {
  const panelRef = useRef<HTMLDivElement | null>(null)
  const [dragY, setDragY] = useState(0)
  const touchStartY = useRef<number | null>(null)

  useEffect(() => {
    if (!open) return
    const raf = requestAnimationFrame(() => {
      panelRef.current?.focus()
    })
    return () => cancelAnimationFrame(raf)
  }, [open, title])

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-sf-floating-surface="true"
      style={{ zIndex: 'var(--z-drawer)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className={[
        'sf-fade-in fixed inset-0 flex items-end bg-black/45 backdrop-blur-[1px] sm:items-stretch print:hidden',
        side === 'right' ? 'sm:justify-end' : 'sm:justify-start',
      ].join(' ')}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        style={dragY > 0 ? { transform: `translateY(${dragY}px)` } : undefined}
        onTouchStart={(e) => {
          touchStartY.current = e.touches[0]?.clientY ?? null
        }}
        onTouchMove={(e) => {
          if (touchStartY.current == null) return
          const dy = (e.touches[0]?.clientY ?? 0) - touchStartY.current
          if (dy > 0) setDragY(Math.min(dy, 180))
        }}
        onTouchEnd={() => {
          if (dragY > 72) {
            setDragY(0)
            touchStartY.current = null
            onClose()
            return
          }
          setDragY(0)
          touchStartY.current = null
        }}
        className={[
          'sf-sheet-in flex max-h-[85dvh] w-full flex-col overflow-hidden bg-white shadow-2xl outline-none transition-transform duration-150 sm:max-h-dvh sm:h-dvh dark:border-stone-800 dark:bg-stone-900',
          widthClass,
          side === 'right'
            ? 'rounded-t-3xl sm:rounded-none sm:border-l'
            : 'rounded-t-3xl sm:rounded-none sm:border-r',
        ].join(' ')}
      >
        {/* แถบจับสำหรับปัดลงปิดบนมือถือ */}
        <div className="flex justify-center pt-2 pb-1 sm:hidden" aria-hidden="true">
          <span className="h-1.5 w-12 rounded-full bg-stone-300 dark:bg-stone-700" />
        </div>

        <div className="flex items-center justify-between gap-2 border-b border-stone-200 px-4 py-3 dark:border-stone-800">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-stone-900 dark:text-stone-100">
              {title}
            </h3>
            {subtitle && (
              <p className="truncate text-[11px] text-stone-500 dark:text-stone-400">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`ปิด ${title}`}
            className="touch-target flex items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 hover:text-stone-800 focus-visible:outline-2 focus-visible:outline-emerald-600 dark:text-stone-400 dark:hover:bg-stone-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
      </div>
    </div>
  )
}

interface MobileBottomSheetProps {
  open: boolean
  title: string
  subtitle?: string
  onClose: () => void
  children: ReactNode
}

// มาตรฐาน Mobile Bottom Sheet สำหรับเมนูลัดและเครื่องมือมือถือ (รองรับปัดลงปิด + ปุ่มปิด 44px)
export function MobileBottomSheet({
  open,
  title,
  subtitle,
  onClose,
  children,
}: MobileBottomSheetProps) {
  const sheetRef = useRef<HTMLDivElement | null>(null)
  const [dragY, setDragY] = useState(0)
  const touchStartY = useRef<number | null>(null)

  useEffect(() => {
    if (!open) return
    const raf = requestAnimationFrame(() => {
      sheetRef.current?.focus()
    })
    return () => cancelAnimationFrame(raf)
  }, [open, title])

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-sf-floating-surface="true"
      style={{ zIndex: 'var(--z-sheet)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className="sf-fade-in fixed inset-0 flex items-end justify-center bg-black/45 backdrop-blur-[1px] sm:items-center sm:p-4 print:hidden"
    >
      <div
        ref={sheetRef}
        tabIndex={-1}
        style={dragY > 0 ? { transform: `translateY(${dragY}px)` } : undefined}
        onTouchStart={(e) => {
          touchStartY.current = e.touches[0]?.clientY ?? null
        }}
        onTouchMove={(e) => {
          if (touchStartY.current == null) return
          const dy = (e.touches[0]?.clientY ?? 0) - touchStartY.current
          if (dy > 0) setDragY(Math.min(dy, 200))
        }}
        onTouchEnd={() => {
          if (dragY > 75) {
            setDragY(0)
            touchStartY.current = null
            onClose()
            return
          }
          setDragY(0)
          touchStartY.current = null
        }}
        className="sf-sheet-in flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl outline-none transition-transform duration-150 sm:rounded-3xl dark:border dark:border-stone-800 dark:bg-stone-900"
      >
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden" aria-hidden="true">
          <span className="h-1.5 w-12 rounded-full bg-stone-300 dark:bg-stone-700" />
        </div>

        <div className="flex items-center justify-between gap-2 border-b border-stone-200 px-4 py-3 dark:border-stone-800">
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold text-stone-900 dark:text-stone-100">
              {title}
            </h3>
            {subtitle && (
              <p className="truncate text-xs text-stone-500 dark:text-stone-400">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`ปิด ${title}`}
            className="touch-target flex items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 hover:text-stone-800 focus-visible:outline-2 focus-visible:outline-emerald-600 dark:text-stone-400 dark:hover:bg-stone-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
      </div>
    </div>
  )
}

interface ConfirmDialogProps {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'warning' | 'danger' | 'primary'
  isSubmitting?: boolean
  onConfirm: () => void
  onCancel: () => void
}

// มาตรฐาน Confirmation Dialog (ระดับ z-index สูงสุด ชัดเจน เข้าถึงได้ด้วยคีย์บอร์ด)
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'ยืนยัน',
  cancelLabel = 'ยกเลิก',
  tone = 'warning',
  isSubmitting = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (!open) return
    const raf = requestAnimationFrame(() => {
      cancelBtnRef.current?.focus()
    })
    return () => cancelAnimationFrame(raf)
  }, [open, title])

  if (!open) return null

  const confirmCls =
    tone === 'danger'
      ? 'bg-red-600 hover:bg-red-700 text-white'
      : tone === 'primary'
        ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
        : 'bg-amber-600 hover:bg-amber-700 text-white'

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label={title}
      data-sf-floating-surface="true"
      style={{ zIndex: 'var(--z-confirm)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onCancel()
      }}
      className="sf-fade-in fixed inset-0 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[1px] print:hidden"
    >
      <div className="sf-scale-in w-full max-w-sm space-y-3 rounded-3xl border border-stone-200 bg-white p-5 shadow-2xl dark:border-stone-800 dark:bg-stone-900">
        <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">{title}</h3>
        <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-300">{description}</p>
        <div className="flex gap-2 pt-1">
          <button
            ref={cancelBtnRef}
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            className="min-h-[44px] flex-1 rounded-2xl border border-stone-300 bg-white px-3 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-200"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onConfirm}
            className={`min-h-[44px] flex-1 rounded-2xl px-3 text-xs font-semibold disabled:opacity-50 ${confirmCls}`}
          >
            {isSubmitting ? 'กำลังดำเนินการ...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
