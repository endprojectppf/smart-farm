import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from 'react'
import { useLocation } from 'react-router-dom'
import {
  createInitialOverlayState,
  isScrollLockRequired,
  overlayReducer,
  type ActiveOverlayEntry,
  type OverlayState,
  type OverlaySurface,
  type OverlayType,
} from '../../lib/overlayState'

export interface OpenOverlayOptions {
  id: OverlayType
  surface?: OverlaySurface
  payload?: Record<string, unknown>
  useHistory?: boolean
  instanceToken?: string
  triggerElement?: HTMLElement | null
}

interface CloseOverlayOptions {
  skipHistoryBack?: boolean
}

interface OverlayContextValue {
  state: OverlayState
  activeOverlay: ActiveOverlayEntry | null
  confirmationOverlay: ActiveOverlayEntry | null
  isOpen: (id: OverlayType) => boolean
  openOverlay: (opts: OpenOverlayOptions) => void
  toggleOverlay: (opts: OpenOverlayOptions) => void
  closeOverlay: (id?: OverlayType, opts?: CloseOverlayOptions) => void
  closeAllOverlays: (opts?: CloseOverlayOptions) => void
  /** ปิดหน้าต่างบนสุด (ใช้ร่วมกับ BackButton หรือ Escape): คืน true ถ้ามีหน้าต่างถูกปิด */
  dismissTopOverlay: () => boolean
}

const OverlayContext = createContext<OverlayContextValue | null>(null)

function stripOverlayTag(histState: unknown): Record<string, unknown> {
  if (typeof histState === 'object' && histState !== null) {
    const copy = { ...(histState as Record<string, unknown>) }
    delete copy.__sfOverlay
    return copy
  }
  return {}
}

function getHistoryOverlayTag(histState: unknown): OverlayType | null {
  if (typeof histState === 'object' && histState !== null && '__sfOverlay' in histState) {
    const raw = (histState as { __sfOverlay?: unknown }).__sfOverlay
    return typeof raw === 'string' ? (raw as OverlayType) : null
  }
  return null
}

// ตัวจัดการหน้าต่างลอยแบบรวมศูนย์ (Single Active Overlay + Browser History + Focus Restore + Body Scroll Lock)
export function OverlayProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const [state, dispatch] = useReducer(overlayReducer, pathname, createInitialOverlayState)

  const stateRef = useRef(state)
  useEffect(() => {
    stateRef.current = state
  }, [state])

  // เก็บ element ก่อนหน้าเพื่อคืน Focus ตอนปิด Overlay
  const lastTriggerRef = useRef<HTMLElement | null>(null)
  // ติดตามว่าเราเป็นคน push history marker บน top of stack หรือไม่
  const ownsHistoryEntryRef = useRef(false)
  const historyUrlRef = useRef<string | null>(null)
  const originalOverflowRef = useRef<string | null>(null)

  const restoreFocus = useCallback(() => {
    const el = lastTriggerRef.current
    lastTriggerRef.current = null
    if (el && el.isConnected && typeof el.focus === 'function') {
      requestAnimationFrame(() => {
        if (el.isConnected) el.focus()
      })
    }
  }, [])

  const captureTrigger = (explicitEl?: HTMLElement | null) => {
    if (explicitEl) {
      lastTriggerRef.current = explicitEl
      return
    }
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      // เก็บเฉพาะ trigger จากนอก dialog เพื่อไม่ให้ focus หายตอนเปลี่ยนเมนู
      if (!document.activeElement.closest('[data-sf-floating-surface="true"]')) {
        lastTriggerRef.current = document.activeElement
      }
    }
  }

  const syncHistoryOnOpen = useCallback((id: OverlayType, useHistory: boolean) => {
    if (!useHistory || typeof window === 'undefined') return
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`
    const existingTag = getHistoryOverlayTag(window.history.state)

    if (ownsHistoryEntryRef.current && existingTag) {
      // แทนที่ tag เดิมแทนการ pushState ซ้ำเมื่อเปลี่ยน Overlay A -> Overlay B
      window.history.replaceState(
        { ...(typeof window.history.state === 'object' ? window.history.state : {}), __sfOverlay: id },
        '',
      )
      historyUrlRef.current = currentUrl
      return
    }

    if (!existingTag) {
      window.history.pushState(
        { ...(typeof window.history.state === 'object' ? window.history.state : {}), __sfOverlay: id },
        '',
      )
      ownsHistoryEntryRef.current = true
      historyUrlRef.current = currentUrl
    }
  }, [])

  const cleanupHistoryOnManualClose = useCallback((skipHistoryBack = false) => {
    if (typeof window === 'undefined' || !ownsHistoryEntryRef.current) return
    ownsHistoryEntryRef.current = false
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`
    const hasTag = Boolean(getHistoryOverlayTag(window.history.state))

    if (!skipHistoryBack && hasTag && historyUrlRef.current === currentUrl) {
      window.history.back()
    } else if (hasTag) {
      window.history.replaceState(stripOverlayTag(window.history.state), '')
    }
    historyUrlRef.current = null
  }, [])

  const openOverlay = useCallback(
    ({
      id,
      surface = 'modal',
      payload,
      useHistory = surface !== 'popover',
      instanceToken,
      triggerElement,
    }: OpenOverlayOptions) => {
      captureTrigger(triggerElement)
      dispatch({
        type: 'OPEN',
        id,
        surface,
        payload,
        useHistory,
        instanceToken,
      })
      if (surface !== 'confirm' && id !== 'confirmation-dialog') {
        syncHistoryOnOpen(id, useHistory)
      }
    },
    [syncHistoryOnOpen],
  )

  const closeOverlay = useCallback(
    (id?: OverlayType, opts?: CloseOverlayOptions) => {
      const cur = stateRef.current
      const closingTopConfirm =
        cur.confirmation && (!id || id === 'confirmation-dialog' || cur.confirmation.id === id)
      dispatch({ type: 'CLOSE', id })

      if (closingTopConfirm && cur.active) {
        // ปิดเฉพาะ confirmation ด้านบน เก็บ active overlay ด้านล่างไว้
        return
      }
      if (!cur.active && !cur.confirmation) return
      cleanupHistoryOnManualClose(Boolean(opts?.skipHistoryBack))
      if (!opts?.skipHistoryBack) {
        restoreFocus()
      } else {
        lastTriggerRef.current = null
      }
    },
    [cleanupHistoryOnManualClose, restoreFocus],
  )

  const closeAllOverlays = useCallback(
    (opts?: CloseOverlayOptions) => {
      if (!stateRef.current.active && !stateRef.current.confirmation) return
      dispatch({ type: 'CLOSE_ALL' })
      cleanupHistoryOnManualClose(Boolean(opts?.skipHistoryBack))
      if (!opts?.skipHistoryBack) {
        restoreFocus()
      } else {
        lastTriggerRef.current = null
      }
    },
    [cleanupHistoryOnManualClose, restoreFocus],
  )

  const toggleOverlay = useCallback(
    (opts: OpenOverlayOptions) => {
      const cur = stateRef.current
      const isTargetConfirmation =
        opts.id === 'confirmation-dialog' || opts.surface === 'confirm'
      if (isTargetConfirmation && cur.confirmation?.id === opts.id) {
        closeOverlay(opts.id)
        return
      }
      if (!isTargetConfirmation && cur.active?.id === opts.id) {
        closeOverlay(opts.id)
        return
      }
      openOverlay(opts)
    },
    [closeOverlay, openOverlay],
  )

  const dismissTopOverlay = useCallback((): boolean => {
    const cur = stateRef.current
    if (cur.confirmation) {
      closeOverlay(cur.confirmation.id)
      return true
    }
    if (cur.active) {
      closeOverlay(cur.active.id)
      return true
    }
    return false
  }, [closeOverlay])

  // 1. ปิด Overlay อัตโนมัติเมื่อเปลี่ยน Route เพื่อป้องกัน Overlay ค้างข้ามหน้า
  useEffect(() => {
    if (pathname !== stateRef.current.lastPathname) {
      ownsHistoryEntryRef.current = false
      historyUrlRef.current = null
      lastTriggerRef.current = null
      dispatch({ type: 'ROUTE_CHANGED', pathname })
    }
  }, [pathname])

  // 2. จัดการ Browser Back / Forward (popstate) — 1 Listener รวมศูนย์ พร้อม Cleanup
  useEffect(() => {
    if (typeof window === 'undefined') return

    const handlePopState = (ev: PopStateEvent) => {
      const tag = getHistoryOverlayTag(ev.state)
      const cur = stateRef.current

      if (cur.active || cur.confirmation) {
        ownsHistoryEntryRef.current = false
        historyUrlRef.current = null
        dispatch({ type: 'POPSTATE', historyOverlayId: tag })
        restoreFocus()
        return
      }

      // ป้องกันการกด Forward กลับมาเปิด Overlay ผี: ล้าง tag ออกจาก history state ทันที
      if (tag) {
        window.history.replaceState(stripOverlayTag(ev.state), '')
      }
    }

    window.addEventListener('popstate', handlePopState)
    return () => {
      window.removeEventListener('popstate', handlePopState)
    }
  }, [restoreFocus])

  // 3. จัดการ Escape key รวมศูนย์ (ปิดบนสุดก่อนเสมอ)
  useEffect(() => {
    if (!state.active && !state.confirmation) return

    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault()
        dismissTopOverlay()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [state.active, state.confirmation, dismissTopOverlay])

  // 4. ล็อก Body Scroll อย่างปลอดภัย (คืนค่าเสมอเมื่อ Unmount หรือ Overlay ปิด)
  const lockScroll = isScrollLockRequired(state)
  useEffect(() => {
    if (typeof document === 'undefined') return
    if (lockScroll) {
      if (originalOverflowRef.current === null) {
        originalOverflowRef.current = document.body.style.overflow
      }
      document.body.style.overflow = 'hidden'
    } else if (originalOverflowRef.current !== null) {
      document.body.style.overflow = originalOverflowRef.current
      originalOverflowRef.current = null
    }

    return () => {
      if (originalOverflowRef.current !== null) {
        document.body.style.overflow = originalOverflowRef.current
        originalOverflowRef.current = null
      }
    }
  }, [lockScroll])

  const value = useMemo<OverlayContextValue>(
    () => ({
      state,
      activeOverlay: state.active,
      confirmationOverlay: state.confirmation,
      isOpen: (id: OverlayType) =>
        state.active?.id === id || state.confirmation?.id === id,
      openOverlay,
      toggleOverlay,
      closeOverlay,
      closeAllOverlays,
      dismissTopOverlay,
    }),
    [
      state,
      openOverlay,
      toggleOverlay,
      closeOverlay,
      closeAllOverlays,
      dismissTopOverlay,
    ],
  )

  return <OverlayContext.Provider value={value}>{children}</OverlayContext.Provider>
}

export function useOverlay(): OverlayContextValue {
  const ctx = useContext(OverlayContext)
  if (!ctx) {
    throw new Error('useOverlay must be used inside OverlayProvider')
  }
  return ctx
}

export function useOverlayOptional(): OverlayContextValue | null {
  return useContext(OverlayContext)
}
