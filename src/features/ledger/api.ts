import { isSupabaseConfigured, supabase, supabaseAnonKey, supabaseUrl } from '../../lib/supabase'
import type { LedgerEntry } from '../../types/db'
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type CreateLedgerInput,
  type ParseLedgerResponse,
} from './types'

export function mapLedgerError(err: unknown): string {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return 'เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่นะ'
  }
  const msg = err instanceof Error ? err.message.toLowerCase() : ''
  if (msg.includes('failed to fetch') || msg.includes('network')) {
    return 'เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่นะ'
  }
  return 'ไม่สามารถทำรายการบัญชีได้ในขณะนี้ ลองใหม่อีกครั้งนะ'
}

export async function fetchLedgerEntries(userId: string): Promise<LedgerEntry[]> {
  if (!isSupabaseConfigured) return []

  const { data, error } = await supabase
    .from('ledger_entries')
    .select('*')
    .eq('user_id', userId)
    .order('entry_date', { ascending: false })

  if (error) throw error
  return (data ?? []) as LedgerEntry[]
}

export async function createLedgerEntry(input: CreateLedgerInput): Promise<LedgerEntry> {
  const { data, error } = await supabase
    .from('ledger_entries')
    .insert({
      user_id: input.userId,
      garden_id: input.gardenId || null,
      entry_type: input.entryType,
      category: input.category,
      amount: input.amount,
      note: input.note?.trim() || null,
      entry_date: input.entryDate,
      source: input.source ?? 'manual',
    })
    .select('*')
    .single()

  if (error) throw error
  return data as LedgerEntry
}

export async function deleteLedgerEntry(id: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from('ledger_entries')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)

  if (error) throw error
}

// ส่งข้อความหรือไฟล์เสียงชั่วคราวไปให้ Edge Function parse-ledger แยกรายการบัญชี (ไม่บันทึกลง DB)
export async function parseLedgerByVoice(params: {
  text?: string
  audioBase64?: string
  audioMimeType?: string
}): Promise<ParseLedgerResponse> {
  if (!isSupabaseConfigured) {
    throw new Error('ระบบ AI ยังไม่พร้อมใช้งาน')
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('เครือข่ายล้มเหลว กรุณาตรวจอินเทอร์เน็ตแล้วลองใหม่นะ')
  }

  const { data: sessionData } = await supabase.auth.getSession()
  const token = sessionData.session?.access_token
  if (!token) {
    throw new Error('กรุณาเข้าสู่ระบบก่อนใช้งาน')
  }

  const currentDate = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' })

  const res = await fetch(`${supabaseUrl}/functions/v1/parse-ledger`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      text: params.text,
      audioBase64: params.audioBase64,
      audioMimeType: params.audioMimeType,
      currentDate,
      timezone: 'Asia/Bangkok',
      incomeCategories: [...INCOME_CATEGORIES],
      expenseCategories: [...EXPENSE_CATEGORIES],
    }),
  })

  const json = (await res.json().catch(() => null)) as
    | (ParseLedgerResponse & { error?: string; message?: string })
    | null

  if (!res.ok || !json || json.error) {
    throw new Error(json?.message || 'AI แยกข้อมูลไม่ได้ กรุณาลองพูดใหม่อีกครั้ง')
  }

  return {
    entries: Array.isArray(json.entries) ? json.entries : [],
    unclear: Array.isArray(json.unclear) ? json.unclear : [],
  }
}
