import type { LedgerEntry, LedgerEntryType } from '../../types/db'

export type LedgerFilter = 'all' | LedgerEntryType

export interface CreateLedgerInput {
  userId: string
  entryType: LedgerEntryType
  category: string
  amount: number
  entryDate: string
  gardenId?: string | null
  note?: string
  source?: 'manual' | 'voice'
}

export interface ParsedLedgerDraft {
  id: string
  date: string
  type: LedgerEntryType
  category: string
  description: string
  amount: string
  confidence: number
}

export interface ParseLedgerResponse {
  entries: Array<{
    date: string
    type: LedgerEntryType
    category: string
    description: string
    amount: number
    confidence: number
  }>
  unclear: string[]
}

export type VoiceMicStatus = 'ready' | 'listening' | 'processing' | 'error'

export const INCOME_CATEGORIES = ['ขายผลผลิต', 'เงินอุดหนุน/อื่น ๆ'] as const
export const EXPENSE_CATEGORIES = [
  'ค่ากล้าพันธุ์',
  'ค่าปุ๋ย',
  'ค่ายา/สารบำรุง',
  'ค่าแรง',
  'ค่าน้ำ/ไฟฟ้า',
  'อื่น ๆ',
] as const

export interface LedgerSummary {
  income: number
  expense: number
  balance: number
}

export function summarizeLedger(entries: LedgerEntry[]): LedgerSummary {
  return entries.reduce(
    (acc, item) => {
      const amt = Number(item.amount) || 0
      if (item.entry_type === 'income') {
        acc.income += amt
      } else {
        acc.expense += amt
      }
      acc.balance = acc.income - acc.expense
      return acc
    },
    { income: 0, expense: 0, balance: 0 },
  )
}
