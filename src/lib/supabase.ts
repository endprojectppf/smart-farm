import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export const supabaseUrl = (import.meta.env?.VITE_SUPABASE_URL as string | undefined) || ''
export const supabaseAnonKey = (import.meta.env?.VITE_SUPABASE_ANON_KEY as string | undefined) || ''

// ตรวจสอบว่าตั้งค่า Supabase ใน .env แล้วหรือยัง
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

// สร้าง client ผ่านจุดเดียวตามกฎโปรเจกต์ (ใช้ค่า placeholder ชั่วคราวเมื่อยังไม่ตั้ง .env เพื่อไม่ให้แอป crash ในโหมดสาธิต)
export const supabase: SupabaseClient = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-anon-key',
)

/** ดึง access_token ที่ยังไม่หมดอายุ (รีเฟรชอัตโนมัติเมื่อใกล้หมดอายุหรือถูกบังคับ) */
export async function getFreshAccessToken(forceRefresh = false): Promise<string | null> {
  if (!isSupabaseConfigured) return null

  const { data: sessionData } = await supabase.auth.getSession()
  const session = sessionData.session
  const nowSec = Math.floor(Date.now() / 1000)
  const needsRefresh =
    forceRefresh ||
    !session?.access_token ||
    (session.expires_at != null && session.expires_at <= nowSec + 60)

  if (!needsRefresh && session?.access_token) {
    return session.access_token
  }

  const { data: refreshed, error } = await supabase.auth.refreshSession()
  if (!error && refreshed.session?.access_token) {
    return refreshed.session.access_token
  }
  return forceRefresh ? null : (session?.access_token ?? null)
}

/** เรียก Supabase Edge Function พร้อม Authorization Bearer และลองใหม่ 1 ครั้งเมื่อโดน 401 */
export async function fetchEdgeWithAuth(
  functionName: string,
  payload: unknown,
  initialToken?: string | null,
): Promise<Response> {
  const token = initialToken ?? (await getFreshAccessToken())
  if (!token) {
    throw new Error('NO_AUTH_SESSION')
  }

  const send = (accessToken: string) =>
    fetch(`${supabaseUrl}/functions/v1/${functionName}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
    })

  const first = await send(token)
  if (first.status !== 401) return first

  const refreshedToken = await getFreshAccessToken(true)
  if (!refreshedToken || refreshedToken === token) return first
  return send(refreshedToken)
}
