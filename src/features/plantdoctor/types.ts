import type { DiagnosisCase, SeverityLevel } from '../../types/db'

export interface DiagnoseResponse {
  disease_name?: string
  severity?: SeverityLevel
  confidence?: number
  steps?: string[]
  error?: string
  message?: string
}

export interface DiagnosisResultView {
  diseaseName: string
  severity: SeverityLevel
  confidence: number | null
  steps: string[]
  plantName: string | null
  symptoms: string | null
  imageUrl: string | null
}

export interface SubmitDiagnosisResult {
  aiReady: boolean
  message: string
  result?: DiagnosisResultView
  historyWarning?: string | null
}

export interface DiagnosisCaseItem extends DiagnosisCase {
  plants: { name: string } | null
}

export const SEVERITY_LABELS: Record<SeverityLevel, string> = {
  low: 'เล็กน้อย',
  medium: 'ปานกลาง',
  high: 'รุนแรง',
}
