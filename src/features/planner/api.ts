import { isSupabaseConfigured, supabase } from '../../lib/supabase'
import type { CreateFarmPlanInput, FarmPlanWithVariety, VarietyOption } from './types'

export function mapPlannerError(err: unknown): string {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return 'เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่นะ'
  }
  const msg = err instanceof Error ? err.message.toLowerCase() : ''
  if (msg.includes('failed to fetch') || msg.includes('network')) {
    return 'เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่นะ'
  }
  return 'ไม่สามารถจัดการแผนทำไร่ได้ในขณะนี้ ลองใหม่อีกครั้งนะ'
}

export async function fetchVarietyOptions(): Promise<VarietyOption[]> {
  if (!isSupabaseConfigured) return []
  const { data, error } = await supabase
    .from('varieties')
    .select('id, name, trees_per_rai, price_per_tree, plants(name)')
    .order('name', { ascending: true })
  if (error) throw error
  return (data ?? []) as unknown as VarietyOption[]
}

export async function fetchFarmPlans(userId: string): Promise<FarmPlanWithVariety[]> {
  if (!isSupabaseConfigured) return []
  const { data, error } = await supabase
    .from('farm_plans')
    .select('*, varieties(name, plants(name))')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as unknown as FarmPlanWithVariety[]
}

export async function createFarmPlan(input: CreateFarmPlanInput): Promise<void> {
  const totalCost = input.treeCount * input.seedlingCost + input.areaRai * input.careCostPerRai
  const totalYieldKg = input.treeCount * input.expectedYieldKgPerTree
  const estimatedRevenue = totalYieldKg * input.expectedPricePerKg
  const estimatedProfit = estimatedRevenue - totalCost

  const summaryText = `ปลูก ${input.treeCount.toLocaleString()} ต้น บนพื้นที่ ${input.areaRai} ไร่ ทุนรวม ${totalCost.toLocaleString()} บาท คาดหวังรายได้ ${estimatedRevenue.toLocaleString()} บาท`

  const { error } = await supabase.from('farm_plans').insert({
    user_id: input.userId,
    name: input.name.trim() || 'แผนทำไร่ใหม่',
    variety_id: input.varietyId || null,
    area_rai: input.areaRai,
    tree_count: input.treeCount,
    inputs: {
      seedlingCost: input.seedlingCost,
      careCostPerRai: input.careCostPerRai,
      expectedYieldKgPerTree: input.expectedYieldKgPerTree,
      expectedPricePerKg: input.expectedPricePerKg,
    },
    result: {
      totalCost,
      totalYieldKg,
      estimatedRevenue,
      estimatedProfit,
    },
    summary_text: summaryText,
  })
  if (error) throw error
}

export async function deleteFarmPlan(id: string, userId: string): Promise<void> {
  const { error } = await supabase.from('farm_plans').delete().eq('id', id).eq('user_id', userId)
  if (error) throw error
}
