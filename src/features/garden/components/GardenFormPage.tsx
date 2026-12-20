import { Camera, Loader2, Save } from 'lucide-react'
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { BackButton } from '../../../components/ui/BackButton'
import { useAuth } from '../../auth/hooks/useAuth'
import { mapGardenError } from '../api'
import {
  useCreateGardenMutation,
  useGardenDetailQuery,
  usePlantOptionsQuery,
  useUpdateGardenMutation,
} from '../hooks/useGardens'

function getTodayDateString() {
  return new Date().toISOString().slice(0, 10)
}

// ฟอร์มเพิ่มและแก้ไขพืชในสวน (/garden/new และ /garden/:id/edit)
export function GardenFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  const [searchParams] = useSearchParams()
  const preselectedPlantId = searchParams.get('plantId') ?? ''

  const navigate = useNavigate()
  const { user } = useAuth()
  const { data: plantOptions, isLoading: loadingPlants } = usePlantOptionsQuery()
  const { data: existing, isLoading: loadingDetail } = useGardenDetailQuery(id)

  const createMutation = useCreateGardenMutation()
  const updateMutation = useUpdateGardenMutation(id ?? '')

  const [plantId, setPlantId] = useState(preselectedPlantId)
  const [nickname, setNickname] = useState('')
  const [plantedOn, setPlantedOn] = useState(getTodayDateString)
  const [treeCount, setTreeCount] = useState('1')
  const [locationNote, setLocationNote] = useState('')
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!isEdit && preselectedPlantId) {
      setPlantId(preselectedPlantId)
    }
  }, [isEdit, preselectedPlantId])

  useEffect(() => {
    if (isEdit && existing) {
      setPlantId(existing.plant_id ?? '')
      setNickname(existing.name)
      setPlantedOn(existing.planted_on ?? getTodayDateString())
      setTreeCount(existing.tree_count != null ? String(existing.tree_count) : '1')
      setLocationNote(existing.location_note ?? '')
      setPreviewUrl(existing.photo_url)
    }
  }, [isEdit, existing])

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null
    setPhotoFile(file)
    if (file) {
      setPreviewUrl(URL.createObjectURL(file))
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)

    if (!user) return
    if (!plantId) {
      setErrorMsg('กรุณาเลือกชนิดพืชก่อนบันทึกนะ')
      return
    }

    const parsedCount = Number.parseInt(treeCount, 10)
    if (Number.isNaN(parsedCount) || parsedCount < 1) {
      setErrorMsg('กรุณากรอกจำนวนต้นอย่างน้อย 1 ต้น')
      return
    }

    const selectedPlant = (plantOptions ?? []).find((p) => p.id === plantId)
    const plantName = selectedPlant?.name ?? 'พืชในสวน'

    const payload = {
      userId: user.id,
      plantId,
      nickname,
      plantedOn,
      treeCount: parsedCount,
      locationNote,
      photoFile,
      existingPhotoUrl: existing?.photo_url ?? null,
    }

    try {
      if (isEdit && id) {
        await updateMutation.mutateAsync({ input: payload, plantName })
        navigate(`/garden/${id}`, { replace: true })
      } else {
        const createdId = await createMutation.mutateAsync({ input: payload, plantName })
        navigate(`/garden/${createdId}`, { replace: true })
      }
    } catch (err) {
      setErrorMsg(mapGardenError(err))
    }
  }

  const busy = createMutation.isPending || updateMutation.isPending
  const hasUnsavedChanges = isEdit
    ? Boolean(
        existing &&
          (plantId !== (existing.plant_id ?? '') ||
            nickname !== existing.name ||
            locationNote !== (existing.location_note ?? '') ||
            photoFile !== null),
      )
    : Boolean(nickname.trim() || locationNote.trim() || photoFile !== null || plantId !== preselectedPlantId)

  if (isEdit && loadingDetail) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-2 text-stone-600 dark:text-stone-300">
        <Loader2 className="h-6 w-6 animate-spin text-emerald-700" />
        <span className="text-sm">กำลังโหลดข้อมูล...</span>
      </div>
    )
  }

  return (
    <section className="space-y-4">
      <BackButton fallbackTo="/garden" hasUnsavedChanges={hasUnsavedChanges} />

      <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <h2 className="mb-4 text-lg font-bold text-stone-900 dark:text-stone-100">
          {isEdit ? 'แก้ไขข้อมูลพืชในสวน' : 'เพิ่มพืชลงสวน'}
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="garden-plant" className="mb-1.5 block text-sm font-medium">
              ชนิดพืช (จากคลังความรู้) *
            </label>
            <select
              id="garden-plant"
              value={plantId}
              disabled={loadingPlants}
              onChange={(e) => setPlantId(e.target.value)}
              className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3.5 text-base text-stone-900 outline-none focus:border-emerald-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
            >
              <option value="">{loadingPlants ? 'กำลังโหลดรายการพืช...' : '-- เลือกพืช --'}</option>
              {(plantOptions ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.category})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="garden-nickname" className="mb-1.5 block text-sm font-medium">
              ชื่อเล่น (ไม่บังคับ)
            </label>
            <input
              id="garden-nickname"
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="เช่น พริกหลังบ้าน, ต้นที่ 1"
              className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-4 text-base text-stone-900 outline-none focus:border-emerald-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="garden-date" className="mb-1.5 block text-sm font-medium">
                วันที่ปลูก
              </label>
              <input
                id="garden-date"
                type="date"
                value={plantedOn}
                onChange={(e) => setPlantedOn(e.target.value)}
                className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3 text-base text-stone-900 outline-none focus:border-emerald-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
              />
            </div>
            <div>
              <label htmlFor="garden-count" className="mb-1.5 block text-sm font-medium">
                จำนวน (ต้น)
              </label>
              <input
                id="garden-count"
                type="number"
                min={1}
                value={treeCount}
                onChange={(e) => setTreeCount(e.target.value)}
                className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-4 text-base text-stone-900 outline-none focus:border-emerald-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
              />
            </div>
          </div>

          <div>
            <label htmlFor="garden-location" className="mb-1.5 block text-sm font-medium">
              ตำแหน่งแปลง (ไม่บังคับ)
            </label>
            <input
              id="garden-location"
              type="text"
              value={locationNote}
              onChange={(e) => setLocationNote(e.target.value)}
              placeholder="เช่น แปลง A, หลังบ้าน, ริมรั้ว"
              className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-4 text-base text-stone-900 outline-none focus:border-emerald-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium">รูปถ่าย (ไม่บังคับ)</label>
            <label className="touch-target flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-stone-300 bg-stone-50 px-4 py-3 text-sm font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-300">
              <Camera className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
              <span>{photoFile ? photoFile.name : 'เลือกรูปถ่ายจากเครื่อง'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
            {previewUrl && (
              <img
                src={previewUrl}
                alt="ตัวอย่างรูปพืช"
                className="mt-2 h-40 w-full rounded-2xl object-cover"
              />
            )}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
            >
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-4 py-3 text-base font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />}
            <span>{busy ? 'กำลังบันทึก...' : 'บันทึกข้อมูล'}</span>
          </button>
        </form>
      </div>
    </section>
  )
}
