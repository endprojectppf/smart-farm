import type { User } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from '../../lib/supabase'
import type { Profile } from '../../types/db'
import type { LoginInput, RegisterInput } from './types'

// ดึงข้อความ error จากทั้ง Error และ object ของ Supabase/PostgREST
function extractErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message
  if (typeof err === 'string') return err
  if (typeof err === 'object' && err !== null && 'message' in err) {
    const msg = (err as { message?: unknown }).message
    if (typeof msg === 'string') return msg
  }
  return ''
}

// แปลงข้อผิดพลาดจาก Supabase Auth หรือเครือข่ายเป็นข้อความภาษาไทยที่เป็นมิตร
export function mapAuthError(err: unknown): string {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return 'เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่นะ'
  }

  const raw = extractErrorMessage(err)
  const msg = raw.toLowerCase()

  if (
    msg.includes('failed to fetch') ||
    msg.includes('network') ||
    msg.includes('fetch') ||
    msg.includes('load failed') ||
    msg.includes('timeout')
  ) {
    return 'เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่นะ'
  }

  if (msg.includes('invalid login credentials') || msg.includes('invalid_credentials')) {
    return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง ลองใหม่อีกครั้งนะ'
  }

  if (
    msg.includes('already registered') ||
    msg.includes('already been registered') ||
    msg.includes('user_already_exists')
  ) {
    return 'อีเมลนี้สมัครไว้แล้ว ลองเข้าสู่ระบบแทนนะ'
  }

  if (msg.includes('email not confirmed')) {
    return 'กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ หรือปิด Confirm email ใน Supabase'
  }

  if (msg.includes('rate limit') || msg.includes('over_email_send_rate_limit')) {
    return 'ส่งคำขอบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่นะ'
  }

  if (msg.includes('password') && (msg.includes('6') || msg.includes('weak') || msg.includes('short'))) {
    return 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร'
  }

  if (msg.includes('invalid email') || msg.includes('unable to validate email')) {
    return 'รูปแบบอีเมลไม่ถูกต้อง ลองตรวจสอบอีกครั้งนะ'
  }

  if (msg.includes('relation') || msg.includes('schema cache')) {
    return 'ยังไม่พบตารางในฐานข้อมูล กรุณารันไฟล์ SQL ใน Supabase ก่อนนะ'
  }

  if (msg.includes('database error saving new user')) {
    return 'ระบบฐานข้อมูลยังสร้างโปรไฟล์ไม่ได้ กรุณารัน SQL แก้ไข trigger ใน Supabase ก่อนนะ'
  }

  return 'เกิดข้อผิดพลาดในการทำรายการ กรุณาลองใหม่อีกครั้งนะ'
}

// ดึงข้อมูลโปรไฟล์จากตาราง profiles และสร้างให้หากยังไม่มีแถว
export async function getOrCreateProfile(user: User, fallbackName?: string): Promise<Profile> {
  if (!isSupabaseConfigured) {
    throw new Error('ยังไม่ได้ตั้งค่า Supabase ในไฟล์ .env')
  }

  const { data: existing, error: selectError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle()

  if (selectError) {
    throw selectError
  }

  if (existing) {
    return existing as Profile
  }

  const metaName =
    typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : null
  const fullName = fallbackName?.trim() || metaName || user.email?.split('@')[0] || 'ผู้ใช้งาน'

  const { data: created, error: upsertError } = await supabase
    .from('profiles')
    .upsert({ id: user.id, full_name: fullName }, { onConflict: 'id' })
    .select('*')
    .single()

  if (upsertError) {
    throw upsertError
  }

  return created as Profile
}

// เข้าสู่ระบบด้วยอีเมลและรหัสผ่าน
export async function signInWithEmail({ email, password }: LoginInput): Promise<User> {
  if (!isSupabaseConfigured) {
    throw new Error('ยังไม่ได้ตั้งค่า Supabase ในไฟล์ .env')
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  })

  if (error) {
    throw error
  }

  if (!data.user) {
    throw new Error('ไม่พบข้อมูลผู้ใช้')
  }

  await getOrCreateProfile(data.user)
  return data.user
}

// สมัครสมาชิกใหม่พร้อมสร้างแถวใน profiles หากยังไม่มี
export async function signUpWithEmail({
  fullName,
  email,
  password,
}: Omit<RegisterInput, 'confirmPassword'>): Promise<User | null> {
  if (!isSupabaseConfigured) {
    throw new Error('ยังไม่ได้ตั้งค่า Supabase ในไฟล์ .env')
  }

  const trimmedName = fullName.trim()
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: {
        full_name: trimmedName,
      },
    },
  })

  if (error) {
    throw error
  }

  // กรณีเปิด Confirm email แล้วสมัครด้วยอีเมลเดิม Supabase อาจคืน identities ว่างแทน error
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    throw new Error('User already registered')
  }

  // กรณีปิด Confirm email จะได้ session ทันที และตรวจ/สร้าง profile ให้พร้อมใช้
  if (data.user && data.session) {
    await getOrCreateProfile(data.user, trimmedName)
  }

  return data.user
}

// ออกจากระบบ
export async function signOutUser(): Promise<void> {
  const { error } = await supabase.auth.signOut()
  if (error) {
    throw error
  }
}
