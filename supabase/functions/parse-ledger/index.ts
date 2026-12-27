// Edge Function: แยกรายการบัญชีครัวเรือนจากข้อความหรือเสียงภาษาไทยด้วย Gemini API (ไม่บันทึกลง DB)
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
const MAX_TEXT_LENGTH = 1000
const MAX_AUDIO_BASE64_LENGTH = 2_800_000 // ~2 MB
const RATE_LIMIT_WINDOW_MS = 60_000
const RATE_LIMIT_MAX_REQUESTS = 10

const rateLimitMap = new Map<string, number[]>()

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface ParsedEntry {
  date: string
  type: 'income' | 'expense'
  category: string
  description: string
  amount: number
  confidence: number
}

interface GeminiPart {
  text?: string
  thought?: boolean
}

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: GeminiPart[] } }>
}

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    entries: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          date: { type: 'STRING' },
          type: { type: 'STRING', enum: ['income', 'expense'] },
          category: { type: 'STRING' },
          description: { type: 'STRING' },
          amount: { type: 'NUMBER' },
          confidence: { type: 'NUMBER' },
        },
        required: ['date', 'type', 'category', 'description', 'amount', 'confidence'],
      },
    },
    unclear: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
  },
  required: ['entries', 'unclear'],
}

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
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
      .eq('function_name', 'parse-ledger')
      .gte('created_at', cutoff)

    if (!error && typeof count === 'number') {
      return count >= RATE_LIMIT_MAX_REQUESTS
    }
  } catch {
    // Fallback ลงหน่วยความจำหากยังไม่ได้สร้าง ai_request_logs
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
      function_name: 'parse-ledger',
      model_used: params.modelUsed,
      status: params.status,
      latency_ms: Math.max(0, Math.round(params.latencyMs)),
      error_code: params.errorCode ?? null,
    })
  } catch {
    // ไม่กระทบการตอบกลับผู้ใช้
  }
}

function buildGenerationConfig(model: string): Record<string, unknown> {
  const base: Record<string, unknown> = {
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    responseMimeType: 'application/json',
    responseSchema: RESPONSE_SCHEMA,
  }
  if (model.startsWith('gemini-4') || model.startsWith('gemini-3')) {
    base.thinkingConfig = { thinkingLevel: 'LOW' }
  } else if (model.startsWith('gemini-2.5')) {
    base.thinkingConfig = { thinkingBudget: model.includes('pro') ? 128 : 0 }
  }
  return base
}

function isValidDateString(dateStr: string, maxAllowedDate: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false
  const parsed = new Date(`${dateStr}T00:00:00Z`)
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== dateStr) {
    return false
  }
  return dateStr <= maxAllowedDate
}

function addOneDay(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

async function callGeminiWithFallback(
  apiKey: string,
  contents: unknown[],
): Promise<{ ok: true; data: GeminiResponse; model: string } | { ok: false; status: number }> {
  let lastStatus = 502

  for (const model of [GEMINI_MODEL, ...FALLBACK_MODELS]) {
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
          signal: AbortSignal.timeout(12000),
        },
      )
      if (res.ok) {
        return { ok: true, data: (await res.json()) as GeminiResponse, model }
      }
      lastStatus = res.status
      const errBody = await res.text()
      console.error(`Gemini parse-ledger error [${model}] (${res.status}):`, errBody.slice(0, 300))
      if (errBody.includes('API_KEY_INVALID')) break
    } catch (err) {
      lastStatus = 504
      console.error(`Gemini parse-ledger exception [${model}]:`, err instanceof Error ? err.message : err)
    }
  }

  return { ok: false, status: lastStatus }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const reqStart = Date.now()
  const timerLabel = `gemini-parse-ledger-${crypto.randomUUID().slice(0, 8)}`
  let timerStarted = false

  try {
    const apiKey = Deno.env.get('GEMINI_API_KEY')
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')
    if (!apiKey || !supabaseUrl || !supabaseAnonKey) {
      return jsonResponse({ error: 'AI_NOT_CONFIGURED', message: 'ระบบ AI ยังไม่พร้อมใช้งาน' }, 503)
    }

    // 1. ตรวจสิทธิ์ผู้ใช้ (JWT)
    const authHeader = req.headers.get('Authorization') ?? ''
    if (!authHeader.startsWith('Bearer ')) {
      return jsonResponse({ error: 'UNAUTHORIZED', message: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' }, 401)
    }

    const authClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: userData, error: userError } = await authClient.auth.getUser()
    if (userError || !userData.user) {
      return jsonResponse({ error: 'UNAUTHORIZED', message: 'สิทธิ์การใช้งานหมดอายุ กรุณาเข้าสู่ระบบใหม่' }, 401)
    }

    const userId = userData.user.id

    // 2. Rate limit ต่อผู้ใช้ (DB + fallback memory)
    if (await isRateLimited(authClient, userId)) {
      await recordAiLog(authClient, {
        userId,
        modelUsed: null,
        status: 'rate_limited',
        latencyMs: Date.now() - reqStart,
        errorCode: 'RATE_LIMITED',
      })
      return jsonResponse(
        { error: 'RATE_LIMITED', message: 'ใช้งานถี่เกินไป กรุณารอสักครู่แล้วลองใหม่นะ' },
        429,
      )
    }

    // 3. ตรวจอินพุต
    const body = (await req.json()) as {
      text?: string
      audioBase64?: string
      audioMimeType?: string
      currentDate?: string
      timezone?: string
      incomeCategories?: string[]
      expenseCategories?: string[]
    }

    const cleanText = typeof body.text === 'string' ? body.text.trim() : ''
    const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : ''
    const audioMimeType =
      typeof body.audioMimeType === 'string' && body.audioMimeType.startsWith('audio/')
        ? body.audioMimeType
        : 'audio/webm'

    if (!cleanText && !audioBase64) {
      return jsonResponse({ error: 'EMPTY_INPUT', message: 'ไม่พบข้อความหรือเสียงสำหรับแยกข้อมูล' }, 400)
    }
    if (cleanText.length > MAX_TEXT_LENGTH) {
      return jsonResponse(
        { error: 'TEXT_TOO_LONG', message: `ข้อความยาวเกิน ${MAX_TEXT_LENGTH} ตัวอักษร กรุณาพูดให้กระชับขึ้น` },
        400,
      )
    }
    if (audioBase64.length > MAX_AUDIO_BASE64_LENGTH) {
      return jsonResponse(
        { error: 'AUDIO_TOO_LARGE', message: 'ไฟล์เสียงยาวเกินไป กรุณาพูดสั้นลงอีกครั้ง' },
        400,
      )
    }

    const currentDate =
      typeof body.currentDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.currentDate)
        ? body.currentDate
        : new Date().toISOString().slice(0, 10)
    const timezone = body.timezone || 'Asia/Bangkok'
    const incomeCats = Array.isArray(body.incomeCategories) ? body.incomeCategories : ['ขายผลผลิต', 'เงินอุดหนุน/อื่น ๆ']
    const expenseCats = Array.isArray(body.expenseCategories)
      ? body.expenseCategories
      : ['ค่ากล้าพันธุ์', 'ค่าปุ๋ย', 'ค่ายา/สารบำรุง', 'ค่าแรง', 'ค่าน้ำ/ไฟฟ้า', 'อื่น ๆ']

    const prompt = `คุณคือผู้ช่วยแยกรายการบัญชีครัวเรือนและสวนเกษตรจากภาษาพูดไทย
วันที่ปัจจุบันของผู้ใช้: ${currentDate} (โซนเวลา ${timezone})
หมวดหมู่รายรับที่มีในระบบ: ${incomeCats.join(', ')}
หมวดหมู่รายจ่ายที่มีในระบบ: ${expenseCats.join(', ')}

กติกา:
1. ตีความวันที่ภาษาพูดไทย เช่น "วันนี้", "เมื่อวาน", "เมื่อวานซืน", "วันจันทร์ที่แล้ว" เป็น YYYY-MM-DD เทียบกับ ${currentDate} (ถ้าไม่ระบุวันที่ ให้ใช้ ${currentDate})
2. แปลงตัวเลขภาษาพูดไทย เช่น "สองร้อยห้าสิบ" -> 250, "หนึ่งพันสอง" -> 1200, "ครึ่งพัน" -> 500
3. เลือก category ให้ตรงกับรายการหมวดหมู่ที่มีในระบบด้านบนเท่านั้น หากไม่ตรงหมวดใดเลยให้ใช้ "อื่น ๆ" (หรือ "เงินอุดหนุน/อื่น ๆ" สำหรับรายรับ) และระบุเหตุผลใน unclear
4. แยกรายการให้ครบทุกยอดที่พูดถึง พร้อมระบุ confidence (0 ถึง 1)
5. ถ้าได้ยินไม่ชัดหรือมีส่วนที่ตีความไม่มั่นใจ ให้ใส่ข้อความอธิบายใน unclear
${cleanText ? `\nข้อความจากผู้ใช้:\n${cleanText}` : '\nกรุณาถอดเสียงภาษาไทยจากไฟล์เสียงที่แนบและแยกรายการบัญชีตามกติกา'}`

    const parts: Array<Record<string, unknown>> = [{ text: prompt }]
    if (audioBase64) {
      parts.push({ inline_data: { mime_type: audioMimeType, data: audioBase64 } })
    }

    console.time(timerLabel)
    timerStarted = true
    const result = await callGeminiWithFallback(apiKey, [{ parts }])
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
      return jsonResponse({ error: 'GEMINI_ERROR', message: 'ระบบ AI ยังไม่พร้อมใช้งาน' }, 502)
    }

    await recordAiLog(authClient, {
      userId,
      modelUsed: result.model,
      status: 'ok',
      latencyMs: Date.now() - reqStart,
    })

    const rawText = (result.data.candidates?.[0]?.content?.parts ?? [])
      .filter((p) => !p.thought && typeof p.text === 'string')
      .map((p) => p.text)
      .join('\n')
      .trim()

    if (!rawText) {
      console.error(`Gemini parse-ledger empty response [${result.model}]`)
      return jsonResponse({ error: 'EMPTY_AI_RESPONSE', message: 'AI แยกข้อมูลไม่ได้ กรุณาลองพูดใหม่อีกครั้ง' }, 502)
    }

    let parsed: { entries?: unknown[]; unclear?: unknown[] }
    try {
      const jsonMatch = rawText.match(/\{[\s\S]*\}/)
      parsed = JSON.parse(jsonMatch ? jsonMatch[0] : rawText) as { entries?: unknown[]; unclear?: unknown[] }
    } catch {
      console.error(`Gemini parse-ledger invalid JSON [${result.model}]:`, rawText.slice(0, 500))
      return jsonResponse({ error: 'INVALID_AI_JSON', message: 'AI แยกข้อมูลไม่ได้ กรุณาลองพูดใหม่อีกครั้ง' }, 502)
    }

    // 4. Validate ผลลัพธ์ฝั่งเซิร์ฟเวอร์ (amount > 0, วันที่ถูกต้อง, ไม่ใช่อนาคตเกินสมควร)
    const maxDate = addOneDay(currentDate)
    const unclear = Array.isArray(parsed.unclear)
      ? parsed.unclear.filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
      : []

    const validatedEntries: ParsedEntry[] = []
    for (const rawItem of Array.isArray(parsed.entries) ? parsed.entries : []) {
      const item = rawItem as Partial<ParsedEntry>
      const type = item.type === 'income' ? 'income' : item.type === 'expense' ? 'expense' : null
      const amount = typeof item.amount === 'number' ? item.amount : Number(item.amount)
      if (!type || Number.isNaN(amount) || amount <= 0) {
        unclear.push('พบรายการที่จำนวนเงินไม่ชัดเจนหรือน้อยกว่า 0')
        continue
      }

      const rawDate = typeof item.date === 'string' ? item.date.trim() : currentDate
      const safeDate = isValidDateString(rawDate, maxDate) ? rawDate : currentDate
      if (safeDate !== rawDate) {
        unclear.push(`ปรับวันที่ที่ไม่ถูกต้อง (${rawDate}) เป็นวันนี้แทน`)
      }

      const allowedCats = type === 'income' ? incomeCats : expenseCats
      const fallbackCat = type === 'income' ? 'เงินอุดหนุน/อื่น ๆ' : 'อื่น ๆ'
      const rawCat = typeof item.category === 'string' ? item.category.trim() : fallbackCat
      const matchedCat = allowedCats.includes(rawCat) ? rawCat : fallbackCat
      if (matchedCat !== rawCat) {
        unclear.push(`ไม่พบหมวด "${rawCat}" จึงจัดเป็น "${fallbackCat}" ให้ตรวจสอบก่อนบันทึก`)
      }

      const confidence =
        typeof item.confidence === 'number' && item.confidence >= 0 && item.confidence <= 1
          ? item.confidence
          : 0.7

      validatedEntries.push({
        date: safeDate,
        type,
        category: matchedCat,
        description: typeof item.description === 'string' ? item.description.trim() : '',
        amount: Math.round(amount * 100) / 100,
        confidence,
      })
    }

    return jsonResponse({ entries: validatedEntries, unclear })
  } catch (err) {
    if (timerStarted) console.timeEnd(timerLabel)
    console.error('parse-ledger error:', err instanceof Error ? err.message : err)
    return jsonResponse({ error: 'INTERNAL_ERROR', message: 'ระบบ AI ยังไม่พร้อมใช้งาน' }, 500)
  }
})
