import { buildDemoTimeSeries, analyzePlotTimeSeries } from '../../lib/geoai'
import { isSupabaseConfigured, supabase, supabaseAnonKey, supabaseUrl } from '../../lib/supabase'
import type {
  AnomalyEvent,
  FarmCropType,
  FarmPlot,
  FieldObservation,
  FieldVerdict,
  RubberPhase,
  SatelliteScene,
  VegetationIndex,
} from '../../types/db'

export interface PlotAnalysisBundle {
  migrationReady: boolean
  indices: VegetationIndex[]
  latestScene: SatelliteScene | null
  previewSignedUrl: string | null
  anomalies: AnomalyEvent[]
  observations: FieldObservation[]
}

export interface PlotSummaryWithStats {
  plot: FarmPlot
  latestIndex: VegetationIndex | null
  latestAnomaly: AnomalyEvent | null
}

function isMissingSatelliteTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false
  const msg = (error.message ?? '').toLowerCase()
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    msg.includes('vegetation_indices') ||
    msg.includes('satellite_scenes') ||
    msg.includes('anomaly_events') ||
    msg.includes('field_observations')
  )
}

export function preferRealCdseRows<T extends { source_mode?: string }>(rows: T[]): T[] {
  const realRows = rows.filter((row) => row.source_mode === 'cdse')
  return realRows.length > 0 ? realRows : rows
}

export function selectSatelliteBundleBySource<
  TIdx extends { source_mode?: string },
  TScene extends { source_mode?: string },
  TAnom extends { source_mode?: string },
>(rawIndices: TIdx[], rawScenes: TScene[], rawAnomalies: TAnom[]): {
  indices: TIdx[]
  scenes: TScene[]
  anomalies: TAnom[]
} {
  const hasRealCdse =
    rawIndices.some((row) => row.source_mode === 'cdse') ||
    rawScenes.some((scene) => scene.source_mode === 'cdse')

  if (!hasRealCdse) {
    return {
      indices: rawIndices,
      scenes: rawScenes,
      anomalies: rawAnomalies,
    }
  }

  return {
    indices: rawIndices.filter((row) => row.source_mode === 'cdse'),
    scenes: rawScenes.filter((scene) => scene.source_mode === 'cdse'),
    // หากแปลงมีข้อมูล Sentinel-2 จริงแล้ว ให้ตัดผล GeoAI จากโหมดสาธิตเดิมออกทันทีเพื่อไม่ให้ปนกัน
    anomalies: rawAnomalies.filter((anomaly) => anomaly.source_mode === 'cdse'),
  }
}

export function mapSatelliteError(err: unknown): string {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่นะ'
  }
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
        ? String((err as { message?: unknown }).message ?? '')
        : ''
  const msg = raw.toLowerCase()

  if (msg.includes('failed to fetch') || msg.includes('network')) {
    return 'เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่นะ'
  }
  if (msg.includes('401') || msg.includes('unauthorized') || msg.includes('jwt')) {
    return 'สิทธิ์การเข้าสู่ระบบหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง'
  }
  if (msg.includes('no_geometry') || msg.includes('ขอบเขตแปลง')) {
    return 'กรุณาปักหมุดหรือวาดขอบเขตแปลงบนแผนที่ก่อนดึงข้อมูลดาวเทียม'
  }
  if (msg.includes('429') || msg.includes('rate_limited')) {
    return 'ใช้งานระบบดาวเทียม/GeoAI ถี่เกินไป กรุณารอสักครู่แล้วลองใหม่'
  }
  if (msg.includes('009_phase3_4_5') || msg.includes('does not exist')) {
    return 'ฐานข้อมูลดาวเทียมยังไม่อัปเดต กรุณารันไฟล์ 009_phase3_4_5_satellite_geoai.sql ก่อนนะ'
  }
  if (/[\u0E00-\u0E7F]/.test(raw)) {
    return raw
  }
  if (msg.includes('502') || msg.includes('satellite_error')) {
    return 'ไม่สามารถดึงข้อมูลจากดาวเทียม Sentinel-2 ได้ชั่วคราว (สามารถกดทดลองโหมดสาธิตได้)'
  }
  return 'ไม่สามารถโหลดหรือวิเคราะห์ข้อมูลดาวเทียมได้ในขณะนี้'
}

export async function fetchUserPlotsWithLatestStats(userId: string): Promise<PlotSummaryWithStats[]> {
  if (!isSupabaseConfigured) return []

  const { data: plots, error: plotsErr } = await supabase
    .from('farm_plots')
    .select('*')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false })

  if (plotsErr) {
    if (plotsErr.code === '42P01' || plotsErr.code === 'PGRST205') return []
    throw plotsErr
  }

  const plotList = (plots ?? []) as FarmPlot[]
  if (plotList.length === 0) return []

  const plotIds = plotList.map((p) => p.id)
  const [idxRes, anomRes] = await Promise.all([
    supabase
      .from('vegetation_indices')
      .select('*')
      .in('plot_id', plotIds)
      .order('observed_date', { ascending: false }),
    supabase
      .from('anomaly_events')
      .select('*')
      .in('plot_id', plotIds)
      .order('detected_date', { ascending: false })
      .order('created_at', { ascending: false }),
  ])

  const latestIdxByPlot = new Map<string, VegetationIndex>()
  if (!idxRes.error && idxRes.data) {
    for (const row of idxRes.data as VegetationIndex[]) {
      const existing = latestIdxByPlot.get(row.plot_id)
      if (!existing || (existing.source_mode !== 'cdse' && row.source_mode === 'cdse')) {
        latestIdxByPlot.set(row.plot_id, row)
      }
    }
  }

  const latestAnomByPlot = new Map<string, AnomalyEvent>()
  if (!anomRes.error && anomRes.data) {
    for (const row of anomRes.data as AnomalyEvent[]) {
      const plotHasRealIdx = latestIdxByPlot.get(row.plot_id)?.source_mode === 'cdse'
      if (plotHasRealIdx && row.source_mode !== 'cdse') {
        continue
      }
      const existing = latestAnomByPlot.get(row.plot_id)
      if (!existing || (existing.source_mode !== 'cdse' && row.source_mode === 'cdse')) {
        latestAnomByPlot.set(row.plot_id, row)
      }
    }
  }

  return plotList.map((plot) => ({
    plot,
    latestIndex: latestIdxByPlot.get(plot.id) ?? null,
    latestAnomaly: latestAnomByPlot.get(plot.id) ?? null,
  }))
}

export async function fetchPlotAnalysisBundle(
  plotId: string,
  userId: string,
): Promise<PlotAnalysisBundle> {
  if (!isSupabaseConfigured) {
    return {
      migrationReady: false,
      indices: [],
      latestScene: null,
      previewSignedUrl: null,
      anomalies: [],
      observations: [],
    }
  }

  const [idxRes, sceneRes, anomRes, obsRes] = await Promise.all([
    supabase
      .from('vegetation_indices')
      .select('*')
      .eq('plot_id', plotId)
      .eq('user_id', userId)
      .order('observed_date', { ascending: true }),
    supabase
      .from('satellite_scenes')
      .select('*')
      .eq('plot_id', plotId)
      .eq('user_id', userId)
      .order('acquired_date', { ascending: false })
      .limit(10),
    supabase
      .from('anomaly_events')
      .select('*')
      .eq('plot_id', plotId)
      .eq('user_id', userId)
      .order('detected_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(10),
    supabase
      .from('field_observations')
      .select('*')
      .eq('plot_id', plotId)
      .eq('user_id', userId)
      .order('observed_at', { ascending: false })
      .limit(10),
  ])

  if (
    isMissingSatelliteTable(idxRes.error) ||
    isMissingSatelliteTable(sceneRes.error) ||
    isMissingSatelliteTable(anomRes.error) ||
    isMissingSatelliteTable(obsRes.error)
  ) {
    return {
      migrationReady: false,
      indices: [],
      latestScene: null,
      previewSignedUrl: null,
      anomalies: [],
      observations: [],
    }
  }

  if (idxRes.error) throw idxRes.error
  if (sceneRes.error) throw sceneRes.error
  if (anomRes.error) throw anomRes.error
  if (obsRes.error) throw obsRes.error

  const { indices, scenes, anomalies } = selectSatelliteBundleBySource(
    (idxRes.data ?? []) as VegetationIndex[],
    (sceneRes.data ?? []) as SatelliteScene[],
    (anomRes.data ?? []) as AnomalyEvent[],
  )
  const latestScene = scenes[0] ?? null
  let previewSignedUrl: string | null = null

  if (latestScene?.preview_storage_path) {
    const signed = await supabase.storage
      .from('satellite-previews')
      .createSignedUrl(latestScene.preview_storage_path, 3600)
    if (!signed.error && signed.data?.signedUrl) {
      previewSignedUrl = signed.data.signedUrl
    }
  }

  return {
    migrationReady: true,
    indices,
    latestScene,
    previewSignedUrl,
    anomalies,
    observations: (obsRes.data ?? []) as FieldObservation[],
  }
}

export interface SyncSatelliteResult {
  satelliteReady: boolean
  mode: 'cdse' | 'demo_synthetic' | 'unconfigured' | 'edge_unavailable'
  isDemo: boolean
  syncedCount: number
  message: string
  localDemoIndices?: VegetationIndex[]
}

async function getFreshAccessToken(forceRefresh = false): Promise<string | null> {
  if (!isSupabaseConfigured) return null

  const { data: sessionData } = await supabase.auth.getSession()
  const session = sessionData.session
  const nowSec = Math.floor(Date.now() / 1000)
  const needsRefresh =
    forceRefresh || !session?.access_token || (session.expires_at != null && session.expires_at <= nowSec + 60)

  if (!needsRefresh && session?.access_token) {
    return session.access_token
  }

  const { data: refreshed, error } = await supabase.auth.refreshSession()
  if (!error && refreshed.session?.access_token) {
    return refreshed.session.access_token
  }
  return forceRefresh ? null : (session?.access_token ?? null)
}

async function postSatelliteEdgeJson<T extends { error?: string; message?: string }>(
  functionName: 'satellite-sync' | 'geoai-analyze',
  payload: Record<string, unknown>,
  initialToken: string,
): Promise<{ status: number; ok: boolean; json: T | null }> {
  const send = async (accessToken: string) => {
    const res = await fetch(`${supabaseUrl}/functions/v1/${functionName}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
    })
    const json = (await res.json().catch(() => null)) as T | null
    return { status: res.status, ok: res.ok, json }
  }

  const first = await send(initialToken)
  if (first.status !== 401) return first

  // หาก Gateway หรือ Auth ตอบ 401 จาก token หมดอายุ ให้รีเฟรช session แล้วลองซ้ำ 1 ครั้ง
  const refreshedToken = await getFreshAccessToken(true)
  if (!refreshedToken || refreshedToken === initialToken) return first
  return send(refreshedToken)
}

export async function syncSatelliteForPlot(params: {
  plotId: string
  userId: string
  cropType: FarmCropType
  rubberPhase: RubberPhase
  days: number
  allowDemo: boolean
}): Promise<SyncSatelliteResult> {
  const token = await getFreshAccessToken()

  if (!isSupabaseConfigured || !token) {
    if (!params.allowDemo) {
      return {
        satelliteReady: false,
        mode: 'unconfigured',
        isDemo: false,
        syncedCount: 0,
        message: 'ยังไม่ได้ตั้งค่าเชื่อมต่อเซิร์ฟเวอร์ หรือเซสชันหมดอายุ (สามารถทดลองใช้โหมดสาธิตได้)',
      }
    }
    const localRows = buildLocalDemoIndices(params)
    return {
      satelliteReady: true,
      mode: 'demo_synthetic',
      isDemo: true,
      syncedCount: localRows.length,
      message: 'สร้างข้อมูลสาธิตบนเบราว์เซอร์ (โหมดสาธิต)',
      localDemoIndices: localRows,
    }
  }

  try {
    const { status, ok, json } = await postSatelliteEdgeJson<SyncSatelliteResult & { error?: string; message?: string }>(
      'satellite-sync',
      {
        plotId: params.plotId,
        days: params.days,
        allowDemo: params.allowDemo,
      },
      token,
    )

    if (status === 404 || !json) {
      if (params.allowDemo) {
        return {
          satelliteReady: true,
          mode: 'demo_synthetic',
          isDemo: true,
          syncedCount: 6,
          message: 'Edge Function satellite-sync ยังไม่ถูก Deploy จึงสร้างข้อมูลสาธิตบนหน้าเว็บชั่วคราว',
          localDemoIndices: buildLocalDemoIndices(params),
        }
      }
      return {
        satelliteReady: false,
        mode: 'edge_unavailable',
        isDemo: false,
        syncedCount: 0,
        message: 'Edge Function satellite-sync ยังไม่ถูก Deploy บน Supabase (สามารถทดลองใช้โหมดสาธิตได้)',
      }
    }

    if (!ok) {
      throw new Error(json.message || json.error || `HTTP ${status}`)
    }

    return json
  } catch (err) {
    if (params.allowDemo) {
      return {
        satelliteReady: true,
        mode: 'demo_synthetic',
        isDemo: true,
        syncedCount: 6,
        message: 'แสดงข้อมูลสาธิตชั่วคราวเนื่องจากยังไม่สามารถติดต่อ Edge Function satellite-sync ได้',
        localDemoIndices: buildLocalDemoIndices(params),
      }
    }
    throw err
  }
}

export function buildLocalDemoIndices(params: {
  plotId: string
  userId: string
  cropType: FarmCropType
  rubberPhase: RubberPhase
  days: number
}): VegetationIndex[] {
  const demo = buildDemoTimeSeries({
    plotId: params.plotId,
    cropType: params.cropType,
    rubberPhase: params.rubberPhase,
    days: params.days,
  })
  return demo.map((d, i) => ({
    id: `local-demo-${params.plotId}-${i}`,
    plot_id: params.plotId,
    user_id: params.userId,
    scene_ref_id: null,
    observed_date: d.observed_date,
    ndvi_mean: d.ndvi_mean,
    ndvi_min: d.ndvi_min,
    ndvi_max: d.ndvi_max,
    ndvi_std: d.ndvi_std ?? null,
    ndmi_mean: d.ndmi_mean,
    ndmi_min: d.ndmi_min,
    ndmi_max: d.ndmi_max,
    ndmi_std: d.ndmi_std,
    valid_pixel_ratio: d.valid_pixel_ratio,
    cloud_cover_pct: d.cloud_cover_pct,
    rainfall_mm_7d: d.rainfall_mm_7d ?? null,
    source_mode: 'demo_synthetic',
    is_demo: true,
    created_at: new Date().toISOString(),
  }))
}

export async function runGeoAiAnalysis(params: {
  plotId: string
  userId: string
  cropType: FarmCropType
  rubberPhase: RubberPhase
  localIndices: VegetationIndex[]
}): Promise<{ event: AnomalyEvent; usedServerEdge: boolean; message: string }> {
  const token = await getFreshAccessToken()

  if (isSupabaseConfigured && token) {
    try {
      const { status, ok, json } = await postSatelliteEdgeJson<{
        event?: AnomalyEvent
        error?: string
        message?: string
      }>('geoai-analyze', { plotId: params.plotId }, token)

      if (ok && json?.event) {
        return {
          event: json.event,
          usedServerEdge: true,
          message: json.message ?? 'วิเคราะห์ข้อมูล GeoAI สำเร็จ',
        }
      }
      if (status >= 400 && status !== 404 && json?.error !== 'NO_SATELLITE_DATA') {
        throw new Error(json?.message || `HTTP ${status}`)
      }
    } catch (err) {
      if (params.localIndices.length === 0) throw err
    }
  }

  // Deterministic Local GeoAI Engine Fallback (ไม่พึ่ง LLM ถ้ายังไม่ Deploy EF หรือยังใช้ข้อมูลสาธิตบนเครื่อง)
  const stats = analyzePlotTimeSeries(params.localIndices, {
    cropType: params.cropType,
    rubberPhase: params.rubberPhase,
  })
  const latest = params.localIndices[params.localIndices.length - 1]
  const fallbackEvent: AnomalyEvent = {
    id: `local-anom-${Date.now()}`,
    plot_id: params.plotId,
    user_id: params.userId,
    detected_date: latest?.observed_date ?? new Date().toISOString().slice(0, 10),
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
    ai_explanation: `${stats.ruleSummary}\n• ปัจจัยฤดูกาล: ${stats.seasonalNote}\n• คำแนะนำ: ${stats.recommendedActions.join(' / ')}`,
    recommended_actions: stats.recommendedActions,
    source_mode: latest?.source_mode ?? 'demo_synthetic',
    is_demo: Boolean(latest?.is_demo ?? true),
    status: 'open',
    baseline_ndvi: stats.baselineNdvi,
    baseline_ndmi: stats.baselineNdmi,
    baseline_source: stats.baselineSource,
    processing_version: stats.processingVersion,
    multi_pass_confirmed: stats.multiPassConfirmed,
    sufficient_data: stats.sufficientData,
    created_at: new Date().toISOString(),
  }

  return {
    event: fallbackEvent,
    usedServerEdge: false,
    message: 'คำนวณผลสถิติ GeoAI จากกฎมาตรฐาน (ยังไม่เชื่อม Edge Function geoai-analyze)',
  }
}

export async function submitFieldObservation(params: {
  anomalyId: string
  plotId: string
  userId: string
  verdict: FieldVerdict
  observationCategory?: 'no_issue' | 'wintering' | 'yellow_leaf' | 'localized_damage' | 'uncertain'
  observedSymptoms: string
  subLocationNote?: string
  photoFile?: File | null
  notes: string
}): Promise<void> {
  if (!isSupabaseConfigured || params.anomalyId.startsWith('local-')) {
    return
  }

  let photoPath: string | null = null
  if (params.photoFile) {
    const ext = params.photoFile.name.split('.').pop()?.toLowerCase() || 'jpg'
    const filePath = `${params.userId}/observations/${params.plotId}/${Date.now()}.${ext}`
    const { error: upErr } = await supabase.storage
      .from('satellite-previews')
      .upload(filePath, params.photoFile, {
        contentType: params.photoFile.type || 'image/jpeg',
        upsert: false,
      })
    if (!upErr) {
      photoPath = filePath
    }
  }

  const baseObs = {
    anomaly_id: params.anomalyId,
    plot_id: params.plotId,
    user_id: params.userId,
    verdict: params.verdict,
    observed_symptoms: params.observedSymptoms.trim() || null,
    notes: params.notes.trim() || null,
  }

  let { error } = await supabase.from('field_observations').insert({
    ...baseObs,
    observation_category: params.observationCategory ?? 'uncertain',
    sub_location_note: params.subLocationNote?.trim() || null,
    photo_path: photoPath,
    review_status: 'pending_review',
  })

  if (error && error.message.toLowerCase().includes('column')) {
    const fallback = await supabase.from('field_observations').insert(baseObs)
    error = fallback.error
  }
  if (error) throw error
}
