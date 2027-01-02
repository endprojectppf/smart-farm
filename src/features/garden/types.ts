import type {
  AreaSource,
  FarmCropType,
  FarmPlot,
  Garden,
  GardenLog,
  GardenLogType,
  GeoJsonPolygon,
  PlantCategory,
  RubberPhase,
} from '../../types/db'

export type GardenActivityType = Extract<GardenLogType, 'water' | 'fertilize' | 'medicine' | 'note'>

export interface GardenVarietyRef {
  id: string
  name: string
  trees_per_rai: number | null
}

export interface GardenPlantRef {
  id: string
  name: string
  category: PlantCategory
  image_url: string | null
  varieties?: GardenVarietyRef[]
}

export interface GardenListItem extends Garden {
  plants: Pick<GardenPlantRef, 'id' | 'name' | 'category' | 'image_url'> | null
  garden_logs: Pick<GardenLog, 'id' | 'log_type' | 'logged_at'>[]
  farm_plots?: FarmPlot[]
}

export interface GardenDetail extends Garden {
  plants: Pick<GardenPlantRef, 'id' | 'name' | 'category' | 'image_url'> | null
  garden_logs: GardenLog[]
  farm_plots?: FarmPlot[]
}

export interface SaveGardenInput {
  userId: string
  plantId: string
  varietyId?: string | null
  varietyName?: string | null
  nickname: string
  plantedOn: string
  treeCount: number
  areaRai?: number | null
  locationNote: string
  photoFile?: File | null
  existingPhotoUrl?: string | null
  cropType: FarmCropType
  plantingYear?: number | null
  rubberPhase: RubberPhase
  province?: string | null
  district?: string | null
  subdistrict?: string | null
  boundaryGeoJson?: GeoJsonPolygon | null
  centroidLat?: number | null
  centroidLon?: number | null
  areaSource?: AreaSource
}

export interface SaveGardenResult {
  id: string
  gisWarning?: string | null
}

export interface CreateGardenLogInput {
  gardenId: string
  logType: GardenActivityType
  loggedAt: string
  note: string
}

export const ACTIVITY_LABELS: Record<GardenActivityType, string> = {
  water: 'รดน้ำ',
  fertilize: 'ใส่ปุ๋ย',
  medicine: 'พ่นยา',
  note: 'อื่น ๆ',
}

export const FARM_CROP_LABELS: Record<FarmCropType, string> = {
  rubber: 'ยางพารา (พืชนำร่อง)',
  oil_palm: 'ปาล์มน้ำมัน',
  durian: 'ทุเรียน',
  fruit: 'ไม้ผลอื่น ๆ',
  vegetable: 'พืชผัก/พืชระยะสั้น',
  other: 'พืชอื่น ๆ',
}

export const RUBBER_PHASE_LABELS: Record<RubberPhase, string> = {
  immature: 'ยางเล็ก (ยังไม่เปิดกรีด 0–6 ปี)',
  tapping: 'ยางเปิดกรีด (ช่วงให้ผลผลิต 7–20 ปี)',
  old: 'ยางอายุมาก (20 ปีขึ้นไป)',
  other: 'ไม่ระบุระยะ / พืชอื่น',
}

/** จับคู่ชื่อพืชในคลังกับประเภทแปลง GIS เพื่อเลือกเกณฑ์ฐาน NDVI/NDMI ที่เหมาะสม */
export function inferCropTypeFromPlantName(name: string | null | undefined): FarmCropType {
  if (!name) return 'rubber'
  if (name.includes('ยาง')) return 'rubber'
  if (name.includes('ปาล์ม')) return 'oil_palm'
  if (name.includes('ทุเรียน')) return 'durian'
  if (
    name.includes('มะม่วง') ||
    name.includes('มังคุด') ||
    name.includes('เงาะ') ||
    name.includes('ลำไย') ||
    name.includes('ผลไม้')
  ) {
    return 'fruit'
  }
  return 'other'
}
