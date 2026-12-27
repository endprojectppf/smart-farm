// Edge Function: แชตผู้ช่วยสวนด้วย Google Gemini API (Streaming + Low Thinking + JWT Guard + DB Rate Limit)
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
const MAX_HISTORY_MESSAGES = 8
const MAX_OUTPUT_TOKENS = 2048
const MAX_MESSAGE_LENGTH = 2000
const MAX_CONTEXT_LENGTH = 4000
const RATE_LIMIT_WINDOW_MS = 60_000
const RATE_LIMIT_MAX_REQUESTS = 12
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
      .eq('function_name', 'chat')
      .gte('created_at', cutoff)

    if (!error && typeof count === 'number') {
      return count >= RATE_LIMIT_MAX_REQUESTS
    }
  } catch {
    // Fallback ลงหน่วยความจำหากยังไม่ได้รัน 007_phase1_security_telemetry.sql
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
      function_name: 'chat',
      model_used: params.modelUsed,
      status: params.status,
      latency_ms: Math.max(0, Math.round(params.latencyMs)),
      error_code: params.errorCode ?? null,
    })
  } catch {
    // ไม่กระทบการตอบกลับผู้ใช้หากยังไม่ได้สร้างตาราง log
  }
}

interface ChatHistoryItem {
  role: 'user' | 'assistant'
  content: string
}

interface GeminiContent {
  role: 'user' | 'model'
  parts: Array<{ text: string }>
}

interface GeminiPart {
  text?: string
  thought?: boolean
}

interface GeminiStreamChunk {
  candidates?: Array<{ content?: { parts?: GeminiPart[] } }>
}

// เลือกค่า thinkingConfig และ maxOutputTokens ให้เหมาะกับแต่ละตระกูลโมเดล
function buildGenerationConfig(model: string): Record<string, unknown> {
  if (model.startsWith('gemini-4') || model.startsWith('gemini-3')) {
    return {
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      thinkingConfig: { thinkingLevel: 'LOW' },
    }
  }
  if (model.startsWith('gemini-2.5')) {
    return {
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      thinkingConfig: { thinkingBudget: model.includes('pro') ? 128 : 0 },
    }
  }
  return { maxOutputTokens: MAX_OUTPUT_TOKENS }
}

// แปลงประวัติแชตล่าสุด (ไม่เกิน MAX_HISTORY_MESSAGES ข้อความ) เป็นรูปแบบ multi-turn ของ Gemini
function buildGeminiContents(history: ChatHistoryItem[], currentMessage: string): GeminiContent[] {
  const recent = history
    .filter((m) => typeof m.content === 'string' && m.content.trim().length > 0)
    .slice(-MAX_HISTORY_MESSAGES)

  const contents: GeminiContent[] = []
  for (const item of recent) {
    const role: 'user' | 'model' = item.role === 'assistant' ? 'model' : 'user'
    const text = item.content.trim()
    // ต้องเริ่มด้วย user และไม่ให้ role เดียวกันติดกัน
    if (contents.length === 0 && role !== 'user') continue
    const prev = contents[contents.length - 1]
    if (prev && prev.role === role) {
      prev.parts[0].text += `\n${text}`
    } else {
      contents.push({ role, parts: [{ text }] })
    }
  }

  const trimmedCurrent = currentMessage.trim()
  const last = contents[contents.length - 1]
  if (last && last.role === 'user') {
    last.parts[0].text = `${last.parts[0].text}\n${trimmedCurrent}`
  } else {
    contents.push({ role: 'user', parts: [{ text: trimmedCurrent }] })
  }
  return contents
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

async function openGeminiStream(
  apiKey: string,
  systemText: string,
  contents: GeminiContent[],
): Promise<
  | { ok: true; response: Response; model: string }
  | { ok: false; status: number; detail: string }
> {
  const tried = new Set<string>()
  let lastStatus = 502
  let lastDetail = 'Unknown error'

  const tryModel = async (model: string): Promise<Response | null> => {
    tried.add(model)
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemText }] },
            contents,
            generationConfig: buildGenerationConfig(model),
          }),
          signal: AbortSignal.timeout(15000),
        },
      )
      if (res.ok && res.body) return res
      lastStatus = res.status
      lastDetail = await res.text()
      console.error(`Gemini chat stream error [${model}] (${res.status}):`, lastDetail)
      return null
    } catch (err) {
      lastStatus = 504
      lastDetail = err instanceof Error ? err.message : 'Request timeout'
      console.error(`Gemini chat stream exception [${model}]:`, lastDetail)
      return null
    }
  }

  for (const model of [GEMINI_MODEL, ...FALLBACK_MODELS]) {
    const res = await tryModel(model)
    if (res) return { ok: true, response: res, model }
    if (lastDetail.includes('API_KEY_INVALID')) {
      return { ok: false, status: lastStatus, detail: lastDetail }
    }
  }

  const discovered = await discoverGeminiModels(apiKey, tried)
  for (const model of discovered) {
    const res = await tryModel(model)
    if (res) return { ok: true, response: res, model }
  }

  return { ok: false, status: lastStatus, detail: lastDetail }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const reqStart = Date.now()
  const timerLabel = `gemini-chat-${crypto.randomUUID().slice(0, 8)}`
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

    // 1. ตรวจสิทธิ์ผู้ใช้ (JWT) — ไม่อนุญาต anon key โดยไม่มี session ผู้ใช้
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

    // 2. Rate limit ระดับผู้ใช้ (DB + Fallback memory)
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
          message: 'ใช้งานผู้ช่วย AI ถี่เกินไป กรุณารอสักครู่แล้วลองใหม่นะ',
        }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    const { message, contextText, history } = (await req.json()) as {
      message?: string
      contextText?: string
      history?: ChatHistoryItem[]
    }

    const cleanMessage = typeof message === 'string' ? message.trim() : ''
    if (!cleanMessage) {
      return new Response(JSON.stringify({ error: 'กรุณาพิมพ์คำถาม' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }
    if (cleanMessage.length > MAX_MESSAGE_LENGTH) {
      return new Response(
        JSON.stringify({ error: 'MESSAGE_TOO_LONG', message: `ข้อความยาวเกิน ${MAX_MESSAGE_LENGTH} ตัวอักษร` }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    const cleanContext =
      typeof contextText === 'string' ? contextText.trim().slice(0, MAX_CONTEXT_LENGTH) : ''

    const systemText = `คุณคือผู้เชี่ยวชาญ Smart Farm & GeoAI สำหรับเกษตรกรภาคใต้ (โดยเฉพาะสวนยางพาราและไม้ผลเศรษฐกิจ) ตอบด้วยภาษาไทยที่สุภาพ กระชับ ปฏิบัติได้จริง และอ้างอิงเฉพาะข้อมูลแปลงหรือตัวเลข NDVI/NDMI ที่ระบบแนบมาให้ ห้ามเดาตัวเลขดาวเทียมเอง หากข้อมูลเป็น Demo Mode ให้ย้ำเตือนผู้ใช้เบา ๆ ด้วย${
      cleanContext ? `\n\nข้อมูลบริบทจากแปลงและคลังความรู้ของระบบ:\n${cleanContext}` : ''
    }`
    const contents = buildGeminiContents(Array.isArray(history) ? history : [], cleanMessage)

    console.time(timerLabel)
    timerStarted = true
    const streamResult = await openGeminiStream(apiKey, systemText, contents)

    if (!streamResult.ok) {
      console.timeEnd(timerLabel)
      timerStarted = false
      await recordAiLog(authClient, {
        userId,
        modelUsed: null,
        status: 'error',
        latencyMs: Date.now() - reqStart,
        errorCode: `GEMINI_${streamResult.status}`,
      })
      return new Response(
        JSON.stringify({
          error: 'GEMINI_ERROR',
          message: 'ระบบ AI ยังไม่พร้อมใช้งาน',
          upstream_status: streamResult.status,
          upstream_detail: streamResult.detail.slice(0, 300),
        }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    await recordAiLog(authClient, {
      userId,
      modelUsed: streamResult.model,
      status: 'ok',
      latencyMs: Date.now() - reqStart,
    })

    const reader = streamResult.response.body!.getReader()
    const decoder = new TextDecoder()
    const encoder = new TextEncoder()

    const sseStream = new ReadableStream({
      async start(controller) {
        let buffer = ''

        const processLine = (line: string) => {
          const trimmed = line.trim()
          if (!trimmed.startsWith('data:')) return
          const payloadStr = trimmed.slice(5).trim()
          if (!payloadStr || payloadStr === '[DONE]') return
          try {
            const parsed = JSON.parse(payloadStr) as GeminiStreamChunk
            const parts = parsed.candidates?.[0]?.content?.parts ?? []
            const delta = parts
              .filter((p) => !p.thought && typeof p.text === 'string')
              .map((p) => p.text)
              .join('')
            if (delta) {
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ delta })}\n\n`))
            }
          } catch {
            // ข้ามบรรทัด SSE ที่ยังไม่สมบูรณ์
          }
        }

        try {
          while (true) {
            const { value, done } = await reader.read()
            if (done) break
            buffer += decoder.decode(value, { stream: true })
            const lines = buffer.split(/\r?\n/)
            buffer = lines.pop() ?? ''
            for (const line of lines) {
              processLine(line)
            }
          }
          if (buffer) processLine(buffer)
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ done: true, model: streamResult.model })}\n\n`),
          )
          controller.close()
        } catch (err) {
          console.error('Gemini chat SSE read error:', err instanceof Error ? err.message : err)
          controller.error(err)
        } finally {
          console.timeEnd(timerLabel)
        }
      },
      cancel() {
        void reader.cancel()
        console.timeEnd(timerLabel)
      },
    })

    return new Response(sseStream, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
      },
    })
  } catch (err) {
    if (timerStarted) console.timeEnd(timerLabel)
    console.error('Chat Edge Function internal error:', err instanceof Error ? err.message : err)
    return new Response(
      JSON.stringify({ error: 'INTERNAL_ERROR', message: 'ระบบ AI ยังไม่พร้อมใช้งาน' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  }
})
