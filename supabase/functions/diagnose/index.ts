// Edge Function: วินิจฉัยโรคพืชเบื้องต้นด้วย Google Gemini API (รองรับรูป + อาการ + JSON Schema + JWT Guard + Rate Limit)
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'

const GEMINI_MODEL = 'gemini-4-hydrogen'
const FALLBACK_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
  'gemini-flash-latest',
]
const MAX_OUTPUT_TOKENS = 2048
const MAX_SYMPTOMS_LENGTH = 500
const MAX_IMAGE_BASE64_LENGTH = 4_000_000
const RATE_LIMIT_WINDOW_MS = 60_000
const RATE_LIMIT_MAX_REQUESTS = 6
const rateLimitMap = new Map<string, number[]>()

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function checkMemoryRateLimit(userId: string): boolean {
  const now = Date.now()
  const history = (rateLimitMap.get(userId) ?? []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS)
  if (history.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateLimitMap.set(userId, history)
    return false
  }
  history.push(now)
  rateLimitMap.set(userId, history)
  return true
}

async function isRateLimited(
  authClient: SupabaseClient,
  userId: string,
): Promise<boolean> {
  try {
    const cutoff = new Date(Date.now() - RATE_LIMIT_WINDOW_MS).toISOString()
    const { count, error } = await authClient
      .from('ai_request_logs')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('function_name', 'diagnose')
      .gte('created_at', cutoff)

    if (!error && typeof count === 'number') {
      return count >= RATE_LIMIT_MAX_REQUESTS
    }
  } catch {
    // Fallback ลงหน่วยความจำหากยังไม่ได้รัน 007
  }
  return !checkMemoryRateLimit(userId)
}

async function recordAiLog(
  authClient: SupabaseClient,
  params: {
    userId: string
    modelUsed: string | null
    status: 'ok' | 'rate_limited' | 'error'
    latencyMs: number
    errorCode?: string | null
  },
): Promise<void> {
  try {
    await authClient.from('ai_request_logs').insert({
      user_id: params.userId,
      function_name: 'diagnose',
      model_used: params.modelUsed,
      status: params.status,
      latency_ms: Math.max(0, Math.round(params.latencyMs)),
      error_code: params.errorCode ?? null,
    })
  } catch {
    // ไม่กระทบการตอบกลับผู้ใช้
  }
}

interface GeminiPart {
  text?: string
  thought?: boolean
}

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: GeminiPart[] } }>
}

const DIAGNOSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    disease_name: { type: 'STRING' },
    severity: { type: 'STRING', enum: ['low', 'medium', 'high'] },
    confidence: { type: 'NUMBER' },
    steps: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
  },
  required: ['disease_name', 'severity', 'confidence', 'steps'],
}

// เลือกค่า thinkingConfig, maxOutputTokens และ responseSchema ให้เหมาะกับแต่ละตระกูลโมเดล
function buildGenerationConfig(model: string): Record<string, unknown> {
  const base: Record<string, unknown> = {
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    responseMimeType: 'application/json',
    responseSchema: DIAGNOSE_SCHEMA,
  }
  if (model.startsWith('gemini-4') || model.startsWith('gemini-3')) {
    base.thinkingConfig = { thinkingLevel: 'LOW' }
  } else if (model.startsWith('gemini-2.5')) {
    base.thinkingConfig = { thinkingBudget: model.includes('pro') ? 128 : 0 }
  }
  return base
}

async function discoverGeminiModels(apiKey: string, tried: Set<string>): Promise<string[]> {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`,
      { signal: AbortSignal.timeout(8000) },
    )
    if (!res.ok) return []
    const json = (await res.json()) as {
      models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>
    }
    const candidates = (json.models ?? [])
      .filter((m) => {
        const name = (m.name ?? '').replace(/^models\//, '')
        return (
          name.startsWith('gemini-') &&
          !tried.has(name) &&
          !name.includes('embedding') &&
          !name.includes('tts') &&
          !name.includes('image') &&
          !name.includes('robotics') &&
          (m.supportedGenerationMethods ?? []).includes('generateContent')
        )
      })
      .map((m) => (m.name ?? '').replace(/^models\//, ''))

    candidates.sort((a, b) => Number(b.includes('flash')) - Number(a.includes('flash')))
    return candidates.slice(0, 3)
  } catch {
    return []
  }
}

async function callGeminiWithFallback(
  apiKey: string,
  contents: unknown[],
): Promise<{ ok: true; data: GeminiResponse; model: string } | { ok: false; status: number; detail: string }> {
  const tried = new Set<string>()
  let lastStatus = 502
  let lastDetail = 'Unknown error'

  const tryModel = async (model: string): Promise<GeminiResponse | null> => {
    tried.add(model)
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents,
            generationConfig: buildGenerationConfig(model),
          }),
          signal: AbortSignal.timeout(15000),
        },
      )
      if (res.ok) {
        return (await res.json()) as GeminiResponse
      }
      lastStatus = res.status
      lastDetail = await res.text()
      console.error(`Gemini diagnose error [${model}] (${res.status}):`, lastDetail)
      return null
    } catch (err) {
      lastStatus = 504
      lastDetail = err instanceof Error ? err.message : 'Request timeout'
      console.error(`Gemini diagnose exception [${model}]:`, lastDetail)
      return null
    }
  }

  for (const model of [GEMINI_MODEL, ...FALLBACK_MODELS]) {
    const data = await tryModel(model)
    if (data) return { ok: true, data, model }
    if (lastDetail.includes('API_KEY_INVALID')) {
      return { ok: false, status: lastStatus, detail: lastDetail }
    }
  }

  const discovered = await discoverGeminiModels(apiKey, tried)
  for (const model of discovered) {
    const data = await tryModel(model)
    if (data) return { ok: true, data, model }
  }

  return { ok: false, status: lastStatus, detail: lastDetail }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const reqStart = Date.now()
  const timerLabel = `gemini-diagnose-${crypto.randomUUID().slice(0, 8)}`
  let timerStarted = false

  try {
    const apiKey = Deno.env.get('GEMINI_API_KEY')
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')
    if (!apiKey || !supabaseUrl || !supabaseAnonKey) {
      return new Response(
        JSON.stringify({ error: 'AI_NOT_CONFIGURED', message: 'ระบบ AI ยังไม่พร้อมใช้งาน' }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    // 1. ตรวจสิทธิ์ผู้ใช้ (JWT)
    const authHeader = req.headers.get('Authorization') ?? ''
    if (!authHeader.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'UNAUTHORIZED', message: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    const authClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: userData, error: userError } = await authClient.auth.getUser()
    if (userError || !userData.user) {
      return new Response(
        JSON.stringify({
          error: 'UNAUTHORIZED',
          message: 'สิทธิ์การใช้งานหมดอายุ กรุณาเข้าสู่ระบบใหม่',
        }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    const userId = userData.user.id

    // 2. Rate limit ต่อผู้ใช้
    if (await isRateLimited(authClient, userId)) {
      await recordAiLog(authClient, {
        userId,
        modelUsed: null,
        status: 'rate_limited',
        latencyMs: Date.now() - reqStart,
        errorCode: 'RATE_LIMITED',
      })
      return new Response(
        JSON.stringify({
          error: 'RATE_LIMITED',
          message: 'ส่งวิเคราะห์ถี่เกินไป กรุณารอสักครู่แล้วลองใหม่นะ',
        }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    const { imageBase64, mimeType, plantName, symptoms, description } = (await req.json()) as {
      imageBase64?: string
      mimeType?: string
      plantName?: string
      symptoms?: string
      description?: string
    }

    if (!imageBase64) {
      return new Response(JSON.stringify({ error: 'INVALID_INPUT', message: 'กรุณาแนบรูปภาพ' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }
    if (imageBase64.length > MAX_IMAGE_BASE64_LENGTH) {
      return new Response(
        JSON.stringify({ error: 'IMAGE_TOO_LARGE', message: 'ไฟล์รูปภาพใหญ่เกินกำหนด กรุณาลองรูปที่เล็กลง' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    const cleanSymptoms = (symptoms || description || '').trim().slice(0, MAX_SYMPTOMS_LENGTH)

    const prompt = `คุณคือผู้ช่วยหมอพืชสำหรับเกษตรกรไทย วิเคราะห์อาการผิดปกติของพืชจากรูปภาพ${plantName ? ` (ชนิดพืช: ${plantName})` : ''}${
      cleanSymptoms ? `\nอาการที่เกษตรกรบรรยายเพิ่มเติม: ${cleanSymptoms}` : ''
    }
ตอบเป็น JSON เท่านั้นในรูปแบบ:
{"disease_name":"ชื่อโรคหรืออาการภาษาไทย","severity":"low|medium|high","confidence":0.8,"steps":["ขั้นตอนดูแลเบื้องต้น 1","ขั้นตอนดูแลเบื้องต้น 2"]}
ข้อกำหนด: หากไม่แน่ใจให้ระบุคำแนะนำเบื้องต้นที่ปลอดภัยและแนะนำให้ปรึกษาเกษตรอำเภอ ห้ามมีข้อความอื่นนอก JSON`

    const contents = [
      {
        parts: [
          { text: prompt },
          { inline_data: { mime_type: mimeType || 'image/jpeg', data: imageBase64 } },
        ],
      },
    ]

    console.time(timerLabel)
    timerStarted = true
    const result = await callGeminiWithFallback(apiKey, contents)
    console.timeEnd(timerLabel)
    timerStarted = false

    if (!result.ok) {
      await recordAiLog(authClient, {
        userId,
        modelUsed: null,
        status: 'error',
        latencyMs: Date.now() - reqStart,
        errorCode: `GEMINI_${result.status}`,
      })
      return new Response(
        JSON.stringify({
          error: 'GEMINI_ERROR',
          message: 'ระบบ AI ยังไม่พร้อมใช้งาน',
          upstream_status: result.status,
          upstream_detail: result.detail.slice(0, 300),
        }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    await recordAiLog(authClient, {
      userId,
      modelUsed: result.model,
      status: 'ok',
      latencyMs: Date.now() - reqStart,
    })

    const parts = result.data.candidates?.[0]?.content?.parts ?? []
    const rawText = parts
      .filter((p) => !p.thought && typeof p.text === 'string')
      .map((p) => p.text)
      .join('\n')
      .trim()

    if (!rawText) {
      console.error(`Gemini diagnose returned empty response [${result.model}]:`, JSON.stringify(result.data))
      return new Response(
        JSON.stringify({
          error: 'EMPTY_AI_RESPONSE',
          message: 'ไม่สามารถวิเคราะห์ได้ กรุณาลองใหม่อีกครั้ง',
        }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    const jsonMatch = rawText.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      console.error(`Gemini diagnose invalid JSON raw output [${result.model}]:`, rawText)
      return new Response(
        JSON.stringify({
          error: 'INVALID_AI_JSON',
          message: 'ไม่สามารถวิเคราะห์ได้ กรุณาลองใหม่อีกครั้ง',
        }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    let parsed: Record<string, unknown>
    try {
      parsed = JSON.parse(jsonMatch[0]) as Record<string, unknown>
    } catch {
      console.error(`Gemini diagnose JSON.parse failed [${result.model}]:`, rawText)
      return new Response(
        JSON.stringify({
          error: 'INVALID_AI_JSON',
          message: 'ไม่สามารถวิเคราะห์ได้ กรุณาลองใหม่อีกครั้ง',
        }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    const diseaseName = typeof parsed.disease_name === 'string' ? parsed.disease_name.trim() : ''
    const steps = Array.isArray(parsed.steps)
      ? parsed.steps.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
      : []

    if (!diseaseName && steps.length === 0) {
      console.error(`Gemini diagnose parsed empty fields [${result.model}]:`, rawText)
      return new Response(
        JSON.stringify({
          error: 'EMPTY_AI_RESPONSE',
          message: 'ไม่สามารถวิเคราะห์ได้ กรุณาลองใหม่อีกครั้ง',
        }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    return new Response(
      JSON.stringify({
        disease_name: diseaseName || 'รอตรวจสอบเพิ่มเติม',
        severity: parsed.severity === 'low' || parsed.severity === 'high' ? parsed.severity : 'medium',
        confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.5,
        steps,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  } catch (err) {
    if (timerStarted) console.timeEnd(timerLabel)
    console.error('Diagnose Edge Function internal error:', err instanceof Error ? err.message : err)
    return new Response(
      JSON.stringify({ error: 'INTERNAL_ERROR', message: 'ระบบ AI ยังไม่พร้อมใช้งาน' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  }
})
