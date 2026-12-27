import { isSupabaseConfigured, supabase } from '../../lib/supabase'
import type { PlantDetail, PlantWithVarieties } from './types'

// ข้อมูลสาธิตเฉพาะกรณีที่ยังไม่ได้ตั้งค่า Supabase ใน .env (เน้นพืชนำร่องยางพาราภาคใต้)
const DEMO_PLANTS: PlantDetail[] = [
  {
    id: 'demo-rubber',
    name: 'ยางพารา',
    category: 'พืชไร่',
    description:
      'พืชนำร่องหลักของภาคใต้ เหมาะกับพื้นที่ฝนชุก ช่วงผลัดใบ (ม.ค.–มี.ค.) ค่า NDVI จะลดลงตามธรรมชาติก่อนแตกใบใหม่',
    image_url: null,
    updated_at: new Date().toISOString(),
    varieties: [
      {
        id: 'demo-rubber-rrim600',
        plant_id: 'demo-rubber',
        name: 'RRIM 600 (ตัวอย่าง)',
        trees_per_rai: 76,
        spacing_m: '3 x 7 ม.',
        price_per_tree: 35,
        sunlight: 'แดดจัด (ฝนรวม > 1,250 มม./ปี)',
        water_note: 'อาศัยน้ำฝน ยางเล็กปีแรกควรคลุมโคนรักษาความชื้นช่วงแล้ง',
        fertilizer_note: 'ยางเล็ก 20-8-20 ปีละ 2 ครั้ง • ยางเปิดกรีด 30-5-18',
        harvest_start_year: 7,
        description: 'พันธุ์มาตรฐานภาคใต้ เปลือกหนา น้ำยางสม่ำเสมอ',
        verified: true,
        updated_at: new Date().toISOString(),
        growth_stages: [
          {
            id: 'demo-st-1',
            variety_id: 'demo-rubber-rrim600',
            stage_order: 1,
            stage_name: 'ระยะยางเล็ก (1–2 ปี)',
            age_from_month: 0,
            age_to_month: 24,
            water_l_per_tree_week: 30,
            fertilizer_formula: '20-8-20',
            fertilizer_g_per_tree: 180,
            note: 'NDVI เฉลี่ย 0.35–0.55 เนื่องจากทรงพุ่มยังไม่ปิดเต็มพื้นที่',
          },
          {
            id: 'demo-st-2',
            variety_id: 'demo-rubber-rrim600',
            stage_order: 2,
            stage_name: 'ระยะเปิดกรีด (7–20 ปี)',
            age_from_month: 73,
            age_to_month: 240,
            water_l_per_tree_week: 120,
            fertilizer_formula: '30-5-18',
            fertilizer_g_per_tree: 1000,
            note: 'ทรงพุ่มปิดแน่น NDVI ปกติ 0.68–0.85 ยกเว้นช่วงผลัดใบ ม.ค.–มี.ค.',
          },
        ],
        growth_metrics: [
          {
            id: 'demo-gm-1',
            variety_id: 'demo-rubber-rrim600',
            age_year: 1,
            height_cm: 220,
            canopy_cm: 110,
            yield_kg_per_tree: 0,
            water_l_per_week: 30,
            fertilizer_g_per_year: 360,
            cost_per_rai: 4800,
          },
          {
            id: 'demo-gm-5',
            variety_id: 'demo-rubber-rrim600',
            age_year: 5,
            height_cm: 840,
            canopy_cm: 430,
            yield_kg_per_tree: 0,
            water_l_per_week: 85,
            fertilizer_g_per_year: 1100,
            cost_per_rai: 3400,
          },
          {
            id: 'demo-gm-7',
            variety_id: 'demo-rubber-rrim600',
            age_year: 7,
            height_cm: 1120,
            canopy_cm: 560,
            yield_kg_per_tree: 4.2,
            water_l_per_week: 110,
            fertilizer_g_per_year: 1600,
            cost_per_rai: 4100,
          },
          {
            id: 'demo-gm-15',
            variety_id: 'demo-rubber-rrim600',
            age_year: 15,
            height_cm: 1580,
            canopy_cm: 720,
            yield_kg_per_tree: 7.6,
            water_l_per_week: 120,
            fertilizer_g_per_year: 2200,
            cost_per_rai: 4600,
          },
        ],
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

// ดึงรายการพืชทั้งหมดพร้อมสรุปพันธุ์และสถานะ verified (เรียงพืชนำร่องภาคใต้ขึ้นต้น)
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
  const list = (data ?? []) as PlantWithVarieties[]
  const priorityOrder = ['ยางพารา', 'ปาล์มน้ำมัน', 'ทุเรียน', 'มะม่วง']
  return [...list].sort((a, b) => {
    const idxA = priorityOrder.indexOf(a.name)
    const idxB = priorityOrder.indexOf(b.name)
    if (idxA !== -1 || idxB !== -1) {
      if (idxA === -1) return 1
      if (idxB === -1) return -1
      return idxA - idxB
    }
    return a.name.localeCompare(b.name, 'th')
  })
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
