import { isSupabaseConfigured, supabase } from '../../lib/supabase'
import type { PlantDetail, PlantWithVarieties } from './types'

// ข้อมูลสาธิตเฉพาะกรณีที่ยังไม่ได้ตั้งค่า Supabase ใน .env
const DEMO_PLANTS: PlantDetail[] = [
  {
    id: 'demo-chili',
    name: 'พริกจินดา',
    category: 'พืชสวน',
    description: 'พืชผักสวนครัวที่นิยมปลูกทุกภาค ดูแลง่าย ให้ผลผลิตต่อเนื่อง',
    image_url: null,
    updated_at: new Date().toISOString(),
    varieties: [
      {
        id: 'demo-chili-v1',
        plant_id: 'demo-chili',
        name: 'พริกจินดาแดง (ตัวอย่าง)',
        trees_per_rai: 3200,
        spacing_m: '0.5 x 1.0 ม.',
        price_per_tree: 5,
        sunlight: 'แดดจัดตลอดวัน (6-8 ชั่วโมง)',
        water_note: 'รดน้ำวันละ 1-2 ครั้ง ไม่ให้แฉะขัง',
        fertilizer_note: 'รองก้นหลุมด้วยปุ๋ยคอก เสริมสูตร 15-15-15 ทุก 15 วัน',
        harvest_start_year: 1,
        description: 'ข้อมูลตัวอย่างสำหรับโหมดสาธิต',
        verified: false,
        updated_at: new Date().toISOString(),
        growth_stages: [],
        growth_metrics: [],
      },
    ],
  },
]

// แปลง error ของ Supabase เป็นข้อความภาษาไทยที่เป็นมิตร
export function mapLibraryError(err: unknown): string {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return 'เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่นะ'
  }
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
        ? String((err as { message?: unknown }).message ?? '')
        : ''
  const msg = raw.toLowerCase()

  if (msg.includes('failed to fetch') || msg.includes('network')) {
    return 'เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่นะ'
  }
  return 'ไม่สามารถโหลดข้อมูลพืชได้ในขณะนี้ ลองใหม่อีกครั้งนะ'
}

// ดึงรายการพืชทั้งหมดพร้อมสรุปพันธุ์และสถานะ verified
export async function fetchPlants(): Promise<PlantWithVarieties[]> {
  if (!isSupabaseConfigured) {
    return DEMO_PLANTS.map((p) => ({
      ...p,
      varieties: p.varieties.map(({ id, name, verified }) => ({ id, name, verified })),
    }))
  }

  const { data, error } = await supabase
    .from('plants')
    .select('id, name, category, description, image_url, updated_at, varieties(id, name, verified)')
    .order('name', { ascending: true })

  if (error) throw error
  return (data ?? []) as PlantWithVarieties[]
}

// ดึงรายละเอียดพืช 1 ชนิดพร้อมพันธุ์ ระยะเติบโต และตัวชี้วัด
export async function fetchPlantById(id: string): Promise<PlantDetail | null> {
  if (!isSupabaseConfigured) {
    return DEMO_PLANTS.find((p) => p.id === id) ?? null
  }

  const { data, error } = await supabase
    .from('plants')
    .select('*, varieties(*, growth_stages(*), growth_metrics(*))')
    .eq('id', id)
    .maybeSingle()

  if (error) throw error
  if (!data) return null

  const detail = data as PlantDetail
  detail.varieties = (detail.varieties ?? []).map((v) => ({
    ...v,
    growth_stages: [...(v.growth_stages ?? [])].sort((a, b) => a.stage_order - b.stage_order),
    growth_metrics: [...(v.growth_metrics ?? [])].sort((a, b) => a.age_year - b.age_year),
  }))
  return detail
}
