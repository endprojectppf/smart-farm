import { isSupabaseConfigured, supabase, supabaseAnonKey, supabaseUrl } from '../../lib/supabase'
import type { ChatMessage } from '../../types/db'
import type { ChatHistoryTurn, ChatReplyResult } from './types'

const MAX_CHAT_HISTORY = 8

export function mapChatError(err: unknown): string {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return 'เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่นะ'
  }
  const msg = err instanceof Error ? err.message.toLowerCase() : ''
  if (msg.includes('failed to fetch') || msg.includes('network')) {
    return 'เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่นะ'
  }
  return 'ไม่สามารถโหลดประวัติแชตได้ ลองใหม่อีกครั้งนะ'
}

export async function fetchChatMessages(userId: string): Promise<ChatMessage[]> {
  if (!isSupabaseConfigured) return []
  const { data, error } = await supabase
    .from('chat_messages')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: true })
  if (error) throw error
  return (data ?? []) as ChatMessage[]
}

export async function clearChatMessages(userId: string): Promise<void> {
  const { error } = await supabase.from('chat_messages').delete().eq('user_id', userId)
  if (error) throw error
}

// รวมบริบทจากแปลง GIS + ดัชนีดาวเทียม NDVI/NDMI ล่าสุด + GeoAI + คลังความรู้ยางพาราภาคใต้
async function buildSmartFarmContext(userId: string, queryText: string): Promise<string> {
  const sections: string[] = []

  // 1. ข้อมูลแปลงเกษตรและดัชนีดาวเทียมล่าสุดของผู้ใช้
  try {
    const { data: plots } = await supabase
      .from('farm_plots')
      .select('id, plot_name, crop_type, variety_name, rubber_phase, calculated_area_rai, district, province')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })
      .limit(3)

    if (plots && plots.length > 0) {
      const plotIds = plots.map((p) => p.id as string)
      const [idxRes, anomRes] = await Promise.all([
        supabase
          .from('vegetation_indices')
          .select('plot_id, observed_date, ndvi_mean, ndmi_mean, cloud_cover_pct, rainfall_mm_7d, is_demo')
          .in('plot_id', plotIds)
          .order('observed_date', { ascending: false })
          .limit(6),
        supabase
          .from('anomaly_events')
          .select('plot_id, detected_date, anomaly_type, severity, rule_summary, is_demo')
          .in('plot_id', plotIds)
          .order('detected_date', { ascending: false })
          .limit(4),
      ])

      const plotLines = plots.map((p) => {
        const latestIdx =
          (idxRes.data ?? []).find((r) => r.plot_id === p.id && !r.is_demo) ??
          (idxRes.data ?? []).find((r) => r.plot_id === p.id)
        const latestAnom =
          latestIdx && !latestIdx.is_demo
            ? (anomRes.data ?? []).find((a) => a.plot_id === p.id && !a.is_demo)
            : (anomRes.data ?? []).find((a) => a.plot_id === p.id)
        const idxText = latestIdx
          ? `ล่าสุด ${latestIdx.observed_date}: NDVI=${latestIdx.ndvi_mean ?? '-'}, NDMI=${latestIdx.ndmi_mean ?? '-'}, เมฆ=${latestIdx.cloud_cover_pct ?? '-'}%, ฝน7วัน=${latestIdx.rainfall_mm_7d ?? '-'}มม.${latestIdx.is_demo ? ' [Demo]' : ''}`
          : 'ยังไม่ซิงค์ดาวเทียม'
        const anomText = latestAnom ? ` | GeoAI: ${latestAnom.anomaly_type} (${latestAnom.severity}) - ${latestAnom.rule_summary}` : ''
        return `- แปลง "${p.plot_name}" (${p.crop_type}${p.variety_name ? `/${p.variety_name}` : ''}, ระยะ ${p.rubber_phase}, ${p.calculated_area_rai ?? '-'} ไร่, ${p.district ?? ''} ${p.province ?? ''}): ${idxText}${anomText}`
      })

      sections.push(`ข้อมูลแปลงเกษตรของผู้ใช้:\n${plotLines.join('\n')}`)
    }
  } catch {
    // ข้ามหากยังไม่ได้รัน migration 008/009
  }

  // 2. ข้อมูลอ้างอิงจากคลังพืชและโรคพืช (เน้นพืชนำร่องยางพาราหรือคำค้น)
  const keywords = queryText.trim().split(/\s+/).slice(0, 3).join(' ')
  if (keywords) {
    const { data: plants } = await supabase
      .from('plants')
      .select('name, category, description')
      .or(`name.ilike.%${keywords}%,name.eq.ยางพารา`)
      .limit(3)
    if (plants && plants.length > 0) {
      sections.push(
        `คลังความรู้พืช:\n${plants.map((p) => `- ${p.name} (${p.category}): ${p.description ?? ''}`).join('\n')}`,
      )
    }

    const { data: diseases } = await supabase
      .from('diseases')
      .select('name, symptoms, prevention')
      .ilike('name', `%${keywords}%`)
      .limit(2)
    if (diseases && diseases.length > 0) {
      sections.push(
        `ข้อมูลโรคพืชที่เกี่ยวข้อง:\n${diseases.map((d) => `- ${d.name}: อาการ ${d.symptoms ?? '-'} | แนวทางป้องกัน ${d.prevention ?? '-'}`).join('\n')}`,
      )
    }
  }

  return sections.join('\n\n')
}

export async function sendChatMessage(params: {
  userId: string
  content: string
  history: ChatHistoryTurn[]
  onDelta?: (accumulatedReply: string) => void
  onUserSaved?: () => void
}): Promise<ChatReplyResult> {
  const trimmed = params.content.trim()
  const recentHistory = params.history.slice(-MAX_CHAT_HISTORY)

  await supabase.from('chat_messages').insert({
    user_id: params.userId,
    role: 'user',
    content: trimmed,
  })
  params.onUserSaved?.()

  const contextText = await buildSmartFarmContext(params.userId, trimmed)

  try {
    if (!isSupabaseConfigured) {
      return { aiReady: false, reply: 'ระบบ AI ยังไม่พร้อมใช้งาน' }
    }

    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData.session?.access_token
    if (!token) {
      return { aiReady: false, reply: 'กรุณาเข้าสู่ระบบก่อนใช้งานผู้ช่วย AI' }
    }

    const res = await fetch(`${supabaseUrl}/functions/v1/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        message: trimmed,
        contextText,
        history: recentHistory,
      }),
    })

    if (!res.ok) {
      const errBody = (await res.json().catch(() => null)) as { message?: string } | null
      return {
        aiReady: false,
        reply: errBody?.message || 'ระบบ AI ยังไม่พร้อมใช้งาน',
      }
    }

    const contentType = res.headers.get('content-type') || ''
    let fullReply = ''

    if (contentType.includes('text/event-stream') && res.body) {
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      const processLine = (line: string) => {
        const clean = line.trim()
        if (!clean.startsWith('data:')) return
        const raw = clean.slice(5).trim()
        if (!raw || raw === '[DONE]') return
        try {
          const parsed = JSON.parse(raw) as { delta?: string }
          if (parsed.delta) {
            fullReply += parsed.delta
            params.onDelta?.(fullReply)
          }
        } catch {
          // ข้ามบรรทัด SSE ที่ยังไม่สมบูรณ์
        }
      }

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
    } else {
      const json = (await res.json()) as { reply?: string; error?: string }
      if (!json.error && json.reply) {
        fullReply = json.reply
        params.onDelta?.(fullReply)
      }
    }

    const finalReply = fullReply.trim()
    if (!finalReply) {
      return { aiReady: false, reply: 'ระบบ AI ยังไม่พร้อมใช้งาน' }
    }

    await supabase.from('chat_messages').insert({
      user_id: params.userId,
      role: 'assistant',
      content: finalReply,
    })
    return { aiReady: true, reply: finalReply }
  } catch {
    return { aiReady: false, reply: 'ระบบ AI ยังไม่พร้อมใช้งาน' }
  }
}
