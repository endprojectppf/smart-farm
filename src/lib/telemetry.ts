import { isSupabaseConfigured, supabase } from './supabase'

export type TelemetryEventName =
  | 'session_active'
  | 'view_feature'
  | 'create_record'
  | 'update_record'
  | 'delete_record'
  | 'ai_query'
  | 'satellite_sync'
  | 'geoai_analyze'
  | 'field_verify'
  | 'error_occurred'

export type TelemetryFeature =
  | 'home'
  | 'garden'
  | 'satellite'
  | 'geoai'
  | 'library'
  | 'chat'
  | 'weather'
  | 'calculator'
  | 'ledger'
  | 'planner'
  | 'settings'
  | 'admin'
  | 'auth'
  | 'docs'
  | 'plantdoctor'

const SESSION_ID_KEY = 'sf_telemetry_session_id'
const SESSION_DATE_KEY = 'sf_telemetry_session_date'
let telemetryUnavailable = false

function getBangkokDateString(): string {
  try {
    return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' })
  } catch {
    return new Date().toISOString().slice(0, 10)
  }
}

function getTelemetrySessionId(): string {
  if (typeof window === 'undefined') return 'ssr-session'
  try {
    let existing = window.sessionStorage.getItem(SESSION_ID_KEY)
    if (!existing || existing.length < 8) {
      existing =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
      window.sessionStorage.setItem(SESSION_ID_KEY, existing)
    }
    return existing
  } catch {
    return `mem-${Date.now()}`
  }
}

/**
 * บันทึกเหตุการณ์การใช้งานจริงโดยไม่เก็บข้อมูลส่วนบุคคล (PII)
 * ทำงานแบบ fire-and-forget เพื่อไม่ให้กระทบความเร็วหรือทำให้หน้าเว็บพัง
 */
export async function trackEvent(
  eventName: TelemetryEventName,
  feature: TelemetryFeature,
  meta: Record<string, string | number | boolean | null> = {},
  status: 'ok' | 'warn' | 'error' = 'ok',
): Promise<void> {
  if (!isSupabaseConfigured || telemetryUnavailable) return
  try {
    const sessionId = getTelemetrySessionId()
    const { error } = await supabase.rpc('log_telemetry_event', {
      p_event_name: eventName,
      p_feature: feature,
      p_session_id: sessionId,
      p_status: status,
      p_meta: meta,
    })
    if (error && (error.code === 'PGRST202' || error.message?.toLowerCase().includes('could not find'))) {
      telemetryUnavailable = true
    }
  } catch {
    // ข้ามอย่างเงียบเชียบหากยังไม่ได้รัน 007 หรือเครือข่ายขัดข้อง
  }
}

/**
 * บันทึก session_active เพียงวันละ 1 ครั้งต่อแท็บเพื่อไม่ให้นับการรีเฟรชหน้าเว็บซ้ำเป็น Active User
 */
export function trackSessionActive(feature: TelemetryFeature = 'home'): void {
  if (!isSupabaseConfigured || typeof window === 'undefined') return
  const today = getBangkokDateString()
  try {
    if (window.sessionStorage.getItem(SESSION_DATE_KEY) === today) {
      return
    }
    window.sessionStorage.setItem(SESSION_DATE_KEY, today)
  } catch {
    // แม้ sessionStorage ใช้ไม่ได้ ฝั่ง RPC ในฐานข้อมูลยังตรวจซ้ำอีกชั้น
  }
  void trackEvent('session_active', feature)
}
