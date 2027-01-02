// Edge Function: ซิงค์ข้อมูลดาวเทียม Sentinel-2 (Copernicus CDSE Statistical & Process API) + แคชใน Supabase
// รองรับการตรวจสอบสิทธิ์ JWT, Idempotency, กรองเมฆด้วย SCL, ดึงฝน Open-Meteo และโหมดสาธิตแบบโปร่งใส
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'

const CDSE_TOKEN_URL =
  'https://identity.dataspace.copernicus.eu/auth/realms/CDSE/protocol/openid-connect/token'
const CDSE_STATISTICS_URL = 'https://sh.dataspace.copernicus.eu/api/v1/statistics'
const CDSE_PROCESS_URL = 'https://sh.dataspace.copernicus.eu/api/v1/process'
const RATE_LIMIT_WINDOW_MS = 60_000
const RATE_LIMIT_MAX_REQUESTS = 8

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

const EVALSCRIPT_STATS = `//VERSION=3
function setup() {
  return {
    input: [{ bands: ["B04", "B08", "B11", "SCL", "dataMask"] }],
    output: [
      { id: "ndvi", bands: 1, sampleType: "FLOAT32" },
      { id: "ndmi", bands: 1, sampleType: "FLOAT32" },
      { id: "cloud", bands: 1, sampleType: "UINT8" },
      { id: "dataMask", bands: 1 }
    ]
  };
}
function evaluatePixel(s) {
  var isCloud = [1, 3, 8, 9, 10].indexOf(s.SCL) !== -1;
  var valid = s.dataMask === 1 && !isCloud ? 1 : 0;
  var ndvi = (s.B08 + s.B04) > 0 ? (s.B08 - s.B04) / (s.B08 + s.B04) : 0;
  var ndmi = (s.B08 + s.B11) > 0 ? (s.B08 - s.B11) / (s.B08 + s.B11) : 0;
  return {
    ndvi: [ndvi],
    ndmi: [ndmi],
    cloud: [isCloud ? 100 : 0],
    dataMask: [valid]
  };
}`

const EVALSCRIPT_PREVIEW_PNG = `//VERSION=3
function setup() {
  return {
    input: ["B04", "B08", "SCL", "dataMask"],
    output: { bands: 4, sampleType: "UINT8" }
  };
}
function evaluatePixel(s) {
  if (s.dataMask !== 1) return [0, 0, 0, 0];
  if ([1, 3, 8, 9, 10].indexOf(s.SCL) !== -1) return [210, 220, 230, 175];
  var ndvi = (s.B08 + s.B04) > 0 ? (s.B08 - s.B04) / (s.B08 + s.B04) : 0;
  if (ndvi >= 0.65) return [4, 120, 87, 215];
  if (ndvi >= 0.45) return [34, 197, 94, 215];
  if (ndvi >= 0.25) return [245, 158, 11, 215];
  return [220, 38, 38, 215];
}`

function roundNum(v: number | undefined, digits: number): number | null {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null
  const f = 10 ** digits
  return Math.round(v * f) / f
}

async function fetchOpenMeteoRainMap(lat: number, lon: number, fromDate: string, toDate: string): Promise<Map<string, number>> {
  const map = new Map<string, number>()
  try {
    const params = new URLSearchParams({
      latitude: String(lat),
      longitude: String(lon),
      daily: 'precipitation_sum',
      timezone: 'Asia/Bangkok',
      start_date: fromDate,
      end_date: toDate,
    })
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`, {
      signal: AbortSignal.timeout(7000),
    })
    if (!res.ok) return map
    const json = (await res.json()) as { daily?: { time?: string[]; precipitation_sum?: number[] } }
    const times = json.daily?.time ?? []
    const rains = json.daily?.precipitation_sum ?? []
    for (let i = 0; i < times.length; i += 1) {
      let sum7 = 0
      for (let k = Math.max(0, i - 6); k <= i; k += 1) {
        sum7 += rains[k] ?? 0
      }
      map.set(times[i], Math.round(sum7 * 10) / 10)
    }
  } catch {
    // ข้ามหากดึงฝนย้อนหลังไม่สำเร็จ
  }
  return map
}

function getPolygonBbox(geojson: { coordinates?: number[][][] } | null): [number, number, number, number] | null {
  const ring = geojson?.coordinates?.[0]
  if (!Array.isArray(ring) || ring.length < 3) return null
  let minLon = Infinity
  let minLat = Infinity
  let maxLon = -Infinity
  let maxLat = -Infinity
  for (const pt of ring) {
    if (typeof pt?.[0] === 'number' && typeof pt?.[1] === 'number') {
      if (pt[0] < minLon) minLon = pt[0]
      if (pt[0] > maxLon) maxLon = pt[0]
      if (pt[1] < minLat) minLat = pt[1]
      if (pt[1] > maxLat) maxLat = pt[1]
    }
  }
  if (!Number.isFinite(minLon)) return null
  return [minLon, minLat, maxLon, maxLat]
}

async function getCdseToken(clientId: string, clientSecret: string): Promise<string> {
  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: clientId,
    client_secret: clientSecret,
  })
  const res = await fetch(CDSE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    signal: AbortSignal.timeout(10000),
  })
  if (!res.ok) {
    const errText = await res.text()
    console.error(`CDSE token error (${res.status}):`, errText.slice(0, 200))
    throw new Error(`CDSE_AUTH_FAILED_${res.status}`)
  }
  const json = (await res.json()) as { access_token?: string }
  if (!json.access_token) throw new Error('CDSE_TOKEN_MISSING')
  return json.access_token
}

async function recordAiLog(
  client: SupabaseClient,
  params: { userId: string; status: 'ok' | 'rate_limited' | 'error'; latencyMs: number; errorCode?: string | null; modelUsed?: string | null },
) {
  try {
    await client.from('ai_request_logs').insert({
      user_id: params.userId,
      function_name: 'satellite-sync',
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
    if (!supabaseUrl || !supabaseAnonKey) {
      return jsonResponse({ error: 'SERVER_NOT_CONFIGURED', message: 'ระบบเซิร์ฟเวอร์ยังไม่พร้อมใช้งาน' }, 503)
    }

    // 1. ตรวจสิทธิ์ผู้ใช้ (JWT)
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

    // 2. ตรวจ Rate Limit ต่อผู้ใช้
    const cutoff = new Date(Date.now() - RATE_LIMIT_WINDOW_MS).toISOString()
    const { count: recentCount } = await authClient
      .from('ai_request_logs')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('function_name', 'satellite-sync')
      .gte('created_at', cutoff)

    if (typeof recentCount === 'number' && recentCount >= RATE_LIMIT_MAX_REQUESTS) {
      await recordAiLog(authClient, { userId, status: 'rate_limited', latencyMs: Date.now() - reqStart, errorCode: 'RATE_LIMITED' })
      return jsonResponse({ error: 'RATE_LIMITED', message: 'ซิงค์ดาวเทียมถี่เกินไป กรุณารอสักครู่แล้วลองใหม่' }, 429)
    }

    const body = (await req.json()) as { plotId?: string; days?: number; allowDemo?: boolean }
    const plotId = typeof body.plotId === 'string' ? body.plotId.trim() : ''
    const days = Math.max(30, Math.min(Number(body.days) || 90, 180))
    const allowDemo = Boolean(body.allowDemo)

    if (!plotId) {
      return jsonResponse({ error: 'INVALID_PLOT', message: 'ไม่พบรหัสแปลงเกษตรที่ต้องการวิเคราะห์' }, 400)
    }

    // 3. ตรวจสิทธิ์เจ้าของแปลงและอ่านขอบเขตแปลงจากฐานข้อมูล
    const { data: plot, error: plotErr } = await authClient
      .from('farm_plots')
      .select('id, user_id, crop_type, rubber_phase, boundary_geojson, centroid_lat, centroid_lon')
      .eq('id', plotId)
      .maybeSingle()

    if (plotErr || !plot) {
      return jsonResponse({ error: 'PLOT_NOT_FOUND', message: 'ไม่พบแปลงเกษตรหรือคุณไม่มีสิทธิ์เข้าถึงแปลงนี้' }, 404)
    }
    if (!plot.boundary_geojson && (plot.centroid_lat == null || plot.centroid_lon == null)) {
      return jsonResponse({ error: 'NO_GEOMETRY', message: 'กรุณาปักหมุดหรือวาดขอบเขตแปลงบนแผนที่ก่อนดึงข้อมูลดาวเทียม' }, 400)
    }

    const cdseClientId = Deno.env.get('CDSE_CLIENT_ID')?.trim()
    const cdseClientSecret = Deno.env.get('CDSE_CLIENT_SECRET')?.trim()
    const hasCdse = Boolean(cdseClientId && cdseClientSecret)

    if (!hasCdse && !allowDemo) {
      return jsonResponse(
        {
          satelliteReady: false,
          mode: 'unconfigured',
          missingSecrets: ['CDSE_CLIENT_ID', 'CDSE_CLIENT_SECRET'],
          message: 'ยังไม่ได้ตั้งค่าการเชื่อมต่อดาวเทียม Copernicus CDSE บนเซิร์ฟเวอร์ (สามารถทดลองใช้โหมดสาธิตได้)',
        },
        200,
      )
    }

    const toDate = new Date().toISOString().slice(0, 10)
    const fromDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const idempotencyKey = `${plotId}:${toDate}:${hasCdse ? 'cdse' : 'demo'}`

    const { data: jobRow } = await authClient
      .from('analysis_jobs')
      .insert({
        plot_id: plotId,
        user_id: userId,
        job_type: 'satellite_sync',
        status: 'processing',
        source_mode: hasCdse ? 'cdse' : 'demo_synthetic',
        idempotency_key: idempotencyKey,
        started_at: new Date().toISOString(),
      })
      .select('id')
      .maybeSingle()

    const jobId = (jobRow as { id?: string } | null)?.id

    try {
      const lat = Number(plot.centroid_lat ?? 8.15)
      const lon = Number(plot.centroid_lon ?? 99.65)
      const rainMap = await fetchOpenMeteoRainMap(lat, lon, fromDate, toDate)

      if (!hasCdse && allowDemo) {
        // โหมดสาธิตแบบโปร่งใส (Demo Synthetic) สำหรับทดสอบระบบเมื่อยังไม่มี CDSE Secret
        const pointsCount = days >= 120 ? 10 : 6
        const seed = plotId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
        const baseNdvi = plot.crop_type === 'rubber' && plot.rubber_phase === 'immature' ? 0.46 : 0.71
        const baseNdmi = plot.crop_type === 'oil_palm' ? 0.22 : 0.16
        const injectDip = seed % 2 === 0

        for (let i = pointsCount - 1; i >= 0; i -= 1) {
          const obsDate = new Date(Date.now() - i * 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
          const month = Number.parseInt(obsDate.slice(5, 7), 10)
          const winterDip = plot.crop_type === 'rubber' && plot.rubber_phase !== 'immature' && month >= 1 && month <= 3 ? -0.14 : 0
          const anomalyDip = i <= 1 && injectDip ? -0.12 : 0
          const wave = Math.sin((seed + i) * 0.9) * 0.025
          const ndviMean = roundNum(Math.max(0.2, Math.min(0.9, baseNdvi + wave + winterDip + anomalyDip)), 4) ?? 0.65
          const ndviStd = roundNum(i === 0 && injectDip ? 0.155 : i === 1 && injectDip ? 0.12 : 0.055 + (i % 3) * 0.01, 4) ?? 0.06
          const ndmiMean = roundNum(Math.max(-0.1, Math.min(0.5, baseNdmi + wave * 0.8 + (i <= 1 && injectDip ? -0.09 : 0))), 4) ?? 0.12
          const cloudPct = roundNum(10 + ((seed + i * 7) % 24), 2) ?? 15
          const validRatio = roundNum(1 - cloudPct / 100, 4) ?? 0.85

          const { data: scene, error: sceneErr } = await authClient
            .from('satellite_scenes')
            .upsert(
              {
                plot_id: plotId,
                user_id: userId,
                scene_id: `DEMO-S2L2A-${obsDate}`,
                acquired_date: obsDate,
                cloud_cover_pct: cloudPct,
                valid_pixel_ratio: validRatio,
                source_mode: 'demo_synthetic',
                metadata: {
                  demo: true,
                  processing_version: 's2-l2a-v3.2-demo',
                  ndvi_bands: 'B08 (10m NIR), B04 (10m Red) [จำลอง]',
                  ndmi_bands: 'B08 (10m NIR), B11 (20m SWIR -> 10m resampled) [จำลอง]',
                  scl_masked_classes: [1, 3, 8, 9, 10],
                  resampling_note: 'NDMI ใช้อ้างอิง B11 (20m) ปรับเป็นกริด ~10m',
                  quality_status: validRatio >= 0.4 ? 'sufficient' : 'insufficient_valid_pixels',
                  note: 'Synthetic demo scene (CDSE secret not configured)',
                },
              },
              { onConflict: 'plot_id,acquired_date,source_mode' },
            )
            .select('id')
            .single()

          if (sceneErr || !scene) {
            console.error('Demo scene upsert failed:', sceneErr?.message ?? 'missing scene id')
            throw new Error(`DEMO_SCENE_UPSERT_FAILED: ${sceneErr?.message ?? 'unknown'}`)
          }

          const { error: idxErr } = await authClient.from('vegetation_indices').upsert(
            {
              plot_id: plotId,
              user_id: userId,
              scene_ref_id: (scene as { id: string }).id,
              observed_date: obsDate,
              ndvi_mean: ndviMean,
              ndvi_min: roundNum(Math.max(0.05, ndviMean - ndviStd * 1.5), 4),
              ndvi_max: roundNum(Math.min(0.95, ndviMean + ndviStd * 1.4), 4),
              ndvi_std: ndviStd,
              ndmi_mean: ndmiMean,
              ndmi_min: roundNum(ndmiMean - 0.08, 4),
              ndmi_max: roundNum(ndmiMean + 0.09, 4),
              ndmi_std: 0.06,
              valid_pixel_ratio: validRatio,
              cloud_cover_pct: cloudPct,
              rainfall_mm_7d: rainMap.get(obsDate) ?? roundNum(22 + ((seed + i * 9) % 45), 1),
              source_mode: 'demo_synthetic',
              is_demo: true,
            },
            { onConflict: 'plot_id,observed_date,source_mode' },
          )

          if (idxErr) {
            console.error('Demo index upsert failed:', idxErr.message)
            throw new Error(`DEMO_INDEX_UPSERT_FAILED: ${idxErr.message}`)
          }
        }

        if (jobId) {
          await authClient
            .from('analysis_jobs')
            .update({ status: 'completed', finished_at: new Date().toISOString() })
            .eq('id', jobId)
        }
        await recordAiLog(authClient, { userId, status: 'ok', latencyMs: Date.now() - reqStart, modelUsed: 'demo_synthetic' })

        return jsonResponse({
          satelliteReady: true,
          mode: 'demo_synthetic',
          isDemo: true,
          syncedCount: pointsCount,
          message: 'สร้างชุดข้อมูลสาธิตดาวเทียม (Demo Mode) เรียบร้อยแล้ว',
        })
      }

      // 4. โหมดจริง: เรียก Copernicus Data Space Ecosystem (CDSE) Statistical & Process API
      const token = await getCdseToken(cdseClientId!, cdseClientSecret!)
      const geometry = plot.boundary_geojson ?? {
        type: 'Polygon',
        coordinates: [
          [
            [lon - 0.001, lat + 0.001],
            [lon + 0.001, lat + 0.001],
            [lon + 0.001, lat - 0.001],
            [lon - 0.001, lat - 0.001],
            [lon - 0.001, lat + 0.001],
          ],
        ],
      }

      const statPayload = {
        input: {
          bounds: {
            geometry,
            properties: { crs: 'http://www.opengis.net/def/crs/OGC/1.3/CRS84' },
          },
          data: [
            {
              type: 'sentinel-2-l2a',
              dataFilter: { maxCloudCoverage: 75, mosaickingOrder: 'leastCC' },
            },
          ],
        },
        aggregation: {
          timeRange: { from: `${fromDate}T00:00:00Z`, to: `${toDate}T23:59:59Z` },
          aggregationInterval: { of: 'P10D' },
          resx: 0.0001,
          resy: 0.0001,
          evalscript: EVALSCRIPT_STATS,
        },
      }

      const statRes = await fetch(CDSE_STATISTICS_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(statPayload),
        signal: AbortSignal.timeout(20000),
      })

      if (!statRes.ok) {
        const errBody = await statRes.text()
        console.error(`CDSE statistics error (${statRes.status}):`, errBody.slice(0, 300))
        throw new Error(`CDSE_STATS_FAILED_${statRes.status}`)
      }

      const statJson = (await statRes.json()) as {
        data?: Array<{
          interval: { from: string; to: string }
          outputs?: {
            ndvi?: { bands?: { B0?: { stats?: Record<string, number> } } }
            ndmi?: { bands?: { B0?: { stats?: Record<string, number> } } }
            dataMask?: { bands?: { B0?: { stats?: { totalCount?: number; validCount?: number } } } }
          }
        }>
      }

      let previewStoragePath: string | null = null
      try {
        const procRes = await fetch(CDSE_PROCESS_URL, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
            Accept: 'image/png',
          },
          body: JSON.stringify({
            input: {
              bounds: statPayload.input.bounds,
              data: [
                {
                  type: 'sentinel-2-l2a',
                  dataFilter: {
                    timeRange: { from: `${fromDate}T00:00:00Z`, to: `${toDate}T23:59:59Z` },
                    maxCloudCoverage: 75,
                    mosaickingOrder: 'leastCC',
                  },
                },
              ],
            },
            output: {
              width: 384,
              height: 384,
              responses: [{ identifier: 'default', format: { type: 'image/png' } }],
            },
            evalscript: EVALSCRIPT_PREVIEW_PNG,
          }),
          signal: AbortSignal.timeout(15000),
        })
        if (procRes.ok) {
          const imgBytes = new Uint8Array(await procRes.arrayBuffer())
          const path = `${userId}/${plotId}/ndvi-${toDate}.png`
          const { error: upErr } = await authClient.storage
            .from('satellite-previews')
            .upload(path, imgBytes, { contentType: 'image/png', upsert: true })
          if (!upErr) previewStoragePath = path
        }
      } catch {
        // ข้ามพรีวิวหาก timeout แต่ยังเก็บค่าสถิติได้ครบ
      }

      const bbox = getPolygonBbox(geometry as { coordinates?: number[][][] })
      let syncedCount = 0
      const intervals = statJson.data ?? []

      for (const item of intervals) {
        const obsDate = item.interval.to.slice(0, 10)
        const ndviStats = item.outputs?.ndvi?.bands?.B0?.stats
        const ndmiStats = item.outputs?.ndmi?.bands?.B0?.stats
        if (!ndviStats || typeof ndviStats.mean !== 'number' || !Number.isFinite(ndviStats.mean)) {
          continue
        }

        const totalPx = Number(ndviStats.sampleCount ?? item.outputs?.dataMask?.bands?.B0?.stats?.totalCount ?? 1)
        const noDataPx = Number(ndviStats.noDataCount ?? 0)
        const validPx = Math.max(0, totalPx - noDataPx)
        const validRatio = totalPx > 0 ? Math.max(0, Math.min(1, validPx / totalPx)) : 0
        const cloudPct = roundNum((1 - validRatio) * 100, 2) ?? 0

        const { data: scene, error: sceneErr } = await authClient
          .from('satellite_scenes')
          .upsert(
            {
              plot_id: plotId,
              user_id: userId,
              scene_id: `CDSE-S2L2A-${obsDate}`,
              acquired_date: obsDate,
              cloud_cover_pct: cloudPct,
              valid_pixel_ratio: roundNum(validRatio, 4),
              source_mode: 'cdse',
              preview_storage_path: previewStoragePath,
              bbox,
              metadata: {
                interval: item.interval,
                processing_version: 's2-l2a-v3.2',
                ndvi_bands: 'B08 (10m NIR), B04 (10m Red)',
                ndmi_bands: 'B08 (10m NIR), B11 (20m SWIR -> ~10m resampled)',
                scl_masked_classes: [1, 3, 8, 9, 10],
                resampling_note: 'B11 (20m) ถูก resample โดย CDSE Statistical API ที่กริด 0.0001° (~10 ม.)',
                sample_count: totalPx,
                valid_pixel_count: validPx,
                quality_status: validRatio >= 0.4 ? 'sufficient' : 'insufficient_valid_pixels',
              },
            },
            { onConflict: 'plot_id,acquired_date,source_mode' },
          )
          .select('id')
          .single()

        if (sceneErr || !scene) {
          console.error('CDSE scene upsert failed:', sceneErr?.message ?? 'missing scene id')
          throw new Error(`CDSE_SCENE_UPSERT_FAILED: ${sceneErr?.message ?? 'unknown'}`)
        }

        const { error: idxErr } = await authClient.from('vegetation_indices').upsert(
          {
            plot_id: plotId,
            user_id: userId,
            scene_ref_id: (scene as { id: string }).id,
            observed_date: obsDate,
            ndvi_mean: roundNum(ndviStats.mean, 4),
            ndvi_min: roundNum(ndviStats.min, 4),
            ndvi_max: roundNum(ndviStats.max, 4),
            ndvi_std: roundNum(ndviStats.stDev, 4),
            ndmi_mean: roundNum(ndmiStats?.mean, 4),
            ndmi_min: roundNum(ndmiStats?.min, 4),
            ndmi_max: roundNum(ndmiStats?.max, 4),
            ndmi_std: roundNum(ndmiStats?.stDev, 4),
            valid_pixel_ratio: roundNum(validRatio, 4),
            cloud_cover_pct: cloudPct,
            rainfall_mm_7d: rainMap.get(obsDate) ?? null,
            source_mode: 'cdse',
            is_demo: false,
          },
          { onConflict: 'plot_id,observed_date,source_mode' },
        )
        if (idxErr) {
          console.error('CDSE index upsert failed:', idxErr.message)
          throw new Error(`CDSE_INDEX_UPSERT_FAILED: ${idxErr.message}`)
        }
        syncedCount += 1
      }

      if (syncedCount > 0) {
        // ลบชุดข้อมูลสาธิต (demo_synthetic) เดิมของแปลงนี้ออก เมื่อดึงข้อมูล Sentinel-2 จริงสำเร็จแล้ว
        await authClient
          .from('vegetation_indices')
          .delete()
          .eq('plot_id', plotId)
          .eq('user_id', userId)
          .eq('source_mode', 'demo_synthetic')

        await authClient
          .from('satellite_scenes')
          .delete()
          .eq('plot_id', plotId)
          .eq('user_id', userId)
          .eq('source_mode', 'demo_synthetic')

        const { data: demoAnoms } = await authClient
          .from('anomaly_events')
          .select('id')
          .eq('plot_id', plotId)
          .eq('user_id', userId)
          .eq('source_mode', 'demo_synthetic')

        if (demoAnoms && demoAnoms.length > 0) {
          const demoAnomIds = demoAnoms.map((a) => (a as { id: string }).id)
          const { data: obsRefs } = await authClient
            .from('field_observations')
            .select('anomaly_id')
            .in('anomaly_id', demoAnomIds)
          const observedSet = new Set(
            (obsRefs ?? []).map((o) => (o as { anomaly_id: string }).anomaly_id),
          )
          const deletableIds = demoAnomIds.filter((id) => !observedSet.has(id))
          if (deletableIds.length > 0) {
            await authClient
              .from('anomaly_events')
              .delete()
              .in('id', deletableIds)
              .eq('user_id', userId)
          }
        }
      }

      if (jobId) {
        await authClient
          .from('analysis_jobs')
          .update({ status: 'completed', finished_at: new Date().toISOString() })
          .eq('id', jobId)
      }
      await recordAiLog(authClient, { userId, status: 'ok', latencyMs: Date.now() - reqStart, modelUsed: 'cdse-s2l2a' })

      return jsonResponse({
        satelliteReady: true,
        mode: 'cdse',
        isDemo: false,
        syncedCount,
        previewStoragePath,
        message: syncedCount > 0 ? `ซิงค์ข้อมูล Sentinel-2 สำเร็จ ${syncedCount} ช่วงเวลา` : 'ไม่พบภาพดาวเทียมที่ปลอดเมฆในช่วงเวลาที่เลือก',
      })
    } catch (jobErr) {
      const msg = jobErr instanceof Error ? jobErr.message : 'SATELLITE_SYNC_FAILED'
      if (jobId) {
        await authClient
          .from('analysis_jobs')
          .update({ status: 'failed', error_message: msg, finished_at: new Date().toISOString() })
          .eq('id', jobId)
      }
      await recordAiLog(authClient, { userId, status: 'error', latencyMs: Date.now() - reqStart, errorCode: msg.slice(0, 64) })
      const isCdseAuthError = msg.startsWith('CDSE_AUTH_FAILED_') || msg === 'CDSE_TOKEN_MISSING'
      return jsonResponse(
        {
          error: isCdseAuthError ? 'CDSE_AUTH_FAILED' : 'SATELLITE_ERROR',
          message: isCdseAuthError
            ? 'ยืนยันตัวตน Copernicus CDSE ไม่สำเร็จ กรุณาตรวจสอบ CDSE_CLIENT_ID และ CDSE_CLIENT_SECRET ใน Supabase Secrets'
            : 'ไม่สามารถดึงข้อมูลดาวเทียมได้ในขณะนี้ ลองใหม่อีกครั้งนะ',
        },
        502,
      )
    }
  } catch (err) {
    console.error('satellite-sync error:', err instanceof Error ? err.message : err)
    return jsonResponse({ error: 'INTERNAL_ERROR', message: 'เกิดข้อผิดพลาดในระบบดาวเทียม' }, 500)
  }
})
