import type { FarmPlan } from '../../types/db'

export interface VarietyOption {
  id: string
  name: string
  trees_per_rai: number | null
  price_per_tree: number | null
  plants: { name: string } | null
}

export interface CreateFarmPlanInput {
  userId: string
  name: string
  varietyId: string | null
  areaRai: number
  treeCount: number
  seedlingCost: number
  careCostPerRai: number
  expectedYieldKgPerTree: number
  expectedPricePerKg: number
}

export interface FarmPlanWithVariety extends FarmPlan {
  varieties: { name: string; plants: { name: string } | null } | null
}
