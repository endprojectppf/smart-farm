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
  seasonalNote: string
  ruleSummary: string
  recommendedActions: string[]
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

/**
 * เครื่องยนต์วิเคราะห์ GeoAI เชิงสถิติและกฎเกษตรภาคใต้ (Deterministic — ไม่ใช้ LLM เดาดัชนี)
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
      seasonalNote: 'ยังไม่มีข้อมูลภาพดาวเทียมที่ปลอดเมฆเพียงพอ',
      ruleSummary: 'ยังไม่สามารถคำนวณค่าสถิติได้เนื่องจากขาดรอบข้อมูลปลอดเมฆ',
      recommendedActions: [
        'กดดึงข้อมูลดาวเทียมในช่วงวันที่ฟ้าเปิดหรือช่วงไม่มีฝนตกชุก',
        'บันทึกกิจกรรมหรืออาการที่พบในแปลงไว้เทียบกับภาพรอบถัดไป',
      ],
    }
  }

  const prev = validSeries.length >= 2 ? validSeries[validSeries.length - 2] : null
  const baselinePoints = validSeries.slice(0, -1)

  const ndviMean = roundNum(latest.ndvi_mean, 4)
  const ndmiMean = latest.ndmi_mean != null ? roundNum(latest.ndmi_mean, 4) : null
  const spatialStdNdvi = latest.ndvi_std != null ? roundNum(latest.ndvi_std, 4) : null
  const deltaNdvi = prev?.ndvi_mean != null ? roundNum(latest.ndvi_mean - prev.ndvi_mean, 4) : null
  const deltaNdmi =
    prev?.ndmi_mean != null && latest.ndmi_mean != null
      ? roundNum(latest.ndmi_mean - prev.ndmi_mean, 4)
      : null

  let zScoreNdvi: number | null = null
  if (baselinePoints.length >= 3) {
    const vals = baselinePoints.map((b) => b.ndvi_mean!)
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length
    const variance = vals.reduce((acc, v) => acc + (v - mean) ** 2, 0) / vals.length
    const sd = Math.max(0.03, Math.sqrt(variance))
    zScoreNdvi = roundNum((latest.ndvi_mean - mean) / sd, 2)
  }

  const validRatio = latest.valid_pixel_ratio ?? 1
  const cloudPct = latest.cloud_cover_pct ?? 0
  const rain7d = context.recentRainfallMm7d ?? latest.rainfall_mm_7d ?? null
  const isWintering =
    context.cropType === 'rubber' &&
    context.rubberPhase !== 'immature' &&
    isSouthernRubberWinteringDate(latest.observed_date)

  const seasonalNote = isWintering
    ? 'ช่วงเดือน ม.ค.–มี.ค. เป็นฤดูผลัดใบตามธรรมชาติของยางพาราภาคใต้ ค่า NDVI จะต่ำกว่าช่วงฝน'
    : context.cropType === 'rubber' && context.rubberPhase === 'immature'
      ? 'ยางพาราอายุน้อย (ทรงพุ่มยังไม่ปิด) ค่าดัชนีสะท้อนทั้งยอดยางและพืชคลุมดินระหว่างแถว'
      : 'อยู่นอกช่วงผลัดใบปกติ หาก NDVI ลดลงแรงควรตรวจสอบแปลงจริง'

  // กฎที่ 1: ภาพมีเมฆหรือพิกเซลใช้งานได้ต่ำเกินไป (< 40%)
  if (validRatio < 0.4 || cloudPct > 65) {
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
      seasonalNote,
      ruleSummary: `ภาพรอบล่าสุด (${latest.observed_date}) มีเมฆรบกวน ${cloudPct.toFixed(0)}% และพิกเซลใช้ได้ ${(validRatio * 100).toFixed(0)}% ความเชื่อมั่นต่ำ`,
      recommendedActions: [
        'รอภาพดาวเทียมรอบถัดไปที่เมฆน้อยกว่า 40% ก่อนตัดสินใจใส่ปุ๋ยหรือพ่นยา',
        'ใช้พยากรณ์อากาศ 7 วันวางแผนช่วงเข้าตรวจแปลง',
      ],
    }
  }

  // กฎที่ 2: ช่วงผลัดใบยางพารา (แยกการผลัดใบปกติออกจากโรคระบาด)
  const highSpatialPatchiness = spatialStdNdvi != null && spatialStdNdvi >= 0.14
  if (isWintering && !highSpatialPatchiness && ndviMean >= 0.38) {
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
      seasonalNote,
      ruleSummary: `NDVI เฉลี่ย ${ndviMean.toFixed(2)} สอดคล้องกับการผลัดใบสม่ำเสมอทั้งแปลงในช่วง ม.ค.–มี.ค. (SD ${spatialStdNdvi?.toFixed(2) ?? '-'})`,
      recommendedActions: [
        'ถือเป็นพฤติกรรมตามฤดูกาลของยางพารา ยังไม่พบจุดผิดปกติเฉพาะหย่อม',
        'เตรียมวางแผนใส่ปุ๋ยรับยอดใหม่ช่วงเริ่มเข้าฤดูฝน (พ.ค.)',
      ],
    }
  }

  // กฎที่ 3: ผิดปกติเป็นหย่อมชัดเจน (Patch Stress — Spatial Std สูง + NDVI ลดลง)
  if (
    highSpatialPatchiness &&
    ((deltaNdvi != null && deltaNdvi <= -0.07) || (zScoreNdvi != null && zScoreNdvi <= -1.5))
  ) {
    const severity: AnomalySeverity =
      (zScoreNdvi != null && zScoreNdvi <= -2.2) || (deltaNdvi != null && deltaNdvi <= -0.14)
        ? 'critical'
        : 'alert'
    return {
      anomalyType: 'patch_stress',
      severity,
      confidence: 0.86,
      zScoreNdvi,
      deltaNdvi,
      deltaNdmi,
      ndviMean,
      ndmiMean,
      spatialStdNdvi,
      seasonalNote,
      ruleSummary: `พบความแปรปรวนภายในแปลงสูง (SD ${spatialStdNdvi?.toFixed(2)}) ร่วมกับ NDVI เปลี่ยน ${deltaNdvi != null ? deltaNdvi.toFixed(2) : '-'} (Z=${zScoreNdvi ?? '-'}) บ่งชี้ปัญหาเป็นหย่อม`,
      recommendedActions: [
        'เดินสำรวจแปลงในบริเวณที่ทรงพุ่มโปร่งหรือสีใบเปลี่ยนผิดกับจุดอื่นในแปลง',
        'ตรวจอาการโรครากขาว โรคใบร่วง หรือจุดน้ำขังเฉพาะบริเวณที่เกิดเป็นกลุ่มก้อน',
        'บันทึกผลยืนยันภาคสนามในระบบเพื่อปรับปรุงความแม่นยำของแปลงนี้',
      ],
    }
  }

  // กฎที่ 4: ความชื้นทรงพุ่มลดลง (Water Stress — NDMI ต่ำ + ฝน 7 วันน้อย)
  if (
    ndmiMean != null &&
    (ndmiMean < 0.02 || (deltaNdmi != null && deltaNdmi <= -0.08)) &&
    (rain7d == null || rain7d < 25)
  ) {
    const severity: AnomalySeverity = ndmiMean < -0.03 ? 'alert' : 'watch'
    return {
      anomalyType: 'water_stress',
      severity,
      confidence: 0.78,
      zScoreNdvi,
      deltaNdvi,
      deltaNdmi,
      ndviMean,
      ndmiMean,
      spatialStdNdvi,
      seasonalNote,
      ruleSummary: `ดัชนีความชื้น NDMI อยู่ที่ ${ndmiMean.toFixed(2)} (${deltaNdmi != null ? `เปลี่ยนแปลง ${deltaNdmi.toFixed(2)}` : 'ต่ำกว่าเกณฑ์'}) ร่วมกับฝน 7 วัน ${rain7d != null ? `${rain7d.toFixed(1)} มม.` : 'น้อย'}`,
      recommendedActions: [
        'ตรวจความชื้นดินและคลุมโคนด้วยเศษใบไม้/ฟาง (โดยเฉพาะยางเล็กหรือทุเรียน)',
        'หลีกเลี่ยงการใส่ปุ๋ยเคมีปริมาณมากขณะดินแห้งจัด',
      ],
    }
  }

  // กฎที่ 5: ความเขียวลดลงภาพรวมนอกฤดูผลัดใบ
  if (
    (zScoreNdvi != null && zScoreNdvi <= -1.5) ||
    (deltaNdvi != null && deltaNdvi <= -0.09)
  ) {
    const severity: AnomalySeverity =
      (zScoreNdvi != null && zScoreNdvi <= -2.2) || (deltaNdvi != null && deltaNdvi <= -0.15)
        ? 'alert'
        : 'watch'
    return {
      anomalyType: 'canopy_decline',
      severity,
      confidence: 0.8,
      zScoreNdvi,
      deltaNdvi,
      deltaNdmi,
      ndviMean,
      ndmiMean,
      spatialStdNdvi,
      seasonalNote,
      ruleSummary: `ค่า NDVI เฉลี่ยลดลงเหลือ ${ndviMean.toFixed(2)} (เปลี่ยนแปลง ${deltaNdvi?.toFixed(2) ?? '-'}, Z-score ${zScoreNdvi ?? '-'}) นอกฤดูผลัดใบ`,
      recommendedActions: [
        'ตรวจสอบอาการใบร่วงหรือใบเหลืองในแปลง (เช่น Pestalotiopsis หากฝนชุกต่อเนื่อง)',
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
    seasonalNote,
    ruleSummary: `ค่าเฉลี่ย NDVI ${ndviMean.toFixed(2)} และ NDMI ${ndmiMean?.toFixed(2) ?? '-'} อยู่ในเกณฑ์ปกติ (พิกเซลปลอดเมฆ ${(validRatio * 100).toFixed(0)}%)`,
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
    const isLatest = i === 0
    const winterDip =
      params.cropType === 'rubber' &&
      params.rubberPhase !== 'immature' &&
      isSouthernRubberWinteringDate(isoDate)
        ? -0.14
        : 0

    const anomalyDip = isLatest && injectPatchDip ? -0.12 : 0
    const wave = Math.sin((seed + i) * 0.9) * 0.025
    const ndviMean = roundNum(Math.max(0.2, Math.min(0.9, baseNdvi + wave + winterDip + anomalyDip)), 4)
    const ndviStd = roundNum(isLatest && injectPatchDip ? 0.155 : 0.055 + (i % 3) * 0.01, 4)
    const ndmiMean = roundNum(
      Math.max(-0.1, Math.min(0.5, baseNdmi + wave * 0.8 + (isLatest && injectPatchDip ? -0.09 : 0))),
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
