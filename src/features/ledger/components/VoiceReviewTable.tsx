import { AlertTriangle, Check, Loader2, Mic, Plus, Trash2, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { LedgerEntryType } from '../../../types/db'
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type ParsedLedgerDraft,
} from '../types'

interface VoiceReviewTableProps {
  initialEntries: ParsedLedgerDraft[]
  unclearNotes: string[]
  isSaving: boolean
  onConfirmSave: (entries: ParsedLedgerDraft[]) => Promise<void>
  onSpeakAgain: () => void
  onCancel: () => void
}

// หน้าตรวจสอบก่อนบันทึก: ตาราง/การ์ดแก้ไขรายการที่ AI แยกได้ พร้อมไฮไลต์เตือนและสรุปยอด
export function VoiceReviewTable({
  initialEntries,
  unclearNotes,
  isSaving,
  onConfirmSave,
  onSpeakAgain,
  onCancel,
}: VoiceReviewTableProps) {
  const [rows, setRows] = useState<ParsedLedgerDraft[]>(initialEntries)
  const [rowError, setRowError] = useState<string | null>(null)

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => {
        const amt = Number(r.amount) || 0
        if (amt > 0) {
          if (r.type === 'income') acc.income += amt
          else acc.expense += amt
        }
        return acc
      },
      { income: 0, expense: 0 },
    )
  }, [rows])

  const updateRow = (id: string, patch: Partial<ParsedLedgerDraft>) => {
    setRowError(null)
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r
        const next = { ...r, ...patch }
        if (patch.type && patch.type !== r.type) {
          next.category =
            patch.type === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]
        }
        return next
      }),
    )
  }

  const addEmptyRow = () => {
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' })
    setRows((prev) => [
      ...prev,
      {
        id: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date: today,
        type: 'expense',
        category: EXPENSE_CATEGORIES[0],
        description: '',
        amount: '',
        confidence: 1,
      },
    ])
  }

  const removeRow = (id: string) => {
    setRows((prev) => prev.filter((r) => r.id !== id))
  }

  const handleSave = () => {
    setRowError(null)
    if (rows.length === 0) {
      setRowError('ไม่มีรายการให้บันทึก กรุณาเพิ่มรายการหรือพูดใหม่นะ')
      return
    }
    const invalid = rows.find((r) => !r.date || Number(r.amount) <= 0 || Number.isNaN(Number(r.amount)))
    if (invalid) {
      setRowError('กรุณาตรวจสอบวันที่และกรอกจำนวนเงินมากกว่า 0 ให้ครบทุกแถวนะ')
      return
    }
    void onConfirmSave(rows)
  }

  return (
    <div className="space-y-3 rounded-3xl border border-emerald-200 bg-white p-4 shadow-sm dark:border-emerald-900/60 dark:bg-stone-900">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
          ตรวจสอบก่อนบันทึก ({rows.length} รายการ)
        </h3>
        <button
          type="button"
          onClick={addEmptyRow}
          className="touch-target inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300"
        >
          <Plus className="h-3.5 w-3.5" />
          เพิ่มแถว
        </button>
      </div>

      {/* แจ้งเตือนส่วนที่ไม่ชัดเจนจาก AI */}
      {unclearNotes.length > 0 && (
        <div className="space-y-1 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <p className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            จุดที่ควรตรวจสอบเพิ่มเติม:
          </p>
          <ul className="list-disc space-y-0.5 pl-5">
            {unclearNotes.map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>
        </div>
      )}

      {/* รายการแก้ไขได้ */}
      <div className="space-y-2.5">
        {rows.map((row) => {
          const isLowConfidence = row.confidence < 0.7
          const categories = row.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
          return (
            <div
              key={row.id}
              className={[
                'space-y-2 rounded-2xl border p-3',
                isLowConfidence
                  ? 'border-amber-300 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/20'
                  : 'border-stone-200 bg-stone-50/60 dark:border-stone-800 dark:bg-stone-950/60',
              ].join(' ')}
            >
              <div className="flex items-center justify-between gap-2">
                {isLowConfidence ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                    <AlertTriangle className="h-3 w-3" />
                    ความมั่นใจต่ำ ({Math.round(row.confidence * 100)}%) โปรดตรวจ
                  </span>
                ) : (
                  <span className="text-[11px] text-stone-500 dark:text-stone-400">
                    ตรวจสอบรายการ
                  </span>
                )}

                <button
                  type="button"
                  aria-label="ลบแถวนี้"
                  onClick={() => removeRow(row.id)}
                  className="touch-target flex items-center justify-center rounded-xl text-stone-400 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-0.5 block text-[11px] text-stone-500">วันที่</label>
                  <input
                    type="date"
                    value={row.date}
                    onChange={(e) => updateRow(row.id, { date: e.target.value })}
                    className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-2.5 text-xs text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[11px] text-stone-500">ประเภท</label>
                  <select
                    value={row.type}
                    onChange={(e) =>
                      updateRow(row.id, { type: e.target.value as LedgerEntryType })
                    }
                    className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-2.5 text-xs font-semibold text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                  >
                    <option value="expense">รายจ่าย</option>
                    <option value="income">รายรับ</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-0.5 block text-[11px] text-stone-500">หมวดหมู่</label>
                  <select
                    value={row.category}
                    onChange={(e) => updateRow(row.id, { category: e.target.value })}
                    className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-2.5 text-xs text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-0.5 block text-[11px] text-stone-500">จำนวนเงิน (บาท)</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={row.amount}
                    onChange={(e) => updateRow(row.id, { amount: e.target.value })}
                    className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-2.5 text-sm font-bold text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-0.5 block text-[11px] text-stone-500">รายละเอียด</label>
                <input
                  type="text"
                  value={row.description}
                  onChange={(e) => updateRow(row.id, { description: e.target.value })}
                  placeholder="รายละเอียดเพิ่มเติม"
                  className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-2.5 text-xs text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                />
              </div>
            </div>
          )
        })}
      </div>

      {/* ยอดรวมชุดที่จะบันทึก */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-emerald-50/70 p-3 text-xs dark:bg-emerald-950/30">
        <div>
          <span className="text-stone-600 dark:text-stone-400">รายรับรวม: </span>
          <span className="font-bold text-emerald-700 dark:text-emerald-400">
            +{totals.income.toLocaleString()} ฿
          </span>
        </div>
        <div className="text-right">
          <span className="text-stone-600 dark:text-stone-400">รายจ่ายรวม: </span>
          <span className="font-bold text-red-600 dark:text-red-400">
            -{totals.expense.toLocaleString()} ฿
          </span>
        </div>
      </div>

      {rowError && (
        <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
          {rowError}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSaving}
          className="min-h-[44px] inline-flex flex-1 items-center justify-center gap-1 rounded-2xl border border-stone-300 bg-white px-3 text-xs font-semibold text-stone-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
        >
          <X className="h-4 w-4" />
          ยกเลิก
        </button>
        <button
          type="button"
          onClick={onSpeakAgain}
          disabled={isSaving}
          className="min-h-[44px] inline-flex flex-1 items-center justify-center gap-1 rounded-2xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          <Mic className="h-4 w-4" />
          พูดใหม่
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={isSaving}
          className="min-h-[44px] inline-flex w-full items-center justify-center gap-1.5 rounded-2xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
        >
          {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          {isSaving ? 'กำลังบันทึก...' : 'ยืนยันบันทึกทั้งหมด'}
        </button>
      </div>
    </div>
  )
}
