import { resolvePrivateStorageUrl } from '../../lib/storageUrl'
import { isSupabaseConfigured, supabase } from '../../lib/supabase'
import type { Disease, Plant } from '../../types/db'
import type {
  AdminAnalyticsSummary,
  AdminSatelliteOverview,
  AdminSystemHealth,
  AdminVarietyRow,
  ApprovalItemType,
  ApprovalLogEntry,
  ApprovalQueueItem,
  CreateDiseaseInput,
  CreatePlantInput,
} from './types'

export function mapAdminError(err: unknown): string {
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
  if (msg.includes('forbidden') || msg.includes('row-level security') || msg.includes('permission')) {
    return 'ไม่มีสิทธิ์ดำเนินการ (ต้องเป็นบัญชีแอดมินเท่านั้น)'
  }
  if (msg.includes('reason_required')) {
    return 'กรุณาระบุเหตุผลเมื่อปฏิเสธรายการ'
  }
  if (msg.includes('get_admin_approval_queue') || msg.includes('could not find the function')) {
    return 'ฐานข้อมูลยังไม่อัปเดต กรุณารันไฟล์ SQL Migration ใน Supabase ก่อนนะ'
  }
  return 'ไม่สามารถทำรายการแอดมินได้ ลองใหม่อีกครั้งนะ'
}

export async function fetchAdminAnalyticsSummary(days = 14): Promise<AdminAnalyticsSummary> {
  if (!isSupabaseConfigured) {
    return {
      window_days: days,
      dau: 0,
      wau: 0,
      mau: 0,
      events_period: 0,
      error_events_period: 0,
      registered_users: 0,
      total_gardens: 0,
      total_area_rai: 0,
      feature_breakdown: [],
      daily_series: [],
    }
  }
  const { data, error } = await supabase.rpc('get_admin_analytics_summary', { p_days: days })
  if (error) throw error
  return data as AdminAnalyticsSummary
}

export async function fetchAdminSystemHealth(): Promise<AdminSystemHealth> {
  if (!isSupabaseConfigured) {
    return {
      checked_at: new Date().toISOString(),
      has_postgis: false,
      has_telemetry_table: false,
      pending_approvals: 0,
      ai_24h: {
        total: 0,
        errors: 0,
        rate_limited: 0,
        avg_latency_ms: 0,
        by_function: [],
      },
    }
  }
  const { data, error } = await supabase.rpc('get_admin_system_health')
  if (error) throw error
  return data as AdminSystemHealth
}

export async function fetchAdminSatelliteOverview(): Promise<AdminSatelliteOverview> {
  if (!isSupabaseConfigured) {
    return {
      total_plots: 0,
      polygon_plots: 0,
      scenes_real: 0,
      scenes_demo: 0,
      total_scenes_30d: 0,
      sufficient_scenes_30d: 0,
      jobs_completed_30d: 0,
      jobs_failed_30d: 0,
      open_alerts: 0,
      anomalies_30d: 0,
      observations_confirmed: 0,
      observations_false_alarm: 0,
      observations_pending_review: 0,
      observations_validated_total: 0,
      observations_rejected_noisy: 0,
      recent_jobs: [],
      recent_observations: [],
    }
  }
  const { data, error } = await supabase.rpc('get_admin_satellite_overview')
  if (error) throw error
  return data as AdminSatelliteOverview
}

export async function reviewFieldObservation(params: {
  obsId: string
  reviewStatus: 'validated_ground_truth' | 'rejected_noisy' | 'pending_review'
  reviewNote?: string
}): Promise<void> {
  const { error } = await supabase.rpc('review_field_observation', {
    p_obs_id: params.obsId,
    p_review_status: params.reviewStatus,
    p_review_note: params.reviewNote?.trim() || null,
  })
  if (error) throw error
}

export async function fetchApprovalQueue(): Promise<ApprovalQueueItem[]> {
  const { data, error } = await supabase.rpc('get_admin_approval_queue')
  if (error) throw error
  const items = (data ?? []) as ApprovalQueueItem[]
  return await Promise.all(
    items.map(async (item) => ({
      ...item,
      image_url: item.image_url
        ? await resolvePrivateStorageUrl(item.image_url, 'case-photos')
        : null,
    })),
  )
}

export async function fetchApprovalLogs(
  itemType: ApprovalItemType,
  itemId: string,
): Promise<ApprovalLogEntry[]> {
  const { data, error } = await supabase.rpc('get_admin_approval_logs', {
    p_item_type: itemType,
    p_item_id: itemId,
  })
  if (error) throw error
  return (data ?? []) as ApprovalLogEntry[]
}

export async function processApprovalAction(params: {
  itemType: ApprovalItemType
  itemId: string
  action: 'approved' | 'rejected'
  reason?: string
}): Promise<void> {
  const { error } = await supabase.rpc('process_approval', {
    p_item_type: params.itemType,
    p_item_id: params.itemId,
    p_action: params.action,
    p_reason: params.reason?.trim() || null,
  })
  if (error) throw error
}

export async function fetchAdminPlants(): Promise<Plant[]> {
  const { data, error } = await supabase.from('plants').select('*').order('name')
  if (error) throw error
  return (data ?? []) as Plant[]
}

export async function createAdminPlant(input: CreatePlantInput): Promise<void> {
  const { error } = await supabase.from('plants').insert({
    name: input.name.trim(),
    category: input.category,
    description: input.description.trim() || null,
  })
  if (error) throw error
}

export async function deleteAdminPlant(id: string): Promise<void> {
  const { error } = await supabase.from('plants').delete().eq('id', id)
  if (error) throw error
}

export async function fetchAdminVarieties(): Promise<AdminVarietyRow[]> {
  const { data, error } = await supabase
    .from('varieties')
    .select('id, plant_id, name, verified, plants(name)')
    .order('name')
  if (error) throw error
  return (data ?? []) as unknown as AdminVarietyRow[]
}

export async function deleteAdminVariety(id: string): Promise<void> {
  const { error } = await supabase.from('varieties').delete().eq('id', id)
  if (error) throw error
}

export async function fetchAdminDiseases(): Promise<Disease[]> {
  const { data, error } = await supabase.from('diseases').select('*').order('name')
  if (error) throw error
  return (data ?? []) as Disease[]
}

export async function createAdminDisease(input: CreateDiseaseInput): Promise<void> {
  const { error } = await supabase.from('diseases').insert({
    name: input.name.trim(),
    symptoms: input.symptoms.trim() || null,
    prevention: input.prevention.trim() || null,
    verified: false,
  })
  if (error) throw error
}

export async function deleteAdminDisease(id: string): Promise<void> {
  const { error } = await supabase.from('diseases').delete().eq('id', id)
  if (error) throw error
}
