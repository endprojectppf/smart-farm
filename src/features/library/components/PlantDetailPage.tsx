import { AlertCircle, Clock, Plus, RefreshCw, Sprout } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BackButton } from '../../../components/ui/BackButton'
import { useAuth } from '../../auth/hooks/useAuth'
import { mapLibraryError } from '../api'
import { usePlantDetailQuery } from '../hooks/usePlants'
import { VarietyInfoCard } from './VarietyInfoCard'

// หน้ารายละเอียดพืช (/library/:id)
export function PlantDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const { data: plant, isLoading, isError, error, refetch } = usePlantDetailQuery(id)

  const [selectedVarietyId, setSelectedVarietyId] = useState<string | null>(null)
  const [imgError, setImgError] = useState(false)

  const varieties = plant?.varieties ?? []
  const activeVariety =
    varieties.find((v) => v.id === selectedVarietyId) ?? varieties[0] ?? null
  const isVerified = varieties.some((v) => v.verified)

  return (
    <section className="space-y-4">
      <BackButton fallbackTo="/library" />

      {isLoading && (
        <div className="animate-pulse space-y-4 rounded-3xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
          <div className="h-40 rounded-2xl bg-stone-200 dark:bg-stone-800" />
          <div className="h-6 w-1/2 rounded-lg bg-stone-200 dark:bg-stone-800" />
          <div className="h-4 w-full rounded-lg bg-stone-200 dark:bg-stone-800" />
          <div className="h-24 rounded-2xl bg-stone-200 dark:bg-stone-800" />
        </div>
      )}

      {!isLoading && isError && (
        <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-900/60 dark:bg-red-950/40">
          <AlertCircle className="mx-auto h-8 w-8 text-red-600 dark:text-red-400" />
          <p className="mt-2 text-sm font-medium text-red-800 dark:text-red-200">
            {mapLibraryError(error)}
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

      {!isLoading && !isError && !plant && (
        <div className="rounded-3xl border border-stone-200 bg-white p-8 text-center dark:border-stone-800 dark:bg-stone-900">
          <Sprout className="mx-auto h-9 w-9 text-emerald-700/60 dark:text-emerald-400/60" />
          <p className="mt-2 text-base font-medium text-stone-700 dark:text-stone-300">
            ยังไม่พบข้อมูลพืชชนิดนี้
          </p>
        </div>
      )}

      {!isLoading && !isError && plant && (
        <>
          <div className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm dark:border-stone-800 dark:bg-stone-900">
            <div className="flex h-44 w-full items-center justify-center bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              {plant.image_url && !imgError ? (
                <img
                  src={plant.image_url}
                  alt={plant.name}
                  className="h-full w-full object-cover"
                  onError={() => setImgError(true)}
                />
              ) : (
                <Sprout className="h-14 w-14" />
              )}
            </div>

            <div className="space-y-3 p-5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">
                  {plant.name}
                </h2>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  {plant.category}
                </span>
                {!isVerified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                    <Clock className="h-3 w-3" />
                    รอแอดมินตรวจ
                  </span>
                )}
              </div>

              {plant.description && (
                <p className="text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                  {plant.description}
                </p>
              )}

              {user ? (
                <div className="pt-1">
                  <Link
                    to={`/garden/new?plantId=${plant.id}`}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-4 py-3 text-base font-semibold text-white hover:bg-emerald-800"
                  >
                    <Plus className="h-5 w-5" />
                    เพิ่มลงสวนของฉัน
                  </Link>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/40">
                  <p className="text-xs text-emerald-900 dark:text-emerald-200">
                    เข้าสู่ระบบเพื่อบันทึกพืชลงสวนของคุณ
                  </p>
                  <Link
                    to="/auth"
                    className="touch-target inline-flex shrink-0 items-center rounded-xl bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    เข้าสู่ระบบ
                  </Link>
                </div>
              )}
            </div>
          </div>

          {varieties.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {varieties.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedVarietyId(v.id)}
                  className={[
                    'min-h-[44px] shrink-0 rounded-2xl px-4 text-sm font-semibold transition-colors',
                    activeVariety?.id === v.id
                      ? 'bg-emerald-700 text-white'
                      : 'border border-stone-200 bg-white text-stone-700 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300',
                  ].join(' ')}
                >
                  {v.name}
                </button>
              ))}
            </div>
          )}

          {activeVariety ? (
            <VarietyInfoCard variety={activeVariety} />
          ) : (
            <div className="rounded-3xl border border-stone-200 bg-white p-5 text-center text-sm text-stone-500 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-400">
              ยังไม่มีข้อมูลสายพันธุ์สำหรับพืชชนิดนี้
            </div>
          )}
        </>
      )}
    </section>
  )
}
