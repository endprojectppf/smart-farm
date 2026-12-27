// TypeScript types ตรงกับ schema ใน docs/02-data-model.md

export type UserRole = 'user' | 'admin'
export type NotifyChannel = 'app' | 'line' | 'sms'
export type PlantCategory = 'พืชไร่' | 'พืชสวน'
export type GardenLogType = 'water' | 'fertilize' | 'medicine' | 'harvest' | 'note'
export type ReminderType = 'water' | 'fertilize' | 'medicine' | 'weather' | 'other'
export type SeverityLevel = 'low' | 'medium' | 'high'
export type DiagnosisStatus = 'diagnosed' | 'treating' | 'completed' | 'cancelled'
export type ApprovalStatus = 'pending' | 'approved' | 'rejected'
export type FollowupOutcome = 'cured' | 'improved' | 'no_change' | 'worse'
export type LedgerEntryType = 'income' | 'expense'
export type ChatRole = 'user' | 'assistant'

export interface TreatmentPlanStep {
  step: number
  text: string
  done: boolean
}

export interface Profile {
  id: string
  full_name: string | null
  phone: string | null
  address: string | null
  role: UserRole
  notify_channel: NotifyChannel | null
  font_scale: number | null
  theme: string | null
  created_at: string
}

export interface Plant {
  id: string
  name: string
  category: PlantCategory
  description: string | null
  image_url: string | null
  updated_at: string
}

export interface Variety {
  id: string
  plant_id: string
  name: string
  trees_per_rai: number | null
  spacing_m: string | null
  price_per_tree: number | null
  sunlight: string | null
  water_note: string | null
  fertilizer_note: string | null
  harvest_start_year: number | null
  description: string | null
  verified: boolean
  approval_status?: ApprovalStatus
  rejection_reason?: string | null
  submitted_by?: string | null
  previous_snapshot?: Record<string, unknown> | null
  updated_at: string
}

export interface GrowthStage {
  id: string
  variety_id: string
  stage_order: number
  stage_name: string
  age_from_month: number | null
  age_to_month: number | null
  water_l_per_tree_week: number | null
  fertilizer_formula: string | null
  fertilizer_g_per_tree: number | null
  note: string | null
}

export interface GrowthMetric {
  id: string
  variety_id: string
  age_year: number
  height_cm: number | null
  canopy_cm: number | null
  yield_kg_per_tree: number | null
  water_l_per_week: number | null
  fertilizer_g_per_year: number | null
  cost_per_rai: number | null
}

export interface Garden {
  id: string
  user_id: string
  name: string
  plant_id: string | null
  variety_id: string | null
  area_rai: number | null
  tree_count: number | null
  planted_on: string | null
  location_note: string | null
  photo_url: string | null
  lat: number | null
  lon: number | null
  created_at: string
}

export interface GardenLog {
  id: string
  garden_id: string
  log_type: GardenLogType
  amount: number | null
  unit: string | null
  note: string | null
  photo_url: string | null
  logged_at: string
}

export interface Reminder {
  id: string
  user_id: string
  garden_id: string | null
  type: ReminderType
  title: string
  due_at: string
  repeat_days: number | null
  done: boolean
  source: string | null
}

export interface Disease {
  id: string
  name: string
  symptoms: string | null
  cause: string | null
  severity_guide: string | null
  prevention: string | null
  image_url: string | null
  verified: boolean
  approval_status?: ApprovalStatus
  rejection_reason?: string | null
  submitted_by?: string | null
  previous_snapshot?: Record<string, unknown> | null
}

export interface PlantDisease {
  plant_id: string
  disease_id: string
}

export interface Treatment {
  id: string
  disease_id: string
  severity: SeverityLevel | null
  method: string
  chemical_name: string | null
  dosage: string | null
  safety_warning: string | null
  duration_days: number | null
  step_order: number
}

export interface DiagnosisCase {
  id: string
  user_id: string
  garden_id: string | null
  plant_id: string | null
  image_url: string
  ai_disease_name: string | null
  disease_id: string | null
  severity: SeverityLevel | null
  ai_confidence: number | null
  ai_raw: Record<string, unknown> | null
  treatment_plan: TreatmentPlanStep[] | null
  status: DiagnosisStatus
  approval_status?: ApprovalStatus
  rejection_reason?: string | null
  created_at: string
}

export interface CaseFollowup {
  id: string
  case_id: string
  result_photo_url: string | null
  rating: number | null
  outcome: FollowupOutcome | null
  user_note: string | null
  confirmed_at: string
}

export interface KbApproved {
  id: string
  case_id: string
  disease_id: string | null
  summary: string | null
  approved_by: string | null
  approved_at: string
}

export interface LedgerEntry {
  id: string
  user_id: string
  garden_id: string | null
  entry_type: LedgerEntryType
  category: string | null
  amount: number
  note: string | null
  entry_date: string
  source: string | null
}

export interface FarmPlan {
  id: string
  user_id: string
  name: string | null
  variety_id: string | null
  area_rai: number | null
  tree_count: number | null
  inputs: Record<string, unknown> | null
  result: Record<string, unknown> | null
  summary_text: string | null
  created_at: string
}

export interface ChatMessage {
  id: string
  user_id: string
  role: ChatRole
  content: string
  context: Record<string, unknown> | null
  created_at: string
}

export interface PopularQuestion {
  question: string
  count: number
  updated_at: string
}

export interface UsageStat {
  id: number
  event: string | null
  user_id: string | null
  meta: Record<string, unknown> | null
  created_at: string
}

export interface MockNotification {
  id: string
  user_id: string | null
  channel: string | null
  message: string | null
  created_at: string
}

export interface Crop {
  id: string
  name_th: string
  category: 'พืชไร่' | 'พืชสวน' | 'ผักสวนครัว' | 'ไม้ผล'
  row_spacing_m: number | null
  col_spacing_m: number | null
  trees_per_rai: number | null
  price_per_tree: number | null
  fertilizer_g_per_tree: number | null
  water_l_per_tree_day: number | null
  yield_kg_per_rai: number | null
  harvest_days: number | null
  note: string | null
  created_at: string
}

export interface TelemetryEvent {
  id: number
  user_id: string | null
  session_id: string
  event_name: string
  feature: string
  status: 'ok' | 'warn' | 'error'
  meta: Record<string, unknown>
  created_at: string
}

export interface AiRequestLog {
  id: string
  user_id: string
  function_name: 'chat' | 'diagnose' | 'parse-ledger' | 'satellite-sync' | 'geoai-analyze'
  model_used: string | null
  status: 'ok' | 'rate_limited' | 'error'
  latency_ms: number | null
  error_code: string | null
  created_at: string
}

export interface GeoJsonPolygon {
  type: 'Polygon'
  coordinates: Array<Array<[number, number]>>
}

export type FarmCropType = 'rubber' | 'oil_palm' | 'durian' | 'fruit' | 'vegetable' | 'other'
export type RubberPhase = 'immature' | 'tapping' | 'old' | 'other'
export type AreaSource = 'polygon' | 'point_buffer' | 'manual'

export interface FarmPlot {
  id: string
  garden_id: string
  user_id: string
  plot_name: string
  crop_type: FarmCropType
  variety_name: string | null
  planting_year: number | null
  rubber_phase: RubberPhase
  province: string | null
  district: string | null
  subdistrict: string | null
  boundary_geojson: GeoJsonPolygon | null
  centroid_lat: number | null
  centroid_lon: number | null
  calculated_area_rai: number | null
  area_source: AreaSource
  notes: string | null
  created_at: string
  updated_at: string
}
