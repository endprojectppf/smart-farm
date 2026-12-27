/**
 * Pure state machine สำหรับจัดการหน้าต่างลอย (Single Active Overlay)
 * ออกแบบให้ทดสอบได้โดยไม่ต้องพึ่งพา DOM/Browser
 */

export type OverlayType =
  | 'quick-menu'
  | 'tool-menu'
  | 'map-layers'
  | 'filter-panel'
  | 'settings-panel'
  | 'notifications'
  | 'confirmation-dialog'
  | 'crop-picker'
  | 'import-boundary'
  | 'preset-plots'
  | 'voice-entry'
  | 'approval-detail'
  | 'docs-lightbox'

export type OverlaySurface = 'modal' | 'drawer' | 'bottom-sheet' | 'popover' | 'confirm'

export interface ActiveOverlayEntry {
  id: OverlayType
  surface: OverlaySurface
  /** ใช้เก็บข้อมูลเสริมเฉพาะหน้าต่าง เช่น ชนิดไฟล์ รูปที่ขยาย หรือ title */
  payload?: Record<string, unknown>
  /** บอกว่าหน้าต่างนี้ผูกกับประวัติ Browser Back หรือไม่ */
  useHistory: boolean
  /** key ระบุตัวตนเพื่อกันการสร้างซ้ำเมื่อ component re-render */
  instanceToken: string
}

export interface OverlayState {
  /** หน้าต่างหลักที่กำลังแสดงอยู่ (Single Active Overlay — มีได้ทีละ 1 รายการ) */
  active: ActiveOverlayEntry | null
  /** หน้าต่างยืนยันซ้อนทับระดับสูง (Confirmation Dialog) ที่มีได้สูงสุด 1 อันเฉพาะตอนซ้อนเพื่อยืนยัน */
  confirmation: ActiveOverlayEntry | null
  /** แทร็กเส้นทางปัจจุบันเพื่อ auto-close เมื่อ navigate ข้าม route */
  lastPathname: string
}

export type OverlayAction =
  | {
      type: 'OPEN'
      id: OverlayType
      surface: OverlaySurface
      payload?: Record<string, unknown>
      useHistory?: boolean
      instanceToken?: string
    }
  | {
      type: 'TOGGLE'
      id: OverlayType
      surface: OverlaySurface
      payload?: Record<string, unknown>
      useHistory?: boolean
      instanceToken?: string
    }
  | { type: 'CLOSE'; id?: OverlayType }
  | { type: 'CLOSE_ALL' }
  | { type: 'ROUTE_CHANGED'; pathname: string }
  | { type: 'POPSTATE'; historyOverlayId: OverlayType | null }

export function createInitialOverlayState(pathname = '/'): OverlayState {
  return {
    active: null,
    confirmation: null,
    lastPathname: pathname,
  }
}

export function overlayReducer(state: OverlayState, action: OverlayAction): OverlayState {
  switch (action.type) {
    case 'OPEN': {
      const entry: ActiveOverlayEntry = {
        id: action.id,
        surface: action.surface,
        payload: action.payload,
        useHistory: action.useHistory ?? (action.surface !== 'popover'),
        instanceToken: action.instanceToken ?? action.id,
      }

      if (action.id === 'confirmation-dialog' || action.surface === 'confirm') {
        return {
          ...state,
          confirmation: entry,
        }
      }

      // ป้องกันการสร้างซ้ำเมื่อเปิด Overlay ตัวเดิมและ token เดิมอยู่แล้ว (เช่น re-render)
      if (
        state.active?.id === entry.id &&
        state.active.instanceToken === entry.instanceToken &&
        JSON.stringify(state.active.payload ?? null) === JSON.stringify(entry.payload ?? null)
      ) {
        return state
      }

      // Single Active Overlay: เปิดตัวใหม่จะแทนที่ตัวก่อนหน้าและล้าง confirmation เก่าทันที
      return {
        ...state,
        active: entry,
        confirmation: null,
      }
    }

    case 'TOGGLE': {
      if (action.id === 'confirmation-dialog' || action.surface === 'confirm') {
        if (state.confirmation?.id === action.id) {
          return { ...state, confirmation: null }
        }
        return overlayReducer(state, { ...action, type: 'OPEN' })
      }

      if (state.active?.id === action.id) {
        return { ...state, active: null, confirmation: null }
      }
      return overlayReducer(state, { ...action, type: 'OPEN' })
    }

    case 'CLOSE': {
      if (!action.id) {
        // ปิดชั้นบนสุดก่อน (Confirmation -> Active)
        if (state.confirmation) {
          return { ...state, confirmation: null }
        }
        return { ...state, active: null }
      }
      if (action.id === 'confirmation-dialog' || state.confirmation?.id === action.id) {
        return { ...state, confirmation: null }
      }
      if (state.active?.id === action.id) {
        return { ...state, active: null, confirmation: null }
      }
      return state
    }

    case 'CLOSE_ALL': {
      if (!state.active && !state.confirmation) return state
      return { ...state, active: null, confirmation: null }
    }

    case 'ROUTE_CHANGED': {
      if (action.pathname === state.lastPathname) return state
      return {
        active: null,
        confirmation: null,
        lastPathname: action.pathname,
      }
    }

    case 'POPSTATE': {
      // เมื่อผู้ใช้กด Browser Back หรือ Forward:
      // ปิดหน้าต่างที่เปิดอยู่เสมอและไม่สร้างหน้าต่างลอยซ้ำจากการกด Forward
      if (state.confirmation) {
        return { ...state, confirmation: null }
      }
      if (state.active) {
        return { ...state, active: null, confirmation: null }
      }
      // กรณีกด Forward เข้ามา state ที่มี __sfOverlay ค้างใน history (state.active เป็น null อยู่แล้ว)
      // ห้ามเปิดซ้ำอัตโนมัติ!
      return state
    }
  }
}

export function isScrollLockRequired(state: OverlayState): boolean {
  const needsLock = (entry: ActiveOverlayEntry | null) =>
    Boolean(entry && entry.surface !== 'popover')
  return needsLock(state.active) || needsLock(state.confirmation)
}
