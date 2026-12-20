import { AlertCircle, Loader2, Mic, Plus, RefreshCw, Trash2, Wallet } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { BackButton } from '../../../components/ui/BackButton'
import type { LedgerEntryType } from '../../../types/db'
import { useAuth } from '../../auth/hooks/useAuth'
import { mapLedgerError } from '../api'
import { useCreateLedgerMutation, useDeleteLedgerMutation, useLedgerQuery } from '../hooks/useLedger'
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  summarizeLedger,
  type LedgerFilter,
  type ParsedLedgerDraft,
} from '../types'
import { VoiceEntryDialog } from './VoiceEntryDialog'

// หน้าบัญชีครัวเรือน / สวน (/ledger)
export function LedgerPage() {
  const { user } = useAuth()
  const { data: entries, isLoading, isError, error, refetch } = useLedgerQuery()
  const createMutation = useCreateLedgerMutation()
  const deleteMutation = useDeleteLedgerMutation()

  const [filter, setFilter] = useState<LedgerFilter>('all')
  const [showForm, setShowForm] = useState(false)
  const [showVoice, setShowVoice] = useState(false)
  const [voiceSaving, setVoiceSaving] = useState(false)
  const [voiceBanner, setVoiceBanner] = useState<string | null>(null)
  const [entryType, setEntryType] = useState<LedgerEntryType>('expense')
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0])
  const [amount, setAmount] = useState('')
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [note, setNote] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const summary = useMemo(() => summarizeLedger(entries ?? []), [entries])

  const filtered = useMemo(() => {
    const list = entries ?? []
    if (filter === 'all') return list
    return list.filter((item) => item.entry_type === filter)
  }, [entries, filter])

  const handleTypeChange = (nextType: LedgerEntryType) => {
    setEntryType(nextType)
    setCategory(nextType === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0])
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)
    if (!user) return

    const parsedAmount = Number(amount)
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setFormError('กรุณากรอกจำนวนเงินมากกว่า 0 บาท')
      return
    }

    try {
      await createMutation.mutateAsync({
        userId: user.id,
        entryType,
        category,
        amount: parsedAmount,
        entryDate,
        note,
      })
      setAmount('')
      setNote('')
      setShowForm(false)
    } catch (err) {
      setFormError(mapLedgerError(err))
    }
  }

  const handleVoiceConfirmSave = async (drafts: ParsedLedgerDraft[]) => {
    if (!user) return
    setVoiceSaving(true)
    setFormError(null)
    try {
      for (const item of drafts) {
        await createMutation.mutateAsync({
          userId: user.id,
          entryType: item.type,
          category: item.category,
          amount: Number(item.amount),
          entryDate: item.date,
          note: item.description,
          source: 'voice',
        })
      }
      setShowVoice(false)
      setVoiceBanner(`บันทึกรายการด้วยเสียงเรียบร้อยแล้ว ${drafts.length} รายการ`)
    } catch (err) {
      setFormError(mapLedgerError(err))
    } finally {
      setVoiceSaving(false)
    }
  }

  const categories = entryType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES

  return (
    <section className="space-y-4">
      <BackButton
        fallbackTo="/"
        hasUnsavedChanges={Boolean(showForm && (amount.trim() || note.trim()))}
        onStepBack={() => {
          if (showVoice) {
            setShowVoice(false)
            return true
          }
          if (showForm && !amount.trim() && !note.trim()) {
            setShowForm(false)
            return true
          }
          return false
        }}
      />
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">บัญชีครัวเรือน</h2>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            บันทึกรายรับและรายจ่ายของสวน
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setVoiceBanner(null)
              setShowForm(false)
              setShowVoice((v) => !v)
            }}
            aria-label="พูดบันทึกรายการด้วยเสียง"
            className="touch-target inline-flex items-center gap-1.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-3 text-sm font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300"
          >
            <Mic className="h-4 w-4" />
            พูด
          </button>
          <button
            type="button"
            onClick={() => {
              setShowVoice(false)
              setShowForm((v) => !v)
            }}
            className="touch-target inline-flex items-center gap-1.5 rounded-2xl bg-emerald-700 px-3.5 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            <Plus className="h-4 w-4" />
            เพิ่มรายการ
          </button>
        </div>
      </div>

      {voiceBanner && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
          {voiceBanner}
        </div>
      )}

      {showVoice && (
        <VoiceEntryDialog
          isSaving={voiceSaving}
          onConfirmSave={handleVoiceConfirmSave}
          onClose={() => setShowVoice(false)}
        />
      )}

      {/* การ์ดสรุปยอด */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl border border-stone-200 bg-white p-3 dark:border-stone-800 dark:bg-stone-900">
          <p className="text-xs text-stone-500 dark:text-stone-400">รายรับ</p>
          <p className="mt-1 text-sm font-bold text-emerald-700 dark:text-emerald-400">
            +{summary.income.toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-3 dark:border-stone-800 dark:bg-stone-900">
          <p className="text-xs text-stone-500 dark:text-stone-400">รายจ่าย</p>
          <p className="mt-1 text-sm font-bold text-red-600 dark:text-red-400">
            -{summary.expense.toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-3 dark:border-stone-800 dark:bg-stone-900">
          <p className="text-xs text-stone-500 dark:text-stone-400">คงเหลือ</p>
          <p className="mt-1 text-sm font-bold text-stone-900 dark:text-stone-100">
            {summary.balance.toLocaleString()}
          </p>
        </div>
      </div>

      {/* ฟอร์มเพิ่มรายการ */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-3xl border border-emerald-200 bg-white p-4 shadow-sm dark:border-emerald-900/60 dark:bg-stone-900"
        >
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleTypeChange('expense')}
              className={[
                'min-h-[44px] rounded-2xl text-sm font-semibold',
                entryType === 'expense'
                  ? 'bg-red-600 text-white'
                  : 'border border-stone-200 bg-stone-50 text-stone-700 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-300',
              ].join(' ')}
            >
              รายจ่าย
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('income')}
              className={[
                'min-h-[44px] rounded-2xl text-sm font-semibold',
                entryType === 'income'
                  ? 'bg-emerald-700 text-white'
                  : 'border border-stone-200 bg-stone-50 text-stone-700 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-300',
              ].join(' ')}
            >
              รายรับ
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium">หมวดหมู่</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">จำนวนเงิน (บาท)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3 text-base text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium">วันที่</label>
              <input
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">หมายเหตุ (ไม่บังคับ)</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="รายละเอียด"
                className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
              />
            </div>
          </div>

          {formError && <p className="text-sm text-red-600 dark:text-red-400">{formError}</p>}

          <button
            type="submit"
            disabled={createMutation.isPending}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            {createMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            บันทึกรายการ
          </button>
        </form>
      )}

      {/* ตัวกรอง */}
      <div className="flex gap-2">
        {(
          [
            ['all', 'ทั้งหมด'],
            ['income', 'รายรับ'],
            ['expense', 'รายจ่าย'],
          ] as const
        ).map(([val, label]) => (
          <button
            key={val}
            type="button"
            onClick={() => setFilter(val)}
            className={[
              'min-h-[44px] rounded-2xl px-4 text-sm font-semibold',
              filter === val
                ? 'bg-emerald-700 text-white'
                : 'border border-stone-200 bg-white text-stone-700 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300',
            ].join(' ')}
          >
            {label}
          </button>
        ))}
      </div>

      {isLoading && (
        <div className="space-y-2">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-16 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800" />
          ))}
        </div>
      )}

      {!isLoading && isError && (
        <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-900/60 dark:bg-red-950/40">
          <AlertCircle className="mx-auto h-8 w-8 text-red-600 dark:text-red-400" />
          <p className="mt-2 text-sm text-red-800 dark:text-red-200">{mapLedgerError(error)}</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-red-600 px-4 text-sm font-semibold text-white"
          >
            <RefreshCw className="h-4 w-4" />
            ลองใหม่
          </button>
        </div>
      )}

      {!isLoading && !isError && filtered.length === 0 && (
        <div className="rounded-3xl border border-stone-200 bg-white p-8 text-center dark:border-stone-800 dark:bg-stone-900">
          <Wallet className="mx-auto h-9 w-9 text-stone-400" />
          <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
            ยังไม่มีรายการบัญชี กดปุ่ม "เพิ่มรายการ" เพื่อเริ่มต้น
          </p>
        </div>
      )}

      {!isLoading && !isError && filtered.length > 0 && (
        <div className="space-y-2">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-stone-900"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-stone-900 dark:text-stone-100">
                  {item.category || 'ทั่วไป'}
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  {item.entry_date}
                  {item.note ? ` • ${item.note}` : ''}
                </p>
              </div>
              <span
                className={[
                  'text-sm font-bold',
                  item.entry_type === 'income'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400',
                ].join(' ')}
              >
                {item.entry_type === 'income' ? '+' : '-'}
                {Number(item.amount).toLocaleString()} ฿
              </span>
              <button
                type="button"
                aria-label="ลบรายการ"
                disabled={deleteMutation.isPending}
                onClick={() =>
                  user && void deleteMutation.mutateAsync({ id: item.id, userId: user.id })
                }
                className="touch-target flex items-center justify-center rounded-xl text-stone-400 hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
