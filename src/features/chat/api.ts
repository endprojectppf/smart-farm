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

// ค้นข้อมูลเบื้องต้นจากตาราง plants เพื่อใช้เป็นบริบท RAG
async function searchLibraryContext(queryText: string): Promise<string> {
  const keywords = queryText.trim().split(/\s+/).slice(0, 3).join(' ')
  if (!keywords) return ''
  const { data } = await supabase
    .from('plants')
    .select('name, category, description')
    .ilike('name', `%${keywords}%`)
    .limit(3)
  if (!data || data.length === 0) return ''
  return data
    .map((p) => `- ${p.name} (${p.category}): ${p.description ?? ''}`)
    .join('\n')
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

  const contextText = await searchLibraryContext(trimmed)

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
