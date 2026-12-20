import { AlertCircle, Plus, RefreshCw, Sprout } from 'lucide-react'
import { Link } from 'react-router-dom'
import { BackButton } from '../../../components/ui/BackButton'
import { mapGardenError } from '../api'
import { useMyGardensQuery } from '../hooks/useGardens'
import { GardenCard } from './GardenCard'

// หน้าหลักของโมดูลสวนของฉัน (/garden)
export function GardenListPage() {
  const { data: gardens, isLoading, isError, error, refetch } = useMyGardensQuery()

  return (
    <section className="space-y-4">
      <BackButton fallbackTo="/" />
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">สวนของฉัน</h2>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            บันทึกพืชที่ปลูกและติดตามการดูแลประจำวัน
          </p>
        </div>

        <Link
          to="/garden/new"
          className="touch-target inline-flex shrink-0 items-center gap-1.5 rounded-2xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          <Plus className="h-4 w-4" />
          เพิ่มพืช
        </Link>
      </div>

      {/* กำลังโหลด */}
      {isLoading && (
        <div className="space-y-3" aria-label="กำลังโหลดข้อมูลสวน">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="flex animate-pulse items-center gap-3.5 rounded-3xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-stone-900"
            >
              <div className="h-16 w-16 shrink-0 rounded-2xl bg-stone-200 dark:bg-stone-800" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-1/2 rounded-lg bg-stone-200 dark:bg-stone-800" />
                <div className="h-3 w-2/3 rounded-lg bg-stone-200 dark:bg-stone-800" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* เกิดข้อผิดพลาด */}
      {!isLoading && isError && (
        <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-900/60 dark:bg-red-950/40">
          <AlertCircle className="mx-auto h-8 w-8 text-red-600 dark:text-red-400" />
          <p className="mt-2 text-sm font-medium text-red-800 dark:text-red-200">
            {mapGardenError(error)}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-red-600 px-5 text-sm font-semibold text-white hover:bg-red-700"
          >
            <RefreshCw className="h-4 w-4" />
            ลองใหม่
          </button>
        </div>
      )}

      {/* ยังไม่มีพืชในสวน */}
      {!isLoading && !isError && (gardens?.length ?? 0) === 0 && (
        <div className="rounded-3xl border border-stone-200 bg-white p-8 text-center dark:border-stone-800 dark:bg-stone-900">
          <Sprout className="mx-auto h-10 w-10 text-emerald-700/70 dark:text-emerald-400/70" />
          <p className="mt-3 text-base font-semibold text-stone-800 dark:text-stone-200">
            ยังไม่มีพืชในสวนของคุณเลย
          </p>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            เริ่มเพิ่มพืชต้นแรกเพื่อบันทึกการรดน้ำและดูแลสวนกันเถอะ
          </p>
          <Link
            to="/garden/new"
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-emerald-700 px-5 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            <Plus className="h-4 w-4" />
            เพิ่มพืชต้นแรก
          </Link>
        </div>
      )}

      {/* รายการพืชในสวน */}
      {!isLoading && !isError && (gardens?.length ?? 0) > 0 && (
        <div className="space-y-3">
          {gardens!.map((item) => (
            <GardenCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </section>
  )
}
