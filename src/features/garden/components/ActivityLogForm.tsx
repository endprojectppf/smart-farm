import { Loader2, Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { mapGardenError } from '../api'
import { useCreateGardenLogMutation } from '../hooks/useGardens'
import { ACTIVITY_LABELS, type GardenActivityType } from '../types'

const ACTIVITY_OPTIONS: GardenActivityType[] = ['water', 'fertilize', 'medicine', 'note']

interface ActivityLogFormProps {
  gardenId: string
  onDone: () => void
}

// ฟอร์มบันทึกกิจกรรม (รดน้ำ, ใส่ปุ๋ย, พ่นยา, อื่น ๆ)
export function ActivityLogForm({ gardenId, onDone }: ActivityLogFormProps) {
  const mutation = useCreateGardenLogMutation()
  const [logType, setLogType] = useState<GardenActivityType>('water')
  const [loggedAt, setLoggedAt] = useState(() => new Date().toISOString().slice(0, 10))
  const [note, setNote] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    try {
      await mutation.mutateAsync({ gardenId, logType, loggedAt, note })
      setNote('')
      onDone()
    } catch (err) {
      setErrorMsg(mapGardenError(err))
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-3xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30"
    >
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="ชนิดกิจกรรม">
        {ACTIVITY_OPTIONS.map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => setLogType(type)}
            className={[
              'min-h-[44px] rounded-2xl text-sm font-semibold transition-colors',
              logType === type
                ? 'bg-emerald-700 text-white'
                : 'border border-stone-200 bg-white text-stone-700 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300',
            ].join(' ')}
          >
            {ACTIVITY_LABELS[type]}
          </button>
        ))}
      </div>

      <div>
        <label htmlFor="log-date" className="mb-1 block text-xs font-medium">
          วันที่ทำกิจกรรม
        </label>
        <input
          id="log-date"
          type="date"
          value={loggedAt}
          onChange={(e) => setLoggedAt(e.target.value)}
          className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3 text-base text-stone-900 outline-none focus:border-emerald-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
        />
      </div>

      <div>
        <label htmlFor="log-note" className="mb-1 block text-xs font-medium">
          หมายเหตุสั้น ๆ (ไม่บังคับ)
        </label>
        <input
          id="log-note"
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="เช่น รดน้ำช่วงเช้า, ใส่ปุ๋ยคอก 1 กำมือ"
          className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3.5 text-base text-stone-900 outline-none focus:border-emerald-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
        />
      </div>

      {errorMsg && (
        <p className="text-sm text-red-600 dark:text-red-400" role="alert">
          {errorMsg}
        </p>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={onDone}
          className="min-h-[44px] flex-1 rounded-2xl border border-stone-300 bg-white text-sm font-semibold text-stone-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
        >
          ยกเลิก
        </button>
        <button
          type="submit"
          disabled={mutation.isPending}
          className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-emerald-700 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
        >
          {mutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
          บันทึกกิจกรรม
        </button>
      </div>
    </form>
  )
}
