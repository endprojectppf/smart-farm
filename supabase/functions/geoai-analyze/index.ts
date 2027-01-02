// Edge Function: วิเคราะห์ความผิดปกติด้วย GeoAI เชิงสถิติ + ให้ Gemini อธิบายคำแนะนำจากตัวเลขที่ประมวลผลแล้วเท่านั้น
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'

const GEMINI_MODEL = 'gemini-2.5-flash'
const FALLBACK_MODELS = [
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
  'gemini-flash-latest',
]
const MAX_OUTPUT_TOKENS = 1024
const GEOAI_PROCESSING_VERSION = 's2-geoai-v3.2'
const RATE_LIMIT_WINDOW_MS = 60_000
const RATE_LIMIT_MAX_REQUESTS = 10

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

interface IndexRow {
  observed_date: string
  ndvi_mean: number | null
  ndvi_std: number | null
  ndmi_mean: number | null
  cloud_cover_pct: number | null
  valid_pixel_ratio: number | null
  rainfall_mm_7d: number | null
  source_mode: 'cdse' | 'demo_synthetic'
  is_demo: boolean
}

function roundNum(v: number, digits: number): number {
  const f = 10 ** digits
  return Math.round(v * f) / f
}

function medianNum(vals: number[]): number | null {
  if (vals.length === 0) return null
  const sorted = [...vals].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
}

function getDefaultBaseline(cropType: string, rubberPhase: string) {
  if (cropType === 'rubber') {
    if (rubberPhase === 'immature') return { ndvi: 0.48, ndmi: 0.1 }
    if (rubberPhase === 'old') return { ndvi: 0.63, ndmi: 0.12 }
    return { ndvi: 0.66, ndmi: 0.13 }
  }
  if (cropType === 'oil_palm') return { ndvi: 0.68, ndmi: 0.16 }
  if (cropType === 'durian' || cropType === 'fruit') return { ndvi: 0.62, ndmi: 0.12 }
  return { ndvi: 0.58, ndmi: 0.11 }
}

function isClearRow(row: IndexRow): boolean {
  const validRatio = Number(row.valid_pixel_ratio ?? 1)
  const cloudPct = Number(row.cloud_cover_pct ?? 0)
  return validRatio >= 0.4 && cloudPct <= 65
}

function analyzeDeterministic(
  seriesAsc: IndexRow[],
  cropType: string,
  rubberPhase: string,
) {
  const valid = seriesAsc.filter((s) => s.ndvi_mean != null && Number.isFinite(Number(s.ndvi_mean)))
  const latest = valid[valid.length - 1]
  const fallbackBase = getDefaultBaseline(cropType, rubberPhase)

  if (!latest || latest.ndvi_mean == null) {
    return {
      anomalyType: 'cloudy_uncertain',
      severity: 'watch',
      confidence: 0.2,
      zScoreNdvi: null as number | null,
      deltaNdvi: null as number | null,
      deltaNdmi: null as number | null,
      ndviMean: null as number | null,
      ndmiMean: null as number | null,
      spatialStdNdvi: null as number | null,
      baselineNdvi: fallbackBase.ndvi,
      baselineNdmi: fallbackBase.ndmi,
      baselineSource: 'crop_phase_default',
      multiPassConfirmed: false,
      sufficientData: false,
      seasonalNote: 'ยังไม่มีข้อมูลดาวเทียมสำหรับวิเคราะห์',
      ruleSummary: 'ไม่มีข้อมูล NDVI ที่ใช้งานได้',
      recommendedActions: ['กดซิงค์ข้อมูลดาวเทียมก่อนเริ่มวิเคราะห์ GeoAI'],
      detectedDate: new Date().toISOString().slice(0, 10),
    }
  }

  const priorClear = valid.slice(0, -1).filter(isClearRow)
  const latestMonth = Number.parseInt(latest.observed_date.slice(5, 7), 10)
  const latestYear = Number.parseInt(latest.observed_date.slice(0, 4), 10)

  const sameSeasonPrior = priorClear.filter((b) => {
    const bMonth = Number.parseInt(b.observed_date.slice(5, 7), 10)
    const bYear = Number.parseInt(b.observed_date.slice(0, 4), 10)
    const monthDiff = Math.min(Math.abs(bMonth - latestMonth), 12 - Math.abs(bMonth - latestMonth))
    return bYear !== latestYear && monthDiff <= 1
  })

  const baselinePool =
    sameSeasonPrior.length >= 2 ? sameSeasonPrior : priorClear.length >= 2 ? priorClear : []
  const baselineSource =
    sameSeasonPrior.length >= 2
      ? 'same_plot_same_season'
      : priorClear.length >= 2
        ? 'same_plot_history'
        : 'crop_phase_default'

  const baselineNdvi = roundNum(
    baselinePool.length >= 2
      ? (medianNum(baselinePool.map((b) => Number(b.ndvi_mean))) ?? fallbackBase.ndvi)
      : fallbackBase.ndvi,
    4,
  )
  const clearNdmi = baselinePool.map((b) => b.ndmi_mean).filter((v): v is number => v != null)
  const baselineNdmi = roundNum(
    clearNdmi.length >= 2 ? (medianNum(clearNdmi.map(Number)) ?? fallbackBase.ndmi) : fallbackBase.ndmi,
    4,
  )

  const prevClear = priorClear.length >= 1 ? priorClear[priorClear.length - 1] : null
  const ndviMean = roundNum(Number(latest.ndvi_mean), 4)
  const ndmiMean = latest.ndmi_mean != null ? roundNum(Number(latest.ndmi_mean), 4) : null
  const spatialStd = latest.ndvi_std != null ? roundNum(Number(latest.ndvi_std), 4) : null
  const deltaNdvi = prevClear?.ndvi_mean != null ? roundNum(ndviMean - Number(prevClear.ndvi_mean), 4) : null
  const deltaNdmi =
    prevClear?.ndmi_mean != null && ndmiMean != null
      ? roundNum(ndmiMean - Number(prevClear.ndmi_mean), 4)
      : null
  const baselinePctDiff =
    baselineNdvi > 0 ? roundNum(((ndviMean - baselineNdvi) / baselineNdvi) * 100, 1) : null

  let zScore: number | null = null
  if (baselinePool.length >= 3) {
    const vals = baselinePool.map((b) => Number(b.ndvi_mean))
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length
    const variance = vals.reduce((acc, v) => acc + (v - avg) ** 2, 0) / vals.length
    const sd = Math.max(0.03, Math.sqrt(variance))
    zScore = roundNum((ndviMean - avg) / sd, 2)
  }

  const validRatio = Number(latest.valid_pixel_ratio ?? 1)
  const cloudPct = Number(latest.cloud_cover_pct ?? 0)
  const sufficientData = isClearRow(latest)
  const rain7d = latest.rainfall_mm_7d != null ? Number(latest.rainfall_mm_7d) : null
  const isWintering = cropType === 'rubber' && rubberPhase !== 'immature' && latestMonth >= 1 && latestMonth <= 3

  const multiPassConfirmed = Boolean(
    sufficientData &&
      prevClear &&
      ((baselineNdvi - ndviMean >= 0.06 && baselineNdvi - Number(prevClear.ndvi_mean) >= 0.05) ||
        (deltaNdvi != null && deltaNdvi <= -0.05 && baselinePctDiff != null && baselinePctDiff <= -10)),
  )

  const seasonalNote = isWintering
    ? 'ช่วง ม.ค.–มี.ค. เป็นฤดูผลัดใบยางพาราภาคใต้ (ตรวจแยกจากปัญหาเฉพาะหย่อมด้วย SD และค่าฐานแปลง)'
    : `อยู่นอกฤดูผลัดใบปกติ • ใช้ค่าฐานแปลง NDVI ${baselineNdvi.toFixed(2)} (${baselineSource})`

  if (!sufficientData) {
    return {
      anomalyType: 'cloudy_uncertain',
      severity: 'watch',
      confidence: 0.35,
      zScoreNdvi: zScore,
      deltaNdvi,
      deltaNdmi,
      ndviMean,
      ndmiMean,
      spatialStdNdvi: spatialStd,
      baselineNdvi,
      baselineNdmi,
      baselineSource,
      multiPassConfirmed: false,
      sufficientData: false,
      seasonalNote,
      ruleSummary: `ภาพรอบวันที่ ${latest.observed_date} มีเมฆรบกวน ${cloudPct.toFixed(0)}% (พิกเซลใช้ได้ ${(validRatio * 100).toFixed(0)}% ต่ำกว่า 40%)`,
      recommendedActions: ['รอภาพรอบถัดไปที่เมฆน้อยกว่า 40% ก่อนตัดสินใจจัดการแปลง'],
      detectedDate: latest.observed_date,
    }
  }

  const highPatch = spatialStd != null && spatialStd >= 0.14
  const severeDropVsBaseline = baselineNdvi - ndviMean > 0.24
  if (isWintering && !highPatch && ndviMean >= 0.38 && !severeDropVsBaseline) {
    return {
      anomalyType: 'seasonal_wintering',
      severity: 'normal',
      confidence: 0.82,
      zScoreNdvi: zScore,
      deltaNdvi,
      deltaNdmi,
      ndviMean,
      ndmiMean,
      spatialStdNdvi: spatialStd,
      baselineNdvi,
      baselineNdmi,
      baselineSource,
      multiPassConfirmed: false,
      sufficientData: true,
      seasonalNote,
      ruleSummary: `NDVI เฉลี่ย ${ndviMean.toFixed(2)} (ค่าฐาน ${baselineNdvi.toFixed(2)}) สอดคล้องกับการผลัดใบสม่ำเสมอทั้งแปลงในช่วง ม.ค.–มี.ค.`,
      recommendedActions: ['เป็นภาวะผลัดใบตามฤดูกาล เตรียมบำรุงปุ๋ยเมื่อเริ่มแตกใบใหม่ต้นฤดูฝน'],
      detectedDate: latest.observed_date,
    }
  }

  if (
    highPatch &&
    ((deltaNdvi != null && deltaNdvi <= -0.06) ||
      (zScore != null && zScore <= -1.5) ||
      (baselinePctDiff != null && baselinePctDiff <= -12))
  ) {
    const severe =
      (zScore != null && zScore <= -2.2) ||
      (deltaNdvi != null && deltaNdvi <= -0.14) ||
      (baselinePctDiff != null && baselinePctDiff <= -20)
    const severity = severe && multiPassConfirmed ? 'critical' : multiPassConfirmed || severe ? 'alert' : 'watch'
    return {
      anomalyType: 'patch_stress',
      severity,
      confidence: multiPassConfirmed ? 0.88 : 0.74,
      zScoreNdvi: zScore,
      deltaNdvi,
      deltaNdmi,
      ndviMean,
      ndmiMean,
      spatialStdNdvi: spatialStd,
      baselineNdvi,
      baselineNdmi,
      baselineSource,
      multiPassConfirmed,
      sufficientData: true,
      seasonalNote,
      ruleSummary: `พบความแปรปรวนเชิงพื้นที่สูง (SD ${spatialStd?.toFixed(2)}) ร่วมกับ NDVI ${ndviMean.toFixed(2)} เทียบฐาน ${baselineNdvi.toFixed(2)} (${baselinePctDiff ?? '-'}%, Z=${zScore ?? '-'})`,
      recommendedActions: [
        'เดินสำรวจแปลงเฉพาะโซนที่ทรงพุ่มโปร่งหรือใบเหลือง (ไม่ใช่คำวินิจฉัยโรคจนกว่าจะเดินตรวจจริง)',
        'บันทึกระบุตำแหน่งย่อยและแนบภาพผลตรวจภาคสนาม',
      ],
      detectedDate: latest.observed_date,
    }
  }

  const prevDry = prevClear?.ndmi_mean != null && Number(prevClear.ndmi_mean) < 0.03
  if (
    ndmiMean != null &&
    (ndmiMean < 0.02 || (deltaNdmi != null && deltaNdmi <= -0.08) || ndmiMean <= baselineNdmi - 0.12) &&
    (rain7d == null || rain7d < 25)
  ) {
    const confirmedDry = multiPassConfirmed || (prevDry && ndmiMean < 0.02)
    return {
      anomalyType: 'water_stress',
      severity: ndmiMean < -0.03 && confirmedDry ? 'alert' : 'watch',
      confidence: confirmedDry ? 0.8 : 0.68,
      zScoreNdvi: zScore,
      deltaNdvi,
      deltaNdmi,
      ndviMean,
      ndmiMean,
      spatialStdNdvi: spatialStd,
      baselineNdvi,
      baselineNdmi,
      baselineSource,
      multiPassConfirmed: confirmedDry,
      sufficientData: true,
      seasonalNote,
      ruleSummary: `ความชื้นทรงพุ่ม NDMI อยู่ที่ ${ndmiMean.toFixed(2)} (ฐาน ${baselineNdmi.toFixed(2)}) ร่วมกับฝน 7 วัน ${rain7d != null ? `${rain7d} มม.` : 'ต่ำ'}`,
      recommendedActions: ['คลุมโคนรักษาความชื้นและหลีกเลี่ยงการใส่ปุ๋ยเคมีขณะดินแห้งจัด'],
      detectedDate: latest.observed_date,
    }
  }

  if (
    (zScore != null && zScore <= -1.5) ||
    (deltaNdvi != null && deltaNdvi <= -0.09) ||
    (baselinePctDiff != null && baselinePctDiff <= -14)
  ) {
    const strongDrop =
      (zScore != null && zScore <= -2.2) ||
      (deltaNdvi != null && deltaNdvi <= -0.15) ||
      (baselinePctDiff != null && baselinePctDiff <= -22)
    const severity = strongDrop && multiPassConfirmed ? 'alert' : 'watch'
    return {
      anomalyType: 'canopy_decline',
      severity,
      confidence: multiPassConfirmed ? 0.84 : 0.68,
      zScoreNdvi: zScore,
      deltaNdvi,
      deltaNdmi,
      ndviMean,
      ndmiMean,
      spatialStdNdvi: spatialStd,
      baselineNdvi,
      baselineNdmi,
      baselineSource,
      multiPassConfirmed,
      sufficientData: true,
      seasonalNote,
      ruleSummary: `ค่า NDVI เฉลี่ยลดลงเหลือ ${ndviMean.toFixed(2)} (เทียบค่าฐาน ${baselineNdvi.toFixed(2)}: ${baselinePctDiff ?? '-'}%, Z=${zScore ?? '-'})`,
      recommendedActions: ['ตรวจอาการใบร่วงหรือใบเหลืองในแปลง (ไม่ใช่คำวินิจฉัยโรคจนกว่าจะเดินตรวจจริง) และทบทวนรอบการใส่ปุ๋ยล่าสุด'],
      detectedDate: latest.observed_date,
    }
  }

  return {
    anomalyType: 'healthy',
    severity: 'normal',
    confidence: 0.88,
    zScoreNdvi: zScore,
    deltaNdvi,
    deltaNdmi,
    ndviMean,
    ndmiMean,
    spatialStdNdvi: spatialStd,
    baselineNdvi,
    baselineNdmi,
    baselineSource,
    multiPassConfirmed: false,
    sufficientData: true,
    seasonalNote,
    ruleSummary: `ค่า NDVI ${ndviMean.toFixed(2)} (ฐานแปลง ${baselineNdvi.toFixed(2)}) และ NDMI ${ndmiMean?.toFixed(2) ?? '-'} อยู่ในเกณฑ์ปกติ`,
    recommendedActions: ['ดูแลแปลงตามปกติและติดตามรอบดาวเทียมถัดไป'],
    detectedDate: latest.observed_date,
  }
}

function buildGenerationConfig(model: string): Record<string, unknown> {
  const cfg: Record<string, unknown> = { maxOutputTokens: MAX_OUTPUT_TOKENS }
  if (model.startsWith('gemini-4') || model.startsWith('gemini-3')) {
    cfg.thinkingConfig = { thinkingLevel: 'LOW' }
  } else if (model.startsWith('gemini-2.5')) {
    cfg.thinkingConfig = { thinkingBudget: 0 }
  }
  return cfg
}

async function generateFarmerExplanation(apiKey: string, prompt: string): Promise<{ text: string; model: string } | null> {
  const timerLabel = `gemini-geoai-${crypto.randomUUID().slice(0, 8)}`
  console.time(timerLabel)
  try {
    for (const model of [GEMINI_MODEL, ...FALLBACK_MODELS]) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: buildGenerationConfig(model),
            }),
            signal: AbortSignal.timeout(12000),
          },
        )
        if (!res.ok) {
          const detail = await res.text()
          console.error(`GeoAI Gemini error [${model}] (${res.status}):`, detail.slice(0, 200))
          if (detail.includes('API_KEY_INVALID')) break
          continue
        }
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>
        }
        const txt = (data.candidates?.[0]?.content?.parts ?? [])
          .filter((p) => !p.thought && typeof p.text === 'string')
          .map((p) => p.text)
          .join('\n')
          .trim()
        if (txt) return { text: txt, model }
      } catch (err) {
        console.error(`GeoAI Gemini exception [${model}]:`, err instanceof Error ? err.message : err)
      }
    }
    return null
  } finally {
    console.timeEnd(timerLabel)
  }
}

async function recordLog(
  client: SupabaseClient,
  params: { userId: string; status: 'ok' | 'rate_limited' | 'error'; latencyMs: number; errorCode?: string | null; modelUsed?: string | null },
) {
  try {
    await client.from('ai_request_logs').insert({
      user_id: params.userId,
      function_name: 'geoai-analyze',
      model_used: params.modelUsed ?? null,
      status: params.status,
      latency_ms: Math.max(0, Math.round(params.latencyMs)),
      error_code: params.errorCode ?? null,
    })
  } catch {
    // non-fatal
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const reqStart = Date.now()

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')
    const geminiKey = Deno.env.get('GEMINI_API_KEY')
    if (!supabaseUrl || !supabaseAnonKey) {
      return jsonResponse({ error: 'SERVER_NOT_CONFIGURED', message: 'ระบบเซิร์ฟเวอร์ยังไม่พร้อมใช้งาน' }, 503)
    }

    const authHeader = req.headers.get('Authorization') ?? ''
    if (!authHeader.startsWith('Bearer ')) {
      return jsonResponse({ error: 'UNAUTHORIZED', message: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' }, 401)
    }

    const authClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: userData, error: userErr } = await authClient.auth.getUser()
    if (userErr || !userData.user) {
      return jsonResponse({ error: 'UNAUTHORIZED', message: 'สิทธิ์การใช้งานหมดอายุ กรุณาเข้าสู่ระบบใหม่' }, 401)
    }
    const userId = userData.user.id

    const cutoff = new Date(Date.now() - RATE_LIMIT_WINDOW_MS).toISOString()
    const { count: recentCount } = await authClient
      .from('ai_request_logs')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('function_name', 'geoai-analyze')
      .gte('created_at', cutoff)

    if (typeof recentCount === 'number' && recentCount >= RATE_LIMIT_MAX_REQUESTS) {
      await recordLog(authClient, { userId, status: 'rate_limited', latencyMs: Date.now() - reqStart, errorCode: 'RATE_LIMITED' })
      return jsonResponse({ error: 'RATE_LIMITED', message: 'วิเคราะห์ GeoAI ถี่เกินไป กรุณารอสักครู่แล้วลองใหม่' }, 429)
    }

    const { plotId } = (await req.json()) as { plotId?: string }
    if (!plotId?.trim()) {
      return jsonResponse({ error: 'INVALID_PLOT', message: 'ไม่พบรหัสแปลงที่ต้องการวิเคราะห์' }, 400)
    }

    const { data: plot, error: plotErr } = await authClient
      .from('farm_plots')
      .select('id, garden_id, plot_name, crop_type, variety_name, rubber_phase, province, district, calculated_area_rai')
      .eq('id', plotId)
      .maybeSingle()

    if (plotErr || !plot) {
      return jsonResponse({ error: 'PLOT_NOT_FOUND', message: 'ไม่พบแปลงเกษตรนี้' }, 404)
    }

    const { data: rawIndices, error: idxErr } = await authClient
      .from('vegetation_indices')
      .select('observed_date, ndvi_mean, ndvi_std, ndmi_mean, cloud_cover_pct, valid_pixel_ratio, rainfall_mm_7d, source_mode, is_demo')
      .eq('plot_id', plotId)
      .order('observed_date', { ascending: true })
      .limit(24)

    if (idxErr || !rawIndices || rawIndices.length === 0) {
      return jsonResponse({ error: 'NO_SATELLITE_DATA', message: 'กรุณากดซิงค์ข้อมูลดาวเทียมก่อนวิเคราะห์ GeoAI' }, 400)
    }

    const typedRaw = rawIndices as IndexRow[]
    const realOnly = typedRaw.filter((row) => row.source_mode === 'cdse')
    const indices = realOnly.length > 0 ? realOnly : typedRaw

    const { data: recentLogs } = await authClient
      .from('garden_logs')
      .select('log_type, logged_at, note')
      .eq('garden_id', plot.garden_id)
      .order('logged_at', { ascending: false })
      .limit(4)

    const stats = analyzeDeterministic(indices as IndexRow[], plot.crop_type, plot.rubber_phase)
    const latestRow = indices[indices.length - 1] as IndexRow

    let aiExplanation: string | null = null
    let modelUsed = 'deterministic-rules'

    if (geminiKey) {
      const logsSummary = (recentLogs ?? [])
        .map((l) => `- ${String(l.logged_at).slice(0, 10)} [${l.log_type}]: ${l.note ?? '-'}`)
        .join('\n')

      const prompt = `คุณคือผู้เชี่ยวชาญ GeoAI เกษตรกรรมภาคใต้ อธิบายผลวิเคราะห์เชิงสถิติต่อไปนี้ให้เกษตรกรไทยเข้าใจง่าย กระชับ เป็นรูปธรรม (ตอบไม่เกิน 5 บรรทัด)
ข้อห้าม: ห้ามแต่งตัวเลข NDVI/NDMI ใหม่นอกเหนือจากที่ให้ และห้ามฟันธงชื่อโรคโดยไม่แนะนำให้เดินตรวจแปลงจริง

ข้อมูลแปลง:
- ชื่อแปลง: ${plot.plot_name} | พืช: ${plot.crop_type} (${plot.variety_name ?? 'ไม่ระบุพันธุ์'}) | ระยะ: ${plot.rubber_phase}
- พื้นที่: ${plot.calculated_area_rai ?? '-'} ไร่ (${plot.district ?? ''} ${plot.province ?? ''})
- แหล่งข้อมูล: ${latestRow.is_demo ? 'โหมดสาธิต (Demo Synthetic)' : 'Sentinel-2 (CDSE)'}

ผลคำนวณสถิติจริงจากระบบ:
- วันที่ล่าสุด: ${stats.detectedDate}
- ประเภทผลวิเคราะห์: ${stats.anomalyType} (ความรุนแรง: ${stats.severity})
- NDVI เฉลี่ย: ${stats.ndviMean ?? '-'} (เปลี่ยนแปลง: ${stats.deltaNdvi ?? '-'}, Z-score: ${stats.zScoreNdvi ?? '-'}, ค่าเบี่ยงเบนในแปลง SD: ${stats.spatialStdNdvi ?? '-'})
- NDMI ความชื้นใบ: ${stats.ndmiMean ?? '-'} (เปลี่ยนแปลง: ${stats.deltaNdmi ?? '-'})
- หมายเหตุฤดูกาล: ${stats.seasonalNote}
- สรุปจากกฎ: ${stats.ruleSummary}
${logsSummary ? `กิจกรรมล่าสุดในสวน:\n${logsSummary}` : ''}

ช่วยสรุปเป็นภาษาไทย 3 หัวข้อสั้น ๆ:
1. ภาพรวมที่ตรวจพบ
2. สาเหตุที่เป็นไปได้ (รวมปัจจัยฤดูกาล/เมฆ/ความชื้น)
3. สิ่งที่ควรเดินสำรวจหรือทำต่อในแปลง`

      const gen = await generateFarmerExplanation(geminiKey, prompt)
      if (gen) {
        aiExplanation = gen.text
        modelUsed = gen.model
      }
    }

    const fallbackExplanation = `${stats.ruleSummary}\n• ปัจจัยฤดูกาล: ${stats.seasonalNote}\n• คำแนะนำ: ${stats.recommendedActions[0] ?? 'ติดตามแปลงตามรอบปกติ'}`

    const basePayload = {
      plot_id: plotId,
      user_id: userId,
      detected_date: stats.detectedDate,
      anomaly_type: stats.anomalyType,
      severity: stats.severity,
      confidence: stats.confidence,
      z_score_ndvi: stats.zScoreNdvi,
      delta_ndvi: stats.deltaNdvi,
      delta_ndmi: stats.deltaNdmi,
      ndvi_mean: stats.ndviMean,
      ndmi_mean: stats.ndmiMean,
      spatial_std_ndvi: stats.spatialStdNdvi,
      seasonal_note: stats.seasonalNote,
      rule_summary: stats.ruleSummary,
      ai_explanation: aiExplanation ?? fallbackExplanation,
      recommended_actions: stats.recommendedActions,
      source_mode: latestRow.source_mode,
      is_demo: latestRow.is_demo,
    }

    let insertRes = await authClient
      .from('anomaly_events')
      .insert({
        ...basePayload,
        baseline_ndvi: stats.baselineNdvi,
        baseline_ndmi: stats.baselineNdmi,
        baseline_source: stats.baselineSource,
        processing_version: GEOAI_PROCESSING_VERSION,
        multi_pass_confirmed: stats.multiPassConfirmed,
        sufficient_data: stats.sufficientData,
      })
      .select('*')
      .single()

    if (insertRes.error && insertRes.error.message.toLowerCase().includes('column')) {
      insertRes = await authClient
        .from('anomaly_events')
        .insert(basePayload)
        .select('*')
        .single()
    }

    if (insertRes.error) throw insertRes.error
    const savedEvent = insertRes.data

    await recordLog(authClient, { userId, status: 'ok', latencyMs: Date.now() - reqStart, modelUsed })

    return jsonResponse({
      event: savedEvent,
      aiUsed: Boolean(aiExplanation),
      message: 'วิเคราะห์ข้อมูล GeoAI สำเร็จ',
    })
  } catch (err) {
    console.error('geoai-analyze error:', err instanceof Error ? err.message : err)
    return jsonResponse({ error: 'INTERNAL_ERROR', message: 'ไม่สามารถวิเคราะห์ GeoAI ได้ในขณะนี้' }, 500)
  }
})
