import type { Crop } from '../../types/db'

export type CalculatorTab = 'trees' | 'fertilizer' | 'water'

/** จับคู่ชนิดพืชจากพารามิเตอร์ URL (?crop=...) หรือชื่อพืชในแปลงกับรายการพืชแนะนำ */
export function findMatchingCrop(crops: Crop[], cropQuery: string | null | undefined): Crop | null {
  const q = cropQuery?.trim().toLowerCase()
  if (!q || crops.length === 0) return null
  const exact = crops.find((c) => c.name_th.trim().toLowerCase() === q)
  if (exact) return exact
  return (
    crops.find(
      (c) =>
        c.name_th.trim().toLowerCase().includes(q) || q.includes(c.name_th.trim().toLowerCase()),
    ) ?? null
  )
}
