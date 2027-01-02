import { createContext, useContext } from 'react'
import type {
  ActiveOverlayEntry,
  OverlayState,
  OverlaySurface,
  OverlayType,
} from '../../lib/overlayState'

export interface OpenOverlayOptions {
  id: OverlayType
  surface?: OverlaySurface
  payload?: Record<string, unknown>
  useHistory?: boolean
  instanceToken?: string
  triggerElement?: HTMLElement | null
}

export interface CloseOverlayOptions {
  skipHistoryBack?: boolean
}

export interface OverlayContextValue {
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

export const OverlayContext = createContext<OverlayContextValue | null>(null)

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
