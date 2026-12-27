import type { ApprovalStatus, PlantCategory } from '../../types/db'

export type AdminSection = 'analytics' | 'approvals' | 'satellite' | 'health'

export function parseAdminSection(raw: string | null): AdminSection {
  if (raw === 'analytics' || raw === 'approvals' || raw === 'satellite' || raw === 'health') {
    return raw
  }
  return 'approvals'
}

export type AdminTab = 'approvals' | 'plants' | 'varieties' | 'diseases'

export interface AdminFeatureBreakdown {
  feature: string
  total_events: number
  unique_sessions: number
}

export interface AdminDailySeriesPoint {
  date: string
  active_sessions: number
  total_events: number
  errors: number
}

export interface AdminAnalyticsSummary {
  window_days: number
  dau: number
  wau: number
  mau: number
  events_period: number
  error_events_period: number
  registered_users: number
  total_gardens: number
  total_area_rai: number
  feature_breakdown: AdminFeatureBreakdown[]
  daily_series: AdminDailySeriesPoint[]
}

export interface AdminAiFunctionStat {
  function_name: string
  total: number
  errors: number
  rate_limited: number
  avg_latency_ms: number
}

export interface AdminSystemHealth {
  checked_at: string
  has_postgis: boolean
  has_telemetry_table: boolean
  pending_approvals: number
  ai_24h: {
    total: number
    errors: number
    rate_limited: number
    avg_latency_ms: number
    by_function: AdminAiFunctionStat[]
  }
}

export interface AdminSatelliteJobRow {
  id: string
  job_type: 'satellite_sync' | 'geoai_analyze'
  status: 'pending' | 'processing' | 'completed' | 'failed'
  source_mode: 'cdse' | 'demo_synthetic'
  error_message: string
  created_at: string
  finished_at: string | null
}

export interface AdminObservationRow {
  id: string
  plot_name: string
  anomaly_type: string | null
  severity: string | null
  verdict: 'confirmed_issue' | 'false_alarm_normal' | 'uncertain'
  observation_category?: string | null
  review_status?: 'pending_review' | 'validated_ground_truth' | 'rejected_noisy'
  observed_symptoms: string
  sub_location_note?: string
  observed_at: string
  created_at: string
  review_note?: string | null
}

export interface AdminSatelliteOverview {
  total_plots: number
  polygon_plots: number
  scenes_real: number
  scenes_demo: number
  total_scenes_30d?: number
  sufficient_scenes_30d?: number
  jobs_completed_30d: number
  jobs_failed_30d: number
  open_alerts: number
  anomalies_30d?: number
  observations_confirmed: number
  observations_false_alarm: number
  observations_pending_review?: number
  observations_validated_total?: number
  observations_rejected_noisy?: number
  recent_jobs: AdminSatelliteJobRow[]
  recent_observations?: AdminObservationRow[]
}

export type ApprovalItemType = 'variety' | 'disease' | 'diagnosis_case'

export interface ApprovalQueueItem {
  item_type: ApprovalItemType
  item_id: string
  title: string
  subtitle: string
  approval_status: ApprovalStatus
  rejection_reason: string | null
  submitted_at: string
  submitter_id: string | null
  submitter_name: string
  submitter_email: string | null
  submitter_joined_at: string | null
  image_url: string | null
  payload: Record<string, string>
  previous_snapshot: Record<string, string> | null
}

export interface ApprovalLogEntry {
  id: string
  action: 'approved' | 'rejected'
  reason: string | null
  admin_name: string
  created_at: string
}

export const APPROVAL_TYPE_LABELS: Record<ApprovalItemType, string> = {
  variety: 'สายพันธุ์พืช',
  disease: 'โรคพืช',
  diagnosis_case: 'เคสหมอพืช AI',
}

export const APPROVAL_STATUS_LABELS: Record<ApprovalStatus, string> = {
  pending: 'รออนุมัติ',
  approved: 'อนุมัติแล้ว',
  rejected: 'ปฏิเสธ',
}

export interface AdminVarietyRow {
  id: string
  plant_id: string
  name: string
  verified: boolean
  plants: { name: string } | null
}

export interface CreatePlantInput {
  name: string
  category: PlantCategory
  description: string
}

export interface CreateDiseaseInput {
  name: string
  symptoms: string
  prevention: string
}
