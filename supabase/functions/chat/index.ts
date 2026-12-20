// Edge Function: แชตผู้ช่วยสวนด้วย Google Gemini API (Streaming + Low Thinking + ประวัติ 8 ข้อความล่าสุด)
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'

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

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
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

  const timerLabel = `gemini-chat-${crypto.randomUUID().slice(0, 8)}`
  let timerStarted = false

  try {
    const apiKey = Deno.env.get('GEMINI_API_KEY')
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: 'AI_NOT_CONFIGURED', message: 'ระบบ AI ยังไม่พร้อมใช้งาน' }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      )
    }

    const { message, contextText, history } = (await req.json()) as {
      message?: string
      contextText?: string
      history?: ChatHistoryItem[]
    }

    if (!message?.trim()) {
      return new Response(JSON.stringify({ error: 'กรุณาพิมพ์คำถาม' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const systemText = `คุณคือผู้ช่วยประจำสวนที่ตอบคำถามเกษตรกรไทยด้วยภาษาสุภาพ เข้าใจง่าย กระชับ${
      contextText ? `\n\nข้อมูลอ้างอิงจากคลังความรู้:\n${contextText}` : ''
    }`
    const contents = buildGeminiContents(Array.isArray(history) ? history : [], message)

    console.time(timerLabel)
    timerStarted = true
    const streamResult = await openGeminiStream(apiKey, systemText, contents)

    if (!streamResult.ok) {
      console.timeEnd(timerLabel)
      timerStarted = false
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
