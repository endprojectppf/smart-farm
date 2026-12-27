import { Camera, Loader2, Save } from 'lucide-react'
import { lazy, Suspense, useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { BackButton } from '../../../components/ui/BackButton'
import {
  buildGeoJsonPolygon,
  calculatePolygonAreaSqm,
  computeLatLonCentroid,
  extractLatLonPoints,
  sqmToRai,
} from '../../../lib/geo'
import { trackEvent } from '../../../lib/telemetry'
import type { AreaSource, FarmCropType, RubberPhase } from '../../../types/db'
import { useAuth } from '../../auth/hooks/useAuth'
import { mapGardenError } from '../api'
import {
  useCreateGardenMutation,
  useGardenDetailQuery,
  usePlantOptionsQuery,
  useUpdateGardenMutation,
} from '../hooks/useGardens'
import {
  FARM_CROP_LABELS,
  RUBBER_PHASE_LABELS,
  type GardenDetail,
  type GardenPlantRef,
} from '../types'

const PlotBoundaryEditor = lazy(() =>
  import('./PlotBoundaryEditor').then((m) => ({ default: m.PlotBoundaryEditor })),
)

function getTodayDateString() {
  return new Date().toISOString().slice(0, 10)
}

function inferCropTypeFromPlantName(name: string | undefined): FarmCropType {
  if (!name) return 'rubber'
  if (name.includes('ยาง')) return 'rubber'
  if (name.includes('ปาล์ม')) return 'oil_palm'
  if (name.includes('ทุเรียน')) return 'durian'
  return 'other'
}

interface GardenFormInnerProps {
  isEdit: boolean
  gardenId?: string
  preselectedPlantId: string
  plantOptions: GardenPlantRef[]
  loadingPlants: boolean
  existing: GardenDetail | null
}

function GardenFormInner({
  isEdit,
  gardenId,
  preselectedPlantId,
  plantOptions,
  loadingPlants,
  existing,
}: GardenFormInnerProps) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const createMutation = useCreateGardenMutation()
  const updateMutation = useUpdateGardenMutation(gardenId ?? '')

  const existingPlot = existing?.farm_plots?.[0] ?? null
  const initialPoints = extractLatLonPoints(existingPlot?.boundary_geojson)
  const initialPin: [number, number] | null =
    existingPlot?.centroid_lat != null && existingPlot?.centroid_lon != null
      ? [Number(existingPlot.centroid_lat), Number(existingPlot.centroid_lon)]
      : existing?.lat != null && existing?.lon != null
        ? [Number(existing.lat), Number(existing.lon)]
        : null

  const [plantId, setPlantId] = useState(existing?.plant_id ?? preselectedPlantId)
  const [varietyId, setVarietyId] = useState(existing?.variety_id ?? '')
  const [cropType, setCropType] = useState<FarmCropType>(
    existingPlot?.crop_type ?? 'rubber',
  )
  const [rubberPhase, setRubberPhase] = useState<RubberPhase>(
    existingPlot?.rubber_phase ?? 'tapping',
  )
  const [plantingYear, setPlantingYear] = useState(
    existingPlot?.planting_year != null ? String(existingPlot.planting_year) : '',
  )
  const [nickname, setNickname] = useState(existing?.name ?? '')
  const [plantedOn, setPlantedOn] = useState(existing?.planted_on ?? getTodayDateString)
  const [treeCount, setTreeCount] = useState(
    existing?.tree_count != null ? String(existing.tree_count) : '1',
  )
  const [manualAreaRai, setManualAreaRai] = useState(
    existingPlot?.calculated_area_rai != null
      ? String(existingPlot.calculated_area_rai)
      : existing?.area_rai != null
        ? String(existing.area_rai)
        : '',
  )

  const [points, setPoints] = useState<Array<[number, number]>>(initialPoints)
  const [pinPoint, setPinPoint] = useState<[number, number] | null>(initialPin)
  const [areaSource, setAreaSource] = useState<AreaSource>(
    existingPlot?.area_source ?? (initialPoints.length >= 3 ? 'polygon' : 'manual'),
  )
  const [province, setProvince] = useState(existingPlot?.province ?? '')
  const [district, setDistrict] = useState(existingPlot?.district ?? '')
  const [subdistrict, setSubdistrict] = useState(existingPlot?.subdistrict ?? '')
  const [locationNote, setLocationNote] = useState(existing?.location_note ?? '')
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(existing?.photo_url ?? null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const selectedPlant = useMemo(
    () => plantOptions.find((p) => p.id === plantId),
    [plantOptions, plantId],
  )
  const varieties = selectedPlant?.varieties ?? []
  const selectedVariety = varieties.find((v) => v.id === varietyId) ?? null

  const polygonAreaRai = useMemo(() => {
    if (points.length < 3) return null
    return sqmToRai(calculatePolygonAreaSqm(points))
  }, [points])

  const effectiveAreaRai = polygonAreaRai ?? (manualAreaRai ? Number(manualAreaRai) : null)

  const handlePlantChange = (nextPlantId: string) => {
    setPlantId(nextPlantId)
    setVarietyId('')
    const found = plantOptions.find((p) => p.id === nextPlantId)
    if (found) {
      setCropType(inferCropTypeFromPlantName(found.name))
    }
  }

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

    const parsedYear = plantingYear.trim() ? Number.parseInt(plantingYear.trim(), 10) : null
    if (parsedYear != null && (Number.isNaN(parsedYear) || parsedYear < 1970 || parsedYear > 2100)) {
      setErrorMsg('กรุณากรอกปีที่ปลูกเป็นปี ค.ศ. ระหว่าง 1970–2100')
      return
    }

    const boundaryGeoJson = buildGeoJsonPolygon(points)
    const activeCentroid = points.length > 0 ? computeLatLonCentroid(points) : pinPoint
    const parsedArea =
      polygonAreaRai ??
      (manualAreaRai.trim() && Number.isFinite(Number(manualAreaRai))
        ? Math.round(Number(manualAreaRai) * 100) / 100
        : null)

    const plantName = selectedPlant?.name ?? 'พืชในสวน'

    const payload = {
      userId: user.id,
      plantId,
      varietyId: varietyId || null,
      varietyName: selectedVariety?.name ?? null,
      nickname,
      plantedOn,
      treeCount: parsedCount,
      areaRai: parsedArea,
      locationNote,
      photoFile,
      existingPhotoUrl: existing?.photo_url ?? null,
      cropType,
      plantingYear: parsedYear,
      rubberPhase,
      province: province.trim() || null,
      district: district.trim() || null,
      subdistrict: subdistrict.trim() || null,
      boundaryGeoJson,
      centroidLat: activeCentroid?.[0] ?? null,
      centroidLon: activeCentroid?.[1] ?? null,
      areaSource: boundaryGeoJson ? areaSource : 'manual',
    }

    try {
      if (isEdit && gardenId) {
        const res = await updateMutation.mutateAsync({ input: payload, plantName })
        void trackEvent('update_record', 'garden', { has_polygon: Boolean(boundaryGeoJson) })
        navigate(`/garden/${gardenId}`, {
          replace: true,
          state: { gisWarning: res.gisWarning ?? null },
        })
      } else {
        const res = await createMutation.mutateAsync({ input: payload, plantName })
        void trackEvent('create_record', 'garden', { has_polygon: Boolean(boundaryGeoJson) })
        navigate(`/garden/${res.id}`, {
          replace: true,
          state: { gisWarning: res.gisWarning ?? null },
        })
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
            points.length !== initialPoints.length ||
            photoFile !== null),
      )
    : Boolean(
        nickname.trim() ||
          locationNote.trim() ||
          photoFile !== null ||
          points.length > 0 ||
          pinPoint !== null ||
          plantId !== preselectedPlantId,
      )

  return (
    <section className="space-y-4">
      <BackButton fallbackTo="/garden" hasUnsavedChanges={hasUnsavedChanges} />

      <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <h2 className="mb-1 text-lg font-bold text-stone-900 dark:text-stone-100">
          {isEdit ? 'แก้ไขข้อมูลแปลงเกษตร / GIS' : 'เพิ่มแปลงเกษตร / GIS'}
        </h2>
        <p className="mb-4 text-xs text-stone-500 dark:text-stone-400">
          ระบุชนิดพืช (พืชนำร่อง: ยางพารา) และปักหมุดหรือวาดขอบเขตแปลงบนแผนที่ดาวเทียม
        </p>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="garden-plant" className="mb-1.5 block text-sm font-medium">
                ชนิดพืช (จากคลังความรู้) *
              </label>
              <select
                id="garden-plant"
                value={plantId}
                disabled={loadingPlants}
                onChange={(e) => handlePlantChange(e.target.value)}
                className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3.5 text-base text-stone-900 outline-none focus:border-emerald-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
              >
                <option value="">{loadingPlants ? 'กำลังโหลดรายการพืช...' : '-- เลือกพืช --'}</option>
                {plantOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.category})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="garden-variety" className="mb-1.5 block text-sm font-medium">
                สายพันธุ์ (ถ้ามี)
              </label>
              <select
                id="garden-variety"
                value={varietyId}
                disabled={varieties.length === 0}
                onChange={(e) => setVarietyId(e.target.value)}
                className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3.5 text-base text-stone-900 outline-none focus:border-emerald-600 disabled:opacity-60 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
              >
                <option value="">
                  {varieties.length === 0 ? '-- ยังไม่มีรายการสายพันธุ์ --' : '-- ไม่ระบุสายพันธุ์ --'}
                </option>
                {varieties.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                    {v.trees_per_rai ? ` (~${v.trees_per_rai} ต้น/ไร่)` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="garden-nickname" className="mb-1.5 block text-sm font-medium">
                ชื่อแปลง / ชื่อเรียก (ไม่บังคับ)
              </label>
              <input
                id="garden-nickname"
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="เช่น สวนยางแปลงบน ทุ่งสง"
                className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-4 text-base text-stone-900 outline-none focus:border-emerald-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
              />
            </div>

            <div>
              <label htmlFor="garden-crop-type" className="mb-1.5 block text-sm font-medium">
                กลุ่มพืชสำหรับวิเคราะห์ GIS
              </label>
              <select
                id="garden-crop-type"
                value={cropType}
                onChange={(e) => setCropType(e.target.value as FarmCropType)}
                className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3.5 text-base text-stone-900 outline-none focus:border-emerald-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
              >
                {(Object.entries(FARM_CROP_LABELS) as Array<[FarmCropType, string]>).map(
                  ([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ),
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="garden-rubber-phase" className="mb-1.5 block text-sm font-medium">
                ช่วงอายุ / ระยะการเติบโต
              </label>
              <select
                id="garden-rubber-phase"
                value={rubberPhase}
                onChange={(e) => setRubberPhase(e.target.value as RubberPhase)}
                className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3.5 text-base text-stone-900 outline-none focus:border-emerald-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
              >
                {(Object.entries(RUBBER_PHASE_LABELS) as Array<[RubberPhase, string]>).map(
                  ([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ),
                )}
              </select>
            </div>

            <div>
              <label htmlFor="garden-planting-year" className="mb-1.5 block text-sm font-medium">
                ปีที่ปลูก (ค.ศ. เช่น 2018)
              </label>
              <input
                id="garden-planting-year"
                type="number"
                min={1970}
                max={2100}
                value={plantingYear}
                onChange={(e) => setPlantingYear(e.target.value)}
                placeholder="เช่น 2018"
                className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-4 text-base text-stone-900 outline-none focus:border-emerald-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="garden-date" className="mb-1.5 block text-sm font-medium">
                วันที่เริ่มบันทึก/ปลูก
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
            <div>
              <label htmlFor="garden-area-rai" className="mb-1.5 block text-sm font-medium">
                ขนาดพื้นที่ (ไร่) {polygonAreaRai != null && '• จากขอบเขต'}
              </label>
              <input
                id="garden-area-rai"
                type="number"
                step="0.01"
                min="0"
                value={polygonAreaRai != null ? String(polygonAreaRai) : manualAreaRai}
                readOnly={polygonAreaRai != null}
                onChange={(e) => {
                  setManualAreaRai(e.target.value)
                  setAreaSource('manual')
                }}
                placeholder="เช่น 10.5"
                className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-4 text-base text-stone-900 outline-none focus:border-emerald-600 read-only:bg-emerald-50/70 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:read-only:bg-emerald-950/30"
              />
            </div>
          </div>

          {/* แผนที่วาดขอบเขตแปลง (GIS Polygon Editor) */}
          <Suspense
            fallback={
              <div className="h-[340px] animate-pulse rounded-3xl bg-stone-200 dark:bg-stone-800" />
            }
          >
            <PlotBoundaryEditor
              points={points}
              onChangePoints={(nextPts) => {
                setPoints(nextPts)
                if (nextPts.length >= 3) {
                  setManualAreaRai(String(sqmToRai(calculatePolygonAreaSqm(nextPts))))
                }
              }}
              pinPoint={pinPoint}
              onChangePinPoint={setPinPoint}
              areaSource={areaSource}
              onChangeAreaSource={setAreaSource}
              manualAreaRai={effectiveAreaRai != null ? String(effectiveAreaRai) : ''}
              onAdminAreaDetected={(meta) => {
                if (meta.province) setProvince(meta.province)
                if (meta.district) setDistrict(meta.district)
                if (meta.subdistrict) setSubdistrict(meta.subdistrict)
              }}
              onSamplePresetApplied={(preset) => {
                if (!nickname.trim()) setNickname(preset.name)
                if (!locationNote.trim()) setLocationNote(preset.note)
                if (!manualAreaRai.trim()) setManualAreaRai(String(preset.sampleAreaRai))
              }}
            />
          </Suspense>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="garden-province" className="mb-1.5 block text-sm font-medium">
                จังหวัด
              </label>
              <input
                id="garden-province"
                type="text"
                value={province}
                onChange={(e) => setProvince(e.target.value)}
                placeholder="เช่น นครศรีธรรมราช"
                className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3.5 text-sm text-stone-900 outline-none focus:border-emerald-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
              />
            </div>
            <div>
              <label htmlFor="garden-district" className="mb-1.5 block text-sm font-medium">
                อำเภอ
              </label>
              <input
                id="garden-district"
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="เช่น ทุ่งสง"
                className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3.5 text-sm text-stone-900 outline-none focus:border-emerald-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
              />
            </div>
            <div>
              <label htmlFor="garden-subdistrict" className="mb-1.5 block text-sm font-medium">
                ตำบล
              </label>
              <input
                id="garden-subdistrict"
                type="text"
                value={subdistrict}
                onChange={(e) => setSubdistrict(e.target.value)}
                placeholder="เช่น ถ้ำใหญ่"
                className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3.5 text-sm text-stone-900 outline-none focus:border-emerald-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
              />
            </div>
          </div>

          <div>
            <label htmlFor="garden-location" className="mb-1.5 block text-sm font-medium">
              หมายเหตุตำแหน่งแปลง (ไม่บังคับ)
            </label>
            <input
              id="garden-location"
              type="text"
              value={locationNote}
              onChange={(e) => setLocationNote(e.target.value)}
              placeholder="เช่น แปลง A เชิงเขา, ติดคลอง"
              className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-4 text-base text-stone-900 outline-none focus:border-emerald-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium">รูปถ่ายแปลง (ไม่บังคับ)</label>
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
            <span>{busy ? 'กำลังบันทึก...' : 'บันทึกข้อมูลแปลงเกษตร'}</span>
          </button>
        </form>
      </div>
    </section>
  )
}

// ฟอร์มเพิ่มและแก้ไขแปลงเกษตร + ขอบเขต GIS (/garden/new และ /garden/:id/edit)
export function GardenFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  const [searchParams] = useSearchParams()
  const preselectedPlantId = searchParams.get('plantId') ?? ''

  const { data: plantOptions, isLoading: loadingPlants } = usePlantOptionsQuery()
  const { data: existing, isLoading: loadingDetail } = useGardenDetailQuery(id)

  if (isEdit && loadingDetail) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-2 text-stone-600 dark:text-stone-300">
        <Loader2 className="h-6 w-6 animate-spin text-emerald-700" />
        <span className="text-sm">กำลังโหลดข้อมูลแปลง...</span>
      </div>
    )
  }

  return (
    <GardenFormInner
      key={isEdit ? `edit-${existing?.id ?? 'none'}` : `new-${preselectedPlantId}`}
      isEdit={isEdit}
      gardenId={id}
      preselectedPlantId={preselectedPlantId}
      plantOptions={plantOptions ?? []}
      loadingPlants={loadingPlants}
      existing={existing ?? null}
    />
  )
}
