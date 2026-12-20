import { isSupabaseConfigured, supabase } from '../../lib/supabase'
import type { Crop } from '../../types/db'

export function mapCalculatorError(err: unknown): string {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return 'เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่นะ'
  }
  const msg = err instanceof Error ? err.message.toLowerCase() : ''
  if (msg.includes('failed to fetch') || msg.includes('network')) {
    return 'เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่นะ'
  }
  return 'ไม่สามารถโหลดรายการพืชแนะนำได้ในขณะนี้ (ยังกรอกค่าคำนวณเองได้)'
}

export async function fetchCropsForCalculator(): Promise<Crop[]> {
  if (!isSupabaseConfigured) return []
  const { data, error } = await supabase
    .from('crops')
    .select('*')
    .order('name_th', { ascending: true })
  if (error) throw error
  return (data ?? []) as Crop[]
}
