import type { AnomalySeverity, AnomalyType, FarmCropType, RubberPhase } from '../types/db'

export interface IndexReadingInput {
  observed_date: string
  ndvi_mean: number | null
  ndvi_std?: number | null
  ndmi_mean: number | null
  cloud_cover_pct?: number | null
  valid_pixel_ratio?: number | null
  rainfall_mm_7d?: number | null
}

export interface GeoAiDeterministicResult {
  anomalyType: AnomalyType
  severity: AnomalySeverity
  confidence: number
  zScoreNdvi: number | null
  deltaNdvi: number | null
  deltaNdmi: number | null
  ndviMean: number | null
  ndmiMean: number | null
  spatialStdNdvi: number | null
  baselineNdvi: number | null
  baselineNdmi: number | null
  baselinePctDiff: number | null
  baselineSource: 'same_plot_same_season' | 'same_plot_history' | 'crop_phase_default'
  processingVersion: string
  multiPassConfirmed: boolean
  sufficientData: boolean
  priorityNote: string
  seasonalNote: string
  ruleSummary: string
  recommendedActions: string[]
}

export const GEOAI_PROCESSING_VERSION = 's2-geoai-v3.2'
export const GEOAI_PRIORITY_DISCLAIMER =
  'ผล GeoAI เป็นการจัดลำดับความสำคัญจุดที่น่าติดตามจากดัชนีดาวเทียม ไม่ใช่คำวินิจฉัยโรคพืช'

export const OBSERVATION_CATEGORY_LABELS: Record<string, string> = {
  no_issue: 'ปกติ / ไม่พบอาการผิดปกติ',
  wintering: 'ผลัดใบตามฤดูกาล (Wintering)',
  yellow_leaf: 'ใบเหลือง / อาการคล้ายโรคใบ',
  localized_damage: 'เสียหายเฉพาะจุด / น้ำขัง / ล้มพับ',
  uncertain: 'ยังไม่แน่ใจ (ขอติดตามต่อ)',
}

export const ANOMALY_TYPE_LABELS: Record<AnomalyType, string> = {
  healthy: 'สุขภาพแปลงปกติ',
  seasonal_wintering: 'ช่วงผลัดใบตามฤดูกาล (ปกติของยางพารา)',
  water_stress: 'สัญญาณขาดน้ำ / ความชื้นทรงพุ่มลดลง',
  canopy_decline: 'ความหนาแน่นใบลดลงผิดสังเกต',
  patch_stress: 'ความผิดปกติเป็นหย่อมภายในแปลง (ควรเดินสำรวจจุดเสี่ยง)',
  cloudy_uncertain: 'เมฆปกคลุมสูง ข้อมูลดาวเทียมไม่ชัด',
}

export const SEVERITY_META: Record<
  AnomalySeverity,
  { label: string; badgeClass: string; borderClass: string }
> = {
  normal: {
    label: 'ปกติ',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
    borderClass: 'border-emerald-200 dark:border-emerald-900/60',
  },
  watch: {
    label: 'เฝ้าระวัง',
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
    borderClass: 'border-amber-200 dark:border-amber-900/60',
  },
  alert: {
    label: 'ผิดปกติ',
    badgeClass: 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300',
    borderClass: 'border-orange-200 dark:border-orange-900/60',
  },
  critical: {
    label: 'เร่งด่วน',
    badgeClass: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300',
    borderClass: 'border-red-200 dark:border-red-900/60',
  },
}

export function interpretNdvi(
  ndvi: number | null | undefined,
  phase: RubberPhase = 'tapping',
): { label: string; colorClass: string; hint: string } {
  if (ndvi == null || !Number.isFinite(ndvi)) {
    return { label: 'ไม่มีข้อมูล', colorClass: 'text-stone-500', hint: 'รอข้อมูลดาวเทียม' }
  }
  const lowCut = phase === 'immature' ? 0.32 : 0.45
  const goodCut = phase === 'immature' ? 0.5 : 0.65

  if (ndvi >= goodCut) {
    return {
      label: 'ทรงพุ่มเขียวสมบูรณ์',
      colorClass: 'text-emerald-700 dark:text-emerald-400',
      hint: 'เรือนยอดแน่นและสังเคราะห์แสงได้ดี',
    }
  }
  if (ndvi >= lowCut) {
    return {
      label: 'ปานกลาง / เฝ้าระวัง',
      colorClass: 'text-amber-700 dark:text-amber-400',
      hint: phase === 'immature' ? 'ยางเล็กทรงพุ่มยังไม่ปิดเต็มแปลง' : 'เรือนยอดโปร่งลงเล็กน้อยหรือเข้าสู่ช่วงผลัดใบ',
    }
  }
  return {
    label: 'ความเขียวต่ำ',
    colorClass: 'text-red-700 dark:text-red-400',
    hint: 'ควรตรวจสาเหตุ (เมฆรบกวน ผลัดใบ ขาดน้ำ หรือใบร่วงเป็นหย่อม)',
  }
}

export function interpretNdmi(ndmi: number | null | undefined): {
  label: string
  colorClass: string
  hint: string
} {
  if (ndmi == null || !Number.isFinite(ndmi)) {
    return { label: 'ไม่มีข้อมูล', colorClass: 'text-stone-500', hint: 'รอข้อมูลดาวเทียม' }
  }
  if (ndmi >= 0.15) {
    return {
      label: 'ความชื้นทรงพุ่มดี',
      colorClass: 'text-sky-700 dark:text-sky-400',
      hint: 'ใบชุ่มน้ำ ไม่พบสัญญาณแล้ง',
    }
  }
  if (ndmi >= 0.02) {
    return {
      label: 'ชื้นปานกลาง',
      colorClass: 'text-amber-700 dark:text-amber-400',
      hint: 'ความชื้นลดลงเล็กน้อย ควรติดตามฝนช่วงสัปดาห์หน้า',
    }
  }
  return {
    label: 'ความชื้นต่ำ (เสี่ยงแล้ง)',
    colorClass: 'text-red-700 dark:text-red-400',
    hint: 'ใบขาดความชื้น สังเกตสภาพดินและวัชพืชคลุมดิน',
  }
}

/**
 * ช่วงผลัดใบ (Wintering) ของยางพาราในภาคใต้ไทยมักอยู่ช่วงเดือน ม.ค.–มี.ค.
 */
export function isSouthernRubberWinteringDate(isoDate: string): boolean {
  const month = Number.parseInt(isoDate.slice(5, 7), 10)
  return month >= 1 && month <= 3
}

function roundNum(val: number, digits: number): number {
  const factor = 10 ** digits
  return Math.round(val * factor) / factor
}

function medianNum(vals: number[]): number | null {
  if (vals.length === 0) return null
  const sorted = [...vals].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
}

function getDefaultBaseline(
  cropType: FarmCropType,
  rubberPhase: RubberPhase,
): { ndvi: number; ndmi: number } {
  if (cropType === 'rubber') {
    if (rubberPhase === 'immature') return { ndvi: 0.48, ndmi: 0.1 }
    if (rubberPhase === 'old') return { ndvi: 0.63, ndmi: 0.12 }
    return { ndvi: 0.66, ndmi: 0.13 }
  }
  if (cropType === 'oil_palm') return { ndvi: 0.68, ndmi: 0.16 }
  if (cropType === 'durian' || cropType === 'fruit') return { ndvi: 0.62, ndmi: 0.12 }
  return { ndvi: 0.58, ndmi: 0.11 }
}

function isClearScene(row: IndexReadingInput): boolean {
  const validRatio = row.valid_pixel_ratio ?? 1
  const cloudPct = row.cloud_cover_pct ?? 0
  return validRatio >= 0.4 && cloudPct <= 65
}

/**
 * เครื่องยนต์วิเคราะห์ GeoAI เชิงสถิติและกฎเกษตรภาคใต้ (Deterministic — ไม่ใช้ LLM เดาดัชนี)
 * ใช้ Context-aware Plot Baseline (ค่าฐานจากแปลงเดียวกันโดยคัดเมฆออก) + Multi-pass Confirmation
 */
export function analyzePlotTimeSeries(
  seriesAsc: IndexReadingInput[],
  context: {
    cropType: FarmCropType
    rubberPhase: RubberPhase
    recentRainfallMm7d?: number | null
  },
): GeoAiDeterministicResult {
  const validSeries = seriesAsc.filter((s) => s.ndvi_mean != null && Number.isFinite(s.ndvi_mean))
  const latest = validSeries[validSeries.length - 1]
  const fallbackBase = getDefaultBaseline(context.cropType, context.rubberPhase)

  if (!latest || latest.ndvi_mean == null) {
    return {
      anomalyType: 'cloudy_uncertain',
      severity: 'watch',
      confidence: 0.2,
      zScoreNdvi: null,
      deltaNdvi: null,
      deltaNdmi: null,
      ndviMean: null,
      ndmiMean: null,
      spatialStdNdvi: null,
      baselineNdvi: fallbackBase.ndvi,
      baselineNdmi: fallbackBase.ndmi,
      baselinePctDiff: null,
      baselineSource: 'crop_phase_default',
      processingVersion: GEOAI_PROCESSING_VERSION,
      multiPassConfirmed: false,
      sufficientData: false,
      priorityNote: GEOAI_PRIORITY_DISCLAIMER,
      seasonalNote: 'ยังไม่มีข้อมูลภาพดาวเทียมที่ปลอดเมฆเพียงพอ',
      ruleSummary: 'ยังไม่สามารถคำนวณค่าสถิติได้เนื่องจากขาดรอบข้อมูลปลอดเมฆ',
      recommendedActions: [
        'กดดึงข้อมูลดาวเทียมในช่วงวันที่ฟ้าเปิดหรือช่วงไม่มีฝนตกชุก',
        'บันทึกกิจกรรมหรืออาการที่พบในแปลงไว้เทียบกับภาพรอบถัดไป',
      ],
    }
  }

  // ใช้เฉพาะรอบข้อมูลที่ผ่านเกณฑ์คุณภาพ (valid_pixel_ratio >= 0.40 และเมฆ <= 65%) สร้าง Baseline
  const priorClear = validSeries.slice(0, -1).filter(isClearScene)
  const latestMonth = Number.parseInt(latest.observed_date.slice(5, 7), 10)
  const latestYear = Number.parseInt(latest.observed_date.slice(0, 4), 10)

  const sameSeasonPrior = priorClear.filter((b) => {
    const bMonth = Number.parseInt(b.observed_date.slice(5, 7), 10)
    const bYear = Number.parseInt(b.observed_date.slice(0, 4), 10)
    const monthDiff = Math.min(Math.abs(bMonth - latestMonth), 12 - Math.abs(bMonth - latestMonth))
    return bYear !== latestYear && monthDiff <= 1
  })

  const baselinePool =
    sameSeasonPrior.length >= 2
      ? sameSeasonPrior
      : priorClear.length >= 2
        ? priorClear
        : []

  const baselineSource: GeoAiDeterministicResult['baselineSource'] =
    sameSeasonPrior.length >= 2
      ? 'same_plot_same_season'
      : priorClear.length >= 2
        ? 'same_plot_history'
        : 'crop_phase_default'

  const baselineNdviRaw =
    baselinePool.length >= 2
      ? medianNum(baselinePool.map((b) => b.ndvi_mean!))
      : fallbackBase.ndvi
  const baselineNdvi = roundNum(baselineNdviRaw ?? fallbackBase.ndvi, 4)

  const clearNdmiVals = baselinePool
    .map((b) => b.ndmi_mean)
    .filter((v): v is number => v != null && Number.isFinite(v))
  const baselineNdmi = roundNum(
    clearNdmiVals.length >= 2 ? (medianNum(clearNdmiVals) ?? fallbackBase.ndmi) : fallbackBase.ndmi,
    4,
  )

  const prevClear = priorClear.length >= 1 ? priorClear[priorClear.length - 1] : null
  const ndviMean = roundNum(latest.ndvi_mean, 4)
  const ndmiMean = latest.ndmi_mean != null ? roundNum(latest.ndmi_mean, 4) : null
  const spatialStdNdvi = latest.ndvi_std != null ? roundNum(latest.ndvi_std, 4) : null
  const deltaNdvi =
    prevClear?.ndvi_mean != null ? roundNum(latest.ndvi_mean - prevClear.ndvi_mean, 4) : null
  const deltaNdmi =
    prevClear?.ndmi_mean != null && latest.ndmi_mean != null
      ? roundNum(latest.ndmi_mean - prevClear.ndmi_mean, 4)
      : null
  const baselinePctDiff =
    baselineNdvi > 0 ? roundNum(((ndviMean - baselineNdvi) / baselineNdvi) * 100, 1) : null

  let zScoreNdvi: number | null = null
  if (baselinePool.length >= 3) {
    const vals = baselinePool.map((b) => b.ndvi_mean!)
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length
    const variance = vals.reduce((acc, v) => acc + (v - mean) ** 2, 0) / vals.length
    const sd = Math.max(0.03, Math.sqrt(variance))
    zScoreNdvi = roundNum((latest.ndvi_mean - mean) / sd, 2)
  }

  const validRatio = latest.valid_pixel_ratio ?? 1
  const cloudPct = latest.cloud_cover_pct ?? 0
  const sufficientData = isClearScene(latest)
  const rain7d = context.recentRainfallMm7d ?? latest.rainfall_mm_7d ?? null
  const isWintering =
    context.cropType === 'rubber' &&
    context.rubberPhase !== 'immature' &&
    isSouthernRubberWinteringDate(latest.observed_date)

  // Multi-pass persistence: ตรวจว่าค่าต่ำ/ลดลงต่อเนื่อง >= 2 รอบปลอดเมฆหรือไม่ เพื่อลด False Alarm จาก Noise รอบเดียว
  const latestBelowBaseline = baselineNdvi - ndviMean >= 0.06
  const prevBelowBaseline =
    prevClear?.ndvi_mean != null && baselineNdvi - prevClear.ndvi_mean >= 0.05
  const multiPassConfirmed = Boolean(
    sufficientData &&
      prevClear &&
      ((latestBelowBaseline && prevBelowBaseline) ||
        (deltaNdvi != null && deltaNdvi <= -0.05 && baselinePctDiff != null && baselinePctDiff <= -10)),
  )

  const baselineLabel =
    baselineSource === 'same_plot_same_season'
      ? 'ค่าฐานฤดูกาลเดียวกันของแปลง'
      : baselineSource === 'same_plot_history'
        ? 'ค่าฐานประวัติแปลง (Median ปลอดเมฆ)'
        : 'ค่ามาตรฐานตามชนิดพืช/อายุยาง'

  const seasonalNote = isWintering
    ? 'ช่วง ม.ค.–มี.ค. เป็นฤดูผลัดใบยางพาราภาคใต้ ระบบจะเทียบค่าฐานแปลงและการกระจายตัวในแปลง (SD) เพื่อไม่เหมารวมทุกกรณีเป็นปกติ'
    : context.cropType === 'rubber' && context.rubberPhase === 'immature'
      ? 'ยางพาราอายุน้อย (ทรงพุ่มยังไม่ปิด) ค่าดัชนีสะท้อนทั้งยอดยางและพืชคลุมดินระหว่างแถว'
      : `อยู่นอกช่วงผลัดใบปกติ • ใช้${baselineLabel} (NDVI ${baselineNdvi.toFixed(2)})`

  // กฎที่ 1: ภาพมีเมฆหรือพิกเซลใช้งานได้ต่ำเกินไป (< 40%)
  if (!sufficientData) {
    return {
      anomalyType: 'cloudy_uncertain',
      severity: 'watch',
      confidence: 0.35,
      zScoreNdvi,
      deltaNdvi,
      deltaNdmi,
      ndviMean,
      ndmiMean,
      spatialStdNdvi,
      baselineNdvi,
      baselineNdmi,
      baselinePctDiff,
      baselineSource,
      processingVersion: GEOAI_PROCESSING_VERSION,
      multiPassConfirmed: false,
      sufficientData: false,
      priorityNote: GEOAI_PRIORITY_DISCLAIMER,
      seasonalNote,
      ruleSummary: `ภาพรอบล่าสุด (${latest.observed_date}) มีเมฆรบกวน ${cloudPct.toFixed(0)}% และพิกเซลใช้ได้ ${(validRatio * 100).toFixed(0)}% (ต่ำกว่าเกณฑ์ 40%) จึงยังไม่นำมาสรุปความผิดปกติ`,
      recommendedActions: [
        'รอภาพดาวเทียมรอบถัดไปที่พิกเซลใช้ได้อย่างน้อย 40% ก่อนตัดสินใจใส่ปุ๋ยหรือพ่นยา',
        'ใช้พยากรณ์อากาศ 7 วันวางแผนช่วงเข้าตรวจแปลง',
      ],
    }
  }

  // กฎที่ 2: ช่วงผลัดใบยางพารา (แยกการผลัดใบสม่ำเสมอออกจากอาการผิดปกติจริง)
  const highSpatialPatchiness = spatialStdNdvi != null && spatialStdNdvi >= 0.14
  const severeDropVsBaseline = baselineNdvi - ndviMean > 0.24
  if (isWintering && !highSpatialPatchiness && ndviMean >= 0.38 && !severeDropVsBaseline) {
    return {
      anomalyType: 'seasonal_wintering',
      severity: 'normal',
      confidence: 0.82,
      zScoreNdvi,
      deltaNdvi,
      deltaNdmi,
      ndviMean,
      ndmiMean,
      spatialStdNdvi,
      baselineNdvi,
      baselineNdmi,
      baselinePctDiff,
      baselineSource,
      processingVersion: GEOAI_PROCESSING_VERSION,
      multiPassConfirmed: false,
      sufficientData: true,
      priorityNote: GEOAI_PRIORITY_DISCLAIMER,
      seasonalNote,
      ruleSummary: `NDVI เฉลี่ย ${ndviMean.toFixed(2)} (เทียบค่าฐาน ${baselineNdvi.toFixed(2)}) สอดคล้องกับการผลัดใบสม่ำเสมอทั้งแปลงในช่วง ม.ค.–มี.ค. (SD ${spatialStdNdvi?.toFixed(2) ?? '-'})`,
      recommendedActions: [
        'ถือเป็นพฤติกรรมตามฤดูกาลของยางพารา ยังไม่พบจุดผิดปกติเฉพาะหย่อม',
        'หากสังเกตเห็นบางจุดร่วงผิดปกติกว่าโซนอื่น ควรกดบันทึกผลตรวจภาคสนามเพื่อแยกกรณีเฉพาะหย่อม',
      ],
    }
  }

  // กฎที่ 3: ผิดปกติเป็นหย่อมชัดเจน (Patch Stress — Spatial Std สูง + ลดลงเทียบฐานแปลงหรือรอบก่อน)
  if (
    highSpatialPatchiness &&
    ((deltaNdvi != null && deltaNdvi <= -0.06) ||
      (zScoreNdvi != null && zScoreNdvi <= -1.5) ||
      (baselinePctDiff != null && baselinePctDiff <= -12))
  ) {
    const severeDrop =
      (zScoreNdvi != null && zScoreNdvi <= -2.2) ||
      (deltaNdvi != null && deltaNdvi <= -0.14) ||
      (baselinePctDiff != null && baselinePctDiff <= -20)
    const severity: AnomalySeverity =
      severeDrop && multiPassConfirmed ? 'critical' : multiPassConfirmed || severeDrop ? 'alert' : 'watch'
    return {
      anomalyType: 'patch_stress',
      severity,
      confidence: multiPassConfirmed ? 0.88 : 0.74,
      zScoreNdvi,
      deltaNdvi,
      deltaNdmi,
      ndviMean,
      ndmiMean,
      spatialStdNdvi,
      baselineNdvi,
      baselineNdmi,
      baselinePctDiff,
      baselineSource,
      processingVersion: GEOAI_PROCESSING_VERSION,
      multiPassConfirmed,
      sufficientData: true,
      priorityNote: GEOAI_PRIORITY_DISCLAIMER,
      seasonalNote,
      ruleSummary: `พบความแปรปรวนภายในแปลงสูง (SD ${spatialStdNdvi?.toFixed(2)}) ร่วมกับ NDVI ${ndviMean.toFixed(2)} (เทียบฐานแปลง ${baselineNdvi.toFixed(2)}, ${baselinePctDiff != null ? `${baselinePctDiff}%` : '-'}, Z=${zScoreNdvi ?? '-'}) ${multiPassConfirmed ? 'ยืนยันต่อเนื่อง ≥ 2 รอบภาพ' : 'ตรวจพบรอบล่าสุด'}`,
      recommendedActions: [
        'เดินสำรวจแปลงเฉพาะโซนที่ทรงพุ่มโปร่งหรือสีใบต่างจากจุดอื่น (ยังไม่ใช่การวินิจฉัยโรคจนกว่าจะเห็นอาการจริง)',
        'ตรวจอาการราก/ใบ/น้ำขังแล้วระบุโซนย่อยในแบบฟอร์มยืนยันภาคสนาม',
      ],
    }
  }

  // กฎที่ 4: ความชื้นทรงพุ่มลดลง (Water Stress — NDMI ต่ำกว่าฐานแปลงหรือต่ำกว่าเกณฑ์ + ฝน 7 วันน้อย)
  const prevDry = prevClear?.ndmi_mean != null && prevClear.ndmi_mean < 0.03
  if (
    ndmiMean != null &&
    (ndmiMean < 0.02 ||
      (deltaNdmi != null && deltaNdmi <= -0.08) ||
      ndmiMean <= baselineNdmi - 0.12) &&
    (rain7d == null || rain7d < 25)
  ) {
    const confirmedDry = multiPassConfirmed || (prevDry && ndmiMean < 0.02)
    const severity: AnomalySeverity = ndmiMean < -0.03 && confirmedDry ? 'alert' : 'watch'
    return {
      anomalyType: 'water_stress',
      severity,
      confidence: confirmedDry ? 0.8 : 0.68,
      zScoreNdvi,
      deltaNdvi,
      deltaNdmi,
      ndviMean,
      ndmiMean,
      spatialStdNdvi,
      baselineNdvi,
      baselineNdmi,
      baselinePctDiff,
      baselineSource,
      processingVersion: GEOAI_PROCESSING_VERSION,
      multiPassConfirmed: confirmedDry,
      sufficientData: true,
      priorityNote: GEOAI_PRIORITY_DISCLAIMER,
      seasonalNote,
      ruleSummary: `ความชื้นทรงพุ่ม NDMI ${ndmiMean.toFixed(2)} (ค่าฐาน ${baselineNdmi.toFixed(2)}, Δ=${deltaNdmi?.toFixed(2) ?? '-'}) ร่วมกับฝน 7 วัน ${rain7d != null ? `${rain7d.toFixed(1)} มม.` : 'น้อย'}`,
      recommendedActions: [
        'ตรวจความชื้นดินและคลุมโคนด้วยเศษใบไม้/ฟาง (โดยเฉพาะยางเล็กหรือทุเรียน)',
        'หลีกเลี่ยงการใส่ปุ๋ยเคมีปริมาณมากขณะดินแห้งจัด',
      ],
    }
  }

  // กฎที่ 5: ความเขียวลดลงภาพรวมเทียบค่าฐานของแปลง
  if (
    (zScoreNdvi != null && zScoreNdvi <= -1.5) ||
    (deltaNdvi != null && deltaNdvi <= -0.09) ||
    (baselinePctDiff != null && baselinePctDiff <= -14)
  ) {
    const isStrongDrop =
      (zScoreNdvi != null && zScoreNdvi <= -2.2) ||
      (deltaNdvi != null && deltaNdvi <= -0.15) ||
      (baselinePctDiff != null && baselinePctDiff <= -22)
    // ลด False Alert รอบเดียว: ถ้าร่วงแรงในรอบเดียวและยังไม่ผ่าน Multi-pass ให้จัดระดับเฝ้าระวังก่อน
    const severity: AnomalySeverity =
      isStrongDrop && multiPassConfirmed ? 'alert' : 'watch'
    return {
      anomalyType: 'canopy_decline',
      severity,
      confidence: multiPassConfirmed ? 0.84 : 0.68,
      zScoreNdvi,
      deltaNdvi,
      deltaNdmi,
      ndviMean,
      ndmiMean,
      spatialStdNdvi,
      baselineNdvi,
      baselineNdmi,
      baselinePctDiff,
      baselineSource,
      processingVersion: GEOAI_PROCESSING_VERSION,
      multiPassConfirmed,
      sufficientData: true,
      priorityNote: GEOAI_PRIORITY_DISCLAIMER,
      seasonalNote,
      ruleSummary: `ค่า NDVI ลดลงเหลือ ${ndviMean.toFixed(2)} (เทียบค่าฐาน ${baselineNdvi.toFixed(2)}: ${baselinePctDiff != null ? `${baselinePctDiff}%` : '-'}, Z=${zScoreNdvi ?? '-'}) ${multiPassConfirmed ? 'พบต่อเนื่อง ≥ 2 รอบภาพ' : 'รอติดตามซ้ำรอบถัดไปเพื่อลดสัญญาณรบกวน'}`,
      recommendedActions: [
        'ตรวจสอบอาการใบร่วงหรือใบเหลืองในแปลง (ไม่ใช่คำวินิจฉัยโรคจนกว่าจะเดินตรวจจริง)',
        'ทบทวนรอบการใส่ปุ๋ยล่าสุดและบันทึกข้อมูลเข้ากิจกรรมแปลง',
      ],
    }
  }

  // ปกติ
  return {
    anomalyType: 'healthy',
    severity: 'normal',
    confidence: 0.88,
    zScoreNdvi,
    deltaNdvi,
    deltaNdmi,
    ndviMean,
    ndmiMean,
    spatialStdNdvi,
    baselineNdvi,
    baselineNdmi,
    baselinePctDiff,
    baselineSource,
    processingVersion: GEOAI_PROCESSING_VERSION,
    multiPassConfirmed: false,
    sufficientData: true,
    priorityNote: GEOAI_PRIORITY_DISCLAIMER,
    seasonalNote,
    ruleSummary: `ค่าเฉลี่ย NDVI ${ndviMean.toFixed(2)} (ค่าฐานแปลง ${baselineNdvi.toFixed(2)}) และ NDMI ${ndmiMean?.toFixed(2) ?? '-'} อยู่ในเกณฑ์ปกติ (พิกเซลใช้ได้ ${(validRatio * 100).toFixed(0)}%)`,
    recommendedActions: [
      'ดูแลบำรุงแปลงและบันทึกกิจกรรมตามรอบปกติ',
      'ติดตามแนวโน้มดาวเทียมทุก 10–15 วันเพื่อเปรียบเทียบต่อเนื่อง',
    ],
  }
}

/**
 * สร้างชุดข้อมูลสาธิตแบบกำหนดค่าตายตัวตามพืชและฤดูกาลภาคใต้ (ติดป้าย is_demo=true ชัดเจน)
 * ใช้เฉพาะกรณีที่ยังไม่ได้ตั้งค่า CDSE Secret หรือทดสอบระบบก่อนเชื่อมดาวเทียมจริง
 */
export function buildDemoTimeSeries(params: {
  plotId: string
  cropType: FarmCropType
  rubberPhase: RubberPhase
  days?: number
}): Array<IndexReadingInput & { cloud_cover_pct: number; valid_pixel_ratio: number; ndvi_min: number; ndvi_max: number; ndmi_min: number; ndmi_max: number; ndmi_std: number }> {
  const count = params.days && params.days >= 90 ? 10 : 6
  const baseNdvi =
    params.cropType === 'rubber' && params.rubberPhase === 'immature'
      ? 0.46
      : params.cropType === 'oil_palm'
        ? 0.72
        : 0.71
  const baseNdmi = params.cropType === 'oil_palm' ? 0.22 : 0.16

  // ใช้ seed จาก plotId เพื่อไม่ให้ค่ากระโดดมั่วเมื่อกดดูซ้ำ
  const seed = params.plotId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
  const injectPatchDip = seed % 2 === 0

  const rows: Array<
    IndexReadingInput & {
      cloud_cover_pct: number
      valid_pixel_ratio: number
      ndvi_min: number
      ndvi_max: number
      ndmi_min: number
      ndmi_max: number
      ndmi_std: number
    }
  > = []

  const now = new Date()
  for (let i = count - 1; i >= 0; i -= 1) {
    const dt = new Date(now.getTime() - i * 10 * 24 * 60 * 60 * 1000)
    const isoDate = dt.toISOString().slice(0, 10)
    const winterDip =
      params.cropType === 'rubber' &&
      params.rubberPhase !== 'immature' &&
      isSouthernRubberWinteringDate(isoDate)
        ? -0.14
        : 0

    const anomalyDip = i <= 1 && injectPatchDip ? -0.12 : 0
    const wave = Math.sin((seed + i) * 0.9) * 0.025
    const ndviMean = roundNum(Math.max(0.2, Math.min(0.9, baseNdvi + wave + winterDip + anomalyDip)), 4)
    const ndviStd = roundNum(i === 0 && injectPatchDip ? 0.155 : i === 1 && injectPatchDip ? 0.12 : 0.055 + (i % 3) * 0.01, 4)
    const ndmiMean = roundNum(
      Math.max(-0.1, Math.min(0.5, baseNdmi + wave * 0.8 + (i <= 1 && injectPatchDip ? -0.09 : 0))),
      4,
    )
    const cloudPct = roundNum(10 + ((seed + i * 7) % 24), 2)

    rows.push({
      observed_date: isoDate,
      ndvi_mean: ndviMean,
      ndvi_min: roundNum(Math.max(0.05, ndviMean - ndviStd * 1.6), 4),
      ndvi_max: roundNum(Math.min(0.95, ndviMean + ndviStd * 1.4), 4),
      ndvi_std: ndviStd,
      ndmi_mean: ndmiMean,
      ndmi_min: roundNum(ndmiMean - 0.08, 4),
      ndmi_max: roundNum(ndmiMean + 0.09, 4),
      ndmi_std: 0.06,
      cloud_cover_pct: cloudPct,
      valid_pixel_ratio: roundNum(1 - cloudPct / 100, 4),
      rainfall_mm_7d: roundNum(18 + ((seed + i * 11) % 55), 1),
    })
  }

  return rows
}
