import type { Garden, GardenLog, GardenLogType, PlantCategory } from '../../types/db'

export type GardenActivityType = Extract<GardenLogType, 'water' | 'fertilize' | 'medicine' | 'note'>

export interface GardenPlantRef {
  id: string
  name: string
  category: PlantCategory
  image_url: string | null
}

export interface GardenListItem extends Garden {
  plants: GardenPlantRef | null
  garden_logs: Pick<GardenLog, 'id' | 'log_type' | 'logged_at'>[]
}

export interface GardenDetail extends Garden {
  plants: GardenPlantRef | null
  garden_logs: GardenLog[]
}

export interface SaveGardenInput {
  userId: string
  plantId: string
  nickname: string
  plantedOn: string
  treeCount: number
  locationNote: string
  photoFile?: File | null
  existingPhotoUrl?: string | null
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
