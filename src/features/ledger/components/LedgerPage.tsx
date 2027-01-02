import { AlertCircle, Loader2, MapPin, Mic, Plus, RefreshCw, Trash2, Wallet } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useOverlay } from '../../../components/overlay/useOverlay'
import { BackButton } from '../../../components/ui/BackButton'
import { FloatingModal } from '../../../components/ui/FloatingWindow'
import { getBangkokDateString } from '../../../lib/date'
import type { LedgerEntryType } from '../../../types/db'
import { useAuth } from '../../auth/hooks/useAuth'
import { useMyGardensQuery } from '../../garden/hooks/useGardens'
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
  const [searchParams] = useSearchParams()
  const initialGardenId = searchParams.get('gardenId') ?? ''
  const gardensQuery = useMyGardensQuery()
  const { data: entries, isLoading, isError, error, refetch } = useLedgerQuery()
  const createMutation = useCreateLedgerMutation()
  const deleteMutation = useDeleteLedgerMutation()

  const [filter, setFilter] = useState<LedgerFilter>('all')
  const [gardenFilter, setGardenFilter] = useState<string>(initialGardenId || 'all')
  const [selectedGardenId, setSelectedGardenId] = useState<string>(initialGardenId)
  const [showForm, setShowForm] = useState(() => Boolean(initialGardenId))
  const { isOpen, openOverlay, closeOverlay } = useOverlay()
  const showVoice = isOpen('voice-entry')
  const [voiceSaving, setVoiceSaving] = useState(false)
  const [voiceBanner, setVoiceBanner] = useState<string | null>(null)
  const [entryType, setEntryType] = useState<LedgerEntryType>('expense')
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0])
  const [amount, setAmount] = useState('')
  const [entryDate, setEntryDate] = useState(() => getBangkokDateString())
  const [note, setNote] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const gardens = gardensQuery.data ?? []

  const gardenNameById = useMemo(() => {
    const map = new Map<string, string>()
    for (const g of gardensQuery.data ?? []) {
      map.set(g.id, g.name)
    }
    return map
  }, [gardensQuery.data])

  const plotScopedEntries = useMemo(() => {
    const list = entries ?? []
    if (gardenFilter === 'all') return list
    if (gardenFilter === 'unassigned') return list.filter((item) => !item.garden_id)
    return list.filter((item) => item.garden_id === gardenFilter)
  }, [entries, gardenFilter])

  const summary = useMemo(() => summarizeLedger(plotScopedEntries), [plotScopedEntries])

  const filtered = useMemo(() => {
    if (filter === 'all') return plotScopedEntries
    return plotScopedEntries.filter((item) => item.entry_type === filter)
  }, [plotScopedEntries, filter])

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
        gardenId: selectedGardenId || null,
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
          gardenId: selectedGardenId || null,
          entryType: item.type,
          category: item.category,
          amount: Number(item.amount),
          entryDate: item.date,
          note: item.description,
          source: 'voice',
        })
      }
      closeOverlay('voice-entry')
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
            closeOverlay('voice-entry')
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
            onClick={(e) => {
              setVoiceBanner(null)
              setShowForm(false)
              openOverlay({
                id: 'voice-entry',
                surface: 'modal',
                triggerElement: e.currentTarget,
              })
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
              closeOverlay('voice-entry')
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

      <FloatingModal
        open={showVoice}
        title="บันทึกบัญชีครัวเรือนด้วยเสียง"
        subtitle="พูดหรือแก้ไขข้อความ แล้วตรวจสอบรายการก่อนบันทึก"
        maxWidthClass="max-w-xl"
        onClose={() => closeOverlay('voice-entry')}
      >
        <div className="space-y-3">
          {gardens.length > 0 && (
            <div className="rounded-2xl border border-stone-200 bg-stone-50 p-3 text-xs dark:border-stone-800 dark:bg-stone-950">
              <label className="mb-1 flex items-center gap-1.5 font-semibold text-stone-700 dark:text-stone-300">
                <MapPin className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                ผูกชุดรายการจากเสียงนี้กับแปลงเกษตร (ไม่บังคับ)
              </label>
              <select
                value={selectedGardenId}
                onChange={(e) => setSelectedGardenId(e.target.value)}
                className="min-h-9 w-full rounded-xl border border-stone-300 bg-white px-2.5 text-xs text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
              >
                <option value="">-- ไม่ระบุแปลง (รวมทั่วไป) --</option>
                {gardens.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <VoiceEntryDialog
            isSaving={voiceSaving}
            onConfirmSave={handleVoiceConfirmSave}
            onClose={() => closeOverlay('voice-entry')}
          />
        </div>
      </FloatingModal>

      {/* การ์ดสรุปยอด */}
      {gardenFilter !== 'all' && (
        <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          สรุปยอดเฉพาะ:{' '}
          {gardenFilter === 'unassigned'
            ? 'รายการไม่ระบุแปลง'
            : gardenNameById.get(gardenFilter) ?? 'แปลงที่เลือก'}
        </p>
      )}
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

          {gardens.length > 0 && (
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-medium">
                <MapPin className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                ผูกกับแปลงเกษตร (ไม่บังคับ)
              </label>
              <select
                value={selectedGardenId}
                onChange={(e) => setSelectedGardenId(e.target.value)}
                className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
              >
                <option value="">-- ไม่ระบุแปลง (รวมทั่วไป) --</option>
                {gardens.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
          )}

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

      {/* ตัวกรองประเภทและแปลง */}
      <div className="flex flex-wrap items-center justify-between gap-2">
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

        {gardens.length > 0 && (
          <select
            aria-label="กรองตามแปลงเกษตร"
            value={gardenFilter}
            onChange={(e) => {
              const next = e.target.value
              setGardenFilter(next)
              if (next !== 'all' && next !== 'unassigned') {
                setSelectedGardenId(next)
              }
            }}
            className="min-h-[44px] rounded-2xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-700 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200"
          >
            <option value="all">ทุกแปลง ({entries?.length ?? 0})</option>
            {gardens.map((g) => (
              <option key={g.id} value={g.id}>
                เฉพาะ: {g.name}
              </option>
            ))}
            <option value="unassigned">ไม่ระบุแปลง</option>
          </select>
        )}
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
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="truncate text-sm font-bold text-stone-900 dark:text-stone-100">
                    {item.category || 'ทั่วไป'}
                  </p>
                  {item.garden_id && gardenNameById.get(item.garden_id) && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <MapPin className="h-2.5 w-2.5" />
                      {gardenNameById.get(item.garden_id)}
                    </span>
                  )}
                </div>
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
