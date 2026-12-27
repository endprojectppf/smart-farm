import { isSupabaseConfigured, supabase } from './supabase'

const SIGNED_TTL_SECONDS = 60 * 60 // 1 ชั่วโมง

/**
 * แยกชื่อ bucket และ object path ออกจาก URL ของ Supabase Storage หรือข้อความรูปแบบ bucket:path
 * รองรับ URL ทั้งแบบ public และ signed รวมถึงค่า path ตรงๆ
 */
export function parseStorageReference(
  rawUrlOrPath: string | null | undefined,
  defaultBucket?: 'case-photos' | 'garden-photos' | 'satellite-previews',
): { bucket: string; path: string } | null {
  if (!rawUrlOrPath) return null
  const value = rawUrlOrPath.trim()
  if (!value) return null

  const storagePrefix = value.match(/^storage:\/\/([^/]+)\/(.+)$/i)
  if (storagePrefix) {
    return { bucket: storagePrefix[1], path: storagePrefix[2] }
  }

  const publicOrSignMatch = value.match(
    /\/storage\/v1\/object\/(?:public|authenticated|sign)\/([^/]+)\/([^?#]+)/i,
  )
  if (publicOrSignMatch) {
    return {
      bucket: decodeURIComponent(publicOrSignMatch[1]),
      path: decodeURIComponent(publicOrSignMatch[2]),
    }
  }

  if (!/^https?:\/\//i.test(value) && !value.startsWith('data:') && !value.startsWith('blob:') && defaultBucket) {
    return { bucket: defaultBucket, path: value.replace(/^\/+/, '') }
  }

  return null
}

/**
 * แปลง Signed/Public URL ของ Storage กลับเป็นรูปแบบอ้างอิง storage://bucket/path ก่อนบันทึกลงฐานข้อมูล
 * เพื่อป้องกันไม่ให้เก็บ URL ที่มี token หมดอายุลง DB เมื่อผู้ใช้แก้ไขข้อมูลเดิม
 */
export function normalizeStorageRefForSave(
  rawUrlOrPath: string | null | undefined,
  defaultBucket: 'case-photos' | 'garden-photos' | 'satellite-previews',
): string | null {
  if (!rawUrlOrPath) return null
  const ref = parseStorageReference(rawUrlOrPath, defaultBucket)
  if (ref) {
    return `storage://${ref.bucket}/${ref.path}`
  }
  return rawUrlOrPath
}

/**
 * สร้าง Signed URL ชั่วคราวสำหรับไฟล์ใน Private Storage Bucket (เช่น case-photos, garden-photos, satellite-previews)
 * หากเป็น URL ภายนอกหรือยังไม่ตั้งค่า Supabase จะคืนค่าเดิมอย่างปลอดภัย
 */
export async function resolvePrivateStorageUrl(
  rawUrlOrPath: string | null | undefined,
  defaultBucket?: 'case-photos' | 'garden-photos' | 'satellite-previews',
): Promise<string | null> {
  if (!rawUrlOrPath) return null
  const ref = parseStorageReference(rawUrlOrPath, defaultBucket)
  if (!ref) return rawUrlOrPath
  if (!isSupabaseConfigured) return rawUrlOrPath

  try {
    const { data, error } = await supabase.storage
      .from(ref.bucket)
      .createSignedUrl(ref.path, SIGNED_TTL_SECONDS)
    if (error || !data?.signedUrl) {
      return rawUrlOrPath
    }
    return data.signedUrl
  } catch {
    return rawUrlOrPath
  }
}
