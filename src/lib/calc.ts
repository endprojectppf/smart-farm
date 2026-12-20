const SQM_PER_RAI = 1600
const KG_PER_BAG = 50

export interface TreeCalcResult {
  areaSqm: number
  treeCount: number
  estimatedCost: number
}

export interface FertilizerCalcResult {
  totalKg: number
  bags: number
  estimatedCost: number
}

export interface WaterCalcResult {
  litersPerDay: number
  totalLiters: number
  tanks200L: number
}

// คำนวณจำนวนต้นต่อพื้นที่ (1 ไร่ = 1,600 ตร.ม.)
export function calculateTreeCount(
  areaRai: number,
  rowSpacingM: number,
  colSpacingM: number,
  pricePerTree: number,
): TreeCalcResult | null {
  if (areaRai <= 0 || rowSpacingM <= 0 || colSpacingM <= 0) return null
  const areaSqm = areaRai * SQM_PER_RAI
  const treeCount = Math.floor(areaSqm / (rowSpacingM * colSpacingM))
  const estimatedCost = treeCount * Math.max(0, pricePerTree)
  return { areaSqm, treeCount, estimatedCost }
}

// คำนวณปริมาณปุ๋ยรวม (กก. และจำนวนกระสอบ 50 กก.)
export function calculateFertilizer(
  treeCount: number,
  gramsPerTree: number,
  pricePerBag: number,
): FertilizerCalcResult | null {
  if (treeCount <= 0 || gramsPerTree <= 0) return null
  const totalKg = (treeCount * gramsPerTree) / 1000
  const bags = Math.ceil(totalKg / KG_PER_BAG)
  const estimatedCost = bags * Math.max(0, pricePerBag)
  return { totalKg, bags, estimatedCost }
}

// คำนวณปริมาณน้ำที่ต้องใช้ (ต่อวัน, ต่อรอบ และเทียบถัง 200 ลิตร)
export function calculateWaterUsage(
  treeCount: number,
  litersPerTreeDay: number,
  days: number,
): WaterCalcResult | null {
  if (treeCount <= 0 || litersPerTreeDay <= 0 || days <= 0) return null
  const litersPerDay = treeCount * litersPerTreeDay
  const totalLiters = litersPerDay * days
  const tanks200L = totalLiters / 200
  return { litersPerDay, totalLiters, tanks200L }
}
