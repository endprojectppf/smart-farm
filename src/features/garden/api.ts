import { normalizeStorageRefForSave, resolvePrivateStorageUrl } from '../../lib/storageUrl'
import { isSupabaseConfigured, supabase } from '../../lib/supabase'
import type { FarmPlot, GardenLog } from '../../types/db'
import type {
  CreateGardenLogInput,
  GardenDetail,
  GardenListItem,
  GardenPlantRef,
  SaveGardenInput,
  SaveGardenResult,
} from './types'

const DEFAULT_WATER_INTERVAL_DAYS = 2
const MAX_IMAGE_SIDE_PX = 1280

// แปลงข้อความ error จาก Supabase เป็นภาษาไทยที่เป็นมิตร
export function mapGardenError(err: unknown): string {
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
  if (msg.includes('invalid_geojson') || msg.includes('invalid_polygon')) {
    return 'พิกัดขอบเขตแปลงไม่ถูกต้อง กรุณาวาดรูปหลายเหลี่ยมอย่างน้อย 3 จุดที่ไม่ทับซ้อนกัน'
  }
  if (msg.includes('farm_plots') || msg.includes('postgis') || (msg.includes('column') && msg.includes('does not exist'))) {
    return 'ฐานข้อมูล GIS ยังไม่อัปเดต กรุณารันไฟล์ 008_phase2_gis_postgis.sql ใน Supabase ก่อนนะ'
  }
  if (msg.includes('bucket') || msg.includes('storage')) {
    return 'อัปโหลดรูปไม่สำเร็จ ตรวจว่าสร้าง bucket ชื่อ garden-photos แล้วหรือยัง'
  }
  return 'ไม่สามารถทำรายการได้ในขณะนี้ ลองใหม่อีกครั้งนะ'
}

function isMissingFarmPlotsRelation(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false
  const msg = (error.message ?? '').toLowerCase()
  return (
    error.code === '42P01' ||
    error.code === 'PGRST200' ||
    error.code === 'PGRST205' ||
    msg.includes('farm_plots') ||
    msg.includes('could not find a relationship')
  )
}

// คำนวณข้อความเตือนรดน้ำบนการ์ด (ซ่อนถ้ายังไม่ถึงกำหนด)
export function getWaterReminderText(item: GardenListItem): string | null {
  const waterLogs = item.garden_logs
    .filter((log) => log.log_type === 'water')
    .sort((a, b) => new Date(b.logged_at).getTime() - new Date(a.logged_at).getTime())

  const referenceDateStr = waterLogs[0]?.logged_at ?? item.planted_on
  if (!referenceDateStr) return null

  const refDate = new Date(referenceDateStr)
  if (Number.isNaN(refDate.getTime())) return null

  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const refStart = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate()).getTime()
  const diffDays = Math.floor((todayStart - refStart) / (1000 * 60 * 60 * 24))

  if (diffDays >= DEFAULT_WATER_INTERVAL_DAYS) {
    return `ยังไม่รดน้ำ ${diffDays} วันแล้ว`
  }
  return null
}

// ย่อขนาดรูปฝั่งเบราว์เซอร์ให้ด้านยาวไม่เกิน 1280px ก่อนอัปโหลด
async function resizeImageFile(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) return file

  const bitmap = await createImageBitmap(file)
  const { width, height } = bitmap
  const longest = Math.max(width, height)

  if (longest <= MAX_IMAGE_SIDE_PX) {
    bitmap.close()
    return file
  }

  const scale = MAX_IMAGE_SIDE_PX / longest
  const targetW = Math.round(width * scale)
  const targetH = Math.round(height * scale)

  const canvas = document.createElement('canvas')
  canvas.width = targetW
  canvas.height = targetH
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    bitmap.close()
    return file
  }

  ctx.drawImage(bitmap, 0, 0, targetW, targetH)
  bitmap.close()

  return await new Promise<Blob>((resolve) => {
    canvas.toBlob((blob) => resolve(blob ?? file), 'image/jpeg', 0.85)
  })
}

async function uploadGardenPhoto(userId: string, file: File): Promise<string> {
  const resized = await resizeImageFile(file)
  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
  const filePath = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`

  const { error: uploadError } = await supabase.storage
    .from('garden-photos')
    .upload(filePath, resized, { contentType: resized.type || 'image/jpeg', upsert: false })

  if (uploadError) throw uploadError

  return `storage://garden-photos/${filePath}`
}

// ดึงรายการพืชและสายพันธุ์จากคลังเพื่อใช้ในตัวเลือกฟอร์ม
export async function fetchPlantOptions(): Promise<GardenPlantRef[]> {
  if (!isSupabaseConfigured) return []

  const { data, error } = await supabase
    .from('plants')
    .select('id, name, category, image_url, varieties(id, name, trees_per_rai)')
    .order('name', { ascending: true })

  if (error) throw error
  return (data ?? []) as GardenPlantRef[]
}

// ดึงรายการแปลงเกษตรและข้อมูล GIS ของผู้ใช้ที่ล็อกอินอยู่
export async function fetchMyGardens(userId: string): Promise<GardenListItem[]> {
  if (!isSupabaseConfigured) return []

  const withPlots = await supabase
    .from('gardens')
    .select('*, plants(id, name, category, image_url), garden_logs(id, log_type, logged_at), farm_plots(*)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  let rawItems: GardenListItem[] = []
  if (!withPlots.error) {
    rawItems = (withPlots.data ?? []) as GardenListItem[]
  } else {
    if (!isMissingFarmPlotsRelation(withPlots.error)) {
      throw withPlots.error
    }

    // Fallback หากผู้ดูแลระบบยังไม่ได้รัน 008_phase2_gis_postgis.sql
    const fallback = await supabase
      .from('gardens')
      .select('*, plants(id, name, category, image_url), garden_logs(id, log_type, logged_at)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })

    if (fallback.error) throw fallback.error
    rawItems = (fallback.data ?? []) as GardenListItem[]
  }

  return await Promise.all(
    rawItems.map(async (item) => ({
      ...item,
      photo_url: await resolvePrivateStorageUrl(item.photo_url, 'garden-photos'),
    })),
  )
}

// ดึงรายละเอียดแปลง 1 รายการพร้อมขอบเขต GIS และประวัติกิจกรรม
export async function fetchGardenById(id: string, userId: string): Promise<GardenDetail | null> {
  if (!isSupabaseConfigured) return null

  const withPlot = await supabase
    .from('gardens')
    .select('*, plants(id, name, category, image_url), garden_logs(*), farm_plots(*)')
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle()

  let rawData = withPlot.data
  if (withPlot.error) {
    if (!isMissingFarmPlotsRelation(withPlot.error)) {
      throw withPlot.error
    }
    const fallback = await supabase
      .from('gardens')
      .select('*, plants(id, name, category, image_url), garden_logs(*)')
      .eq('id', id)
      .eq('user_id', userId)
      .maybeSingle()
    if (fallback.error) throw fallback.error
    rawData = fallback.data
  }

  if (!rawData) return null

  const detail = rawData as GardenDetail
  detail.photo_url = await resolvePrivateStorageUrl(detail.photo_url, 'garden-photos')
  detail.garden_logs = [...(detail.garden_logs ?? [])].sort(
    (a, b) => new Date(b.logged_at).getTime() - new Date(a.logged_at).getTime(),
  )
  detail.farm_plots = [...(detail.farm_plots ?? [])].sort(
    (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
  )
  return detail
}

async function upsertPrimaryFarmPlot(
  gardenId: string,
  displayName: string,
  input: SaveGardenInput,
): Promise<string | null> {
  const hasAnyGisData = Boolean(
    input.boundaryGeoJson ||
      (input.centroidLat != null && input.centroidLon != null) ||
      input.province ||
      input.district ||
      input.cropType,
  )
  if (!hasAnyGisData) return null

  const { data: existingPlots, error: fetchErr } = await supabase
    .from('farm_plots')
    .select('id')
    .eq('garden_id', gardenId)
    .eq('user_id', input.userId)
    .order('created_at', { ascending: true })
    .limit(1)

  if (fetchErr) {
    if (isMissingFarmPlotsRelation(fetchErr)) {
      return 'บันทึกข้อมูลสวนแล้ว แต่ขอบเขต GIS ยังไม่ถูกบันทึกเนื่องจากยังไม่ได้รันไฟล์ 008_phase2_gis_postgis.sql ใน Supabase'
    }
    throw fetchErr
  }

  const plotPayload = {
    garden_id: gardenId,
    user_id: input.userId,
    plot_name: displayName,
    crop_type: input.cropType,
    variety_name: input.varietyName?.trim() || null,
    planting_year: input.plantingYear ?? null,
    rubber_phase: input.rubberPhase,
    province: input.province?.trim() || null,
    district: input.district?.trim() || null,
    subdistrict: input.subdistrict?.trim() || null,
    boundary_geojson: input.boundaryGeoJson ?? null,
    centroid_lat: input.centroidLat ?? null,
    centroid_lon: input.centroidLon ?? null,
    calculated_area_rai: input.areaRai ?? null,
    area_source: input.areaSource ?? (input.boundaryGeoJson ? 'polygon' : 'manual'),
  }

  const existingId = (existingPlots as Pick<FarmPlot, 'id'>[] | null)?.[0]?.id
  const { error: savePlotErr } = existingId
    ? await supabase
        .from('farm_plots')
        .update(plotPayload)
        .eq('id', existingId)
        .eq('user_id', input.userId)
    : await supabase.from('farm_plots').insert(plotPayload)

  if (savePlotErr) {
    if (isMissingFarmPlotsRelation(savePlotErr)) {
      return 'บันทึกข้อมูลสวนแล้ว แต่ขอบเขต GIS ยังไม่ถูกบันทึกเนื่องจากยังไม่ได้รันไฟล์ 008_phase2_gis_postgis.sql ใน Supabase'
    }
    throw savePlotErr
  }
  return null
}

// เพิ่มแปลงเกษตร / สวนพร้อมขอบเขต GIS
export async function createGarden(
  input: SaveGardenInput,
  plantName: string,
): Promise<SaveGardenResult> {
  const photoUrl = input.photoFile
    ? await uploadGardenPhoto(input.userId, input.photoFile)
    : normalizeStorageRefForSave(input.existingPhotoUrl, 'garden-photos')

  const displayName = input.nickname.trim() || plantName

  const { data, error } = await supabase
    .from('gardens')
    .insert({
      user_id: input.userId,
      plant_id: input.plantId,
      variety_id: input.varietyId || null,
      name: displayName,
      planted_on: input.plantedOn,
      tree_count: input.treeCount,
      area_rai: input.areaRai ?? null,
      lat: input.centroidLat ?? null,
      lon: input.centroidLon ?? null,
      location_note: input.locationNote.trim() || null,
      photo_url: photoUrl,
    })
    .select('id')
    .single()

  if (error) throw error
  const id = (data as { id: string }).id
  const gisWarning = await upsertPrimaryFarmPlot(id, displayName, input)
  return { id, gisWarning }
}

// แก้ไขข้อมูลแปลงเกษตร / ขอบเขต GIS
export async function updateGarden(
  gardenId: string,
  input: SaveGardenInput,
  plantName: string,
): Promise<SaveGardenResult> {
  const photoUrl = input.photoFile
    ? await uploadGardenPhoto(input.userId, input.photoFile)
    : normalizeStorageRefForSave(input.existingPhotoUrl, 'garden-photos')

  const displayName = input.nickname.trim() || plantName

  const { error } = await supabase
    .from('gardens')
    .update({
      plant_id: input.plantId,
      variety_id: input.varietyId || null,
      name: displayName,
      planted_on: input.plantedOn,
      tree_count: input.treeCount,
      area_rai: input.areaRai ?? null,
      lat: input.centroidLat ?? null,
      lon: input.centroidLon ?? null,
      location_note: input.locationNote.trim() || null,
      photo_url: photoUrl,
    })
    .eq('id', gardenId)
    .eq('user_id', input.userId)

  if (error) throw error
  const gisWarning = await upsertPrimaryFarmPlot(gardenId, displayName, input)
  return { id: gardenId, gisWarning }
}

// ลบพืชออกจากสวน
export async function deleteGarden(gardenId: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from('gardens')
    .delete()
    .eq('id', gardenId)
    .eq('user_id', userId)

  if (error) throw error
}

// บันทึกกิจกรรมใหม่
export async function createGardenLog(input: CreateGardenLogInput): Promise<GardenLog> {
  const isoDate = new Date(`${input.loggedAt}T12:00:00`).toISOString()

  const { data, error } = await supabase
    .from('garden_logs')
    .insert({
      garden_id: input.gardenId,
      log_type: input.logType,
      logged_at: isoDate,
      note: input.note.trim() || null,
    })
    .select('*')
    .single()

  if (error) throw error
  return data as GardenLog
}

// ลบรายการกิจกรรม
export async function deleteGardenLog(logId: string, gardenId: string): Promise<void> {
  const { error } = await supabase
    .from('garden_logs')
    .delete()
    .eq('id', logId)
    .eq('garden_id', gardenId)

  if (error) throw error
}
