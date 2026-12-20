import type { GrowthMetric, GrowthStage, Plant, PlantCategory, Variety } from '../../types/db'

export type CategoryFilter = 'ทั้งหมด' | PlantCategory

export interface VarietySummary {
  id: string
  name: string
  verified: boolean
}

export interface PlantWithVarieties extends Plant {
  varieties: VarietySummary[]
}

export interface VarietyWithDetails extends Variety {
  growth_stages: GrowthStage[]
  growth_metrics: GrowthMetric[]
}

export interface PlantDetail extends Plant {
  varieties: VarietyWithDetails[]
}
