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
