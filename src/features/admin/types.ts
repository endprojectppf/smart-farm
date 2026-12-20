import type { ApprovalStatus, PlantCategory } from '../../types/db'

export type AdminTab = 'approvals' | 'plants' | 'varieties' | 'diseases'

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
