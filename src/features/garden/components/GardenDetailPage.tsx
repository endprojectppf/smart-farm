import {
  AlertCircle,
  Calendar,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Sprout,
  Trash2,
  Trees,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { BackButton } from '../../../components/ui/BackButton'
import { useAuth } from '../../auth/hooks/useAuth'
import { mapGardenError } from '../api'
import {
  useDeleteGardenLogMutation,
  useDeleteGardenMutation,
  useGardenDetailQuery,
} from '../hooks/useGardens'
import { ACTIVITY_LABELS, type GardenActivityType } from '../types'
import { ActivityLogForm } from './ActivityLogForm'

function formatThaiDate(dateStr: string) {
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return dateStr
  return date.toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' })
}

// หน้ารายละเอียดพืชในสวน (/garden/:id)
export function GardenDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { data: garden, isLoading, isError, error, refetch } = useGardenDetailQuery(id)
  const deleteGardenMutation = useDeleteGardenMutation()
  const deleteLogMutation = useDeleteGardenLogMutation()

  const [showLogForm, setShowLogForm] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [imgError, setImgError] = useState(false)

  const handleDeleteGarden = async () => {
    if (!garden || !user) return
    await deleteGardenMutation.mutateAsync({ gardenId: garden.id, userId: user.id })
    navigate('/garden', { replace: true })
  }

  const imageSrc = garden?.photo_url || garden?.plants?.image_url || null

  return (
    <section className="space-y-4">
      <BackButton
        fallbackTo="/garden"
        onStepBack={() => {
          if (confirmDelete) {
            setConfirmDelete(false)
            return true
          }
          if (showLogForm) {
            setShowLogForm(false)
            return true
          }
          return false
        }}
      />

      {isLoading && (
        <div className="animate-pulse space-y-4 rounded-3xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
          <div className="h-40 rounded-2xl bg-stone-200 dark:bg-stone-800" />
          <div className="h-6 w-1/2 rounded-lg bg-stone-200 dark:bg-stone-800" />
          <div className="h-20 rounded-2xl bg-stone-200 dark:bg-stone-800" />
        </div>
      )}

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

      {!isLoading && !isError && !garden && (
        <div className="rounded-3xl border border-stone-200 bg-white p-8 text-center dark:border-stone-800 dark:bg-stone-900">
          <Sprout className="mx-auto h-9 w-9 text-emerald-700/60 dark:text-emerald-400/60" />
          <p className="mt-2 text-base font-medium text-stone-700 dark:text-stone-300">
            ไม่พบข้อมูลพืชในสวนรายการนี้
          </p>
        </div>
      )}

      {!isLoading && !isError && garden && (
        <>
          <div className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm dark:border-stone-800 dark:bg-stone-900">
            <div className="flex h-44 w-full items-center justify-center bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              {imageSrc && !imgError ? (
                <img
                  src={imageSrc}
                  alt={garden.name}
                  className="h-full w-full object-cover"
                  onError={() => setImgError(true)}
                />
              ) : (
                <Sprout className="h-14 w-14" />
              )}
            </div>

            <div className="space-y-3 p-5">
              <div>
                <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">
                  {garden.name}
                </h2>
                {garden.plants && (
                  <p className="text-sm text-emerald-700 dark:text-emerald-400">
                    ชนิดพืช: {garden.plants.name}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-3 text-sm text-stone-600 dark:text-stone-300">
                {garden.tree_count != null && (
                  <span className="inline-flex items-center gap-1.5">
                    <Trees className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                    {garden.tree_count.toLocaleString()} ต้น
                  </span>
                )}
                {garden.planted_on && (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                    ปลูกเมื่อ {formatThaiDate(garden.planted_on)}
                  </span>
                )}
                {garden.location_note && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                    {garden.location_note}
                  </span>
                )}
              </div>

              <div className="flex gap-2 pt-1">
                <Link
                  to={`/garden/${garden.id}/edit`}
                  className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl border border-stone-200 bg-stone-50 text-sm font-semibold text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
                >
                  <Pencil className="h-4 w-4" />
                  แก้ไข
                </Link>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl border border-red-200 bg-red-50 text-sm font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                >
                  <Trash2 className="h-4 w-4" />
                  ลบ
                </button>
              </div>

              {confirmDelete && (
                <div className="space-y-2 rounded-2xl border border-red-200 bg-red-50 p-3.5 dark:border-red-900/60 dark:bg-red-950/40">
                  <p className="text-sm font-medium text-red-800 dark:text-red-200">
                    ยืนยันลบ "{garden.name}" และประวัติกิจกรรมทั้งหมดใช่ไหม?
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="min-h-[44px] flex-1 rounded-xl border border-stone-300 bg-white text-sm font-semibold text-stone-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="button"
                      disabled={deleteGardenMutation.isPending}
                      onClick={() => void handleDeleteGarden()}
                      className="min-h-[44px] flex-1 rounded-xl bg-red-600 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                    >
                      {deleteGardenMutation.isPending ? 'กำลังลบ...' : 'ยืนยันลบ'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ส่วนบันทึกกิจกรรม */}
          {!showLogForm ? (
            <button
              type="button"
              onClick={() => setShowLogForm(true)}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-4 py-3 text-base font-semibold text-white hover:bg-emerald-800"
            >
              <Plus className="h-5 w-5" />
              บันทึกกิจกรรม
            </button>
          ) : (
            <ActivityLogForm gardenId={garden.id} onDone={() => setShowLogForm(false)} />
          )}

          {/* ประวัติกิจกรรม */}
          <div className="space-y-2.5">
            <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
              ประวัติกิจกรรม ({garden.garden_logs.length})
            </h3>

            {garden.garden_logs.length === 0 ? (
              <div className="rounded-3xl border border-stone-200 bg-white p-5 text-center text-sm text-stone-500 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-400">
                ยังไม่มีประวัติกิจกรรม กดปุ่ม "บันทึกกิจกรรม" ด้านบนเพื่อเริ่มต้น
              </div>
            ) : (
              <div className="space-y-2">
                {garden.garden_logs.map((log) => {
                  const label =
                    ACTIVITY_LABELS[log.log_type as GardenActivityType] ?? 'อื่น ๆ'
                  return (
                    <div
                      key={log.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-stone-900"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                            {label}
                          </span>
                          <span className="text-xs text-stone-500 dark:text-stone-400">
                            {formatThaiDate(log.logged_at)}
                          </span>
                        </div>
                        {log.note && (
                          <p className="mt-1 text-sm text-stone-700 dark:text-stone-300">
                            {log.note}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={deleteLogMutation.isPending}
                        onClick={() =>
                          void deleteLogMutation.mutateAsync({
                            logId: log.id,
                            gardenId: garden.id,
                          })
                        }
                        aria-label="ลบกิจกรรม"
                        className="touch-target flex shrink-0 items-center justify-center rounded-xl text-stone-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  )
}
