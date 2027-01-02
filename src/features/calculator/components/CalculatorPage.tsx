import { Calculator, Droplets, MapPin, RotateCcw, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BackButton } from '../../../components/ui/BackButton'
import { calculateFertilizer, calculateTreeCount, calculateWaterUsage } from '../../../lib/calc'
import type { Crop } from '../../../types/db'
import { useAuth } from '../../auth/hooks/useAuth'
import { useMyGardensQuery } from '../../garden/hooks/useGardens'
import { mapCalculatorError } from '../api'
import { useCropsQuery } from '../hooks/useCrops'
import { findMatchingCrop, type CalculatorTab } from '../types'
import { CropPicker } from './CropPicker'

const TABS: { id: CalculatorTab; label: string }[] = [
  { id: 'trees', label: 'จำนวนต้น' },
  { id: 'fertilizer', label: 'ปริมาณปุ๋ย' },
  { id: 'water', label: 'คำนวณน้ำ' },
]

type FieldKey =
  | 'rowSpacing'
  | 'colSpacing'
  | 'pricePerTree'
  | 'fertTrees'
  | 'gramsPerTree'
  | 'waterTrees'
  | 'litersPerTreeDay'

type AllFieldKey = FieldKey | 'pricePerBag' | 'waterDays'

const DEFAULT_VALUES: Record<AllFieldKey, string> = {
  rowSpacing: '4',
  colSpacing: '4',
  pricePerTree: '50',
  fertTrees: '100',
  gramsPerTree: '250',
  pricePerBag: '850',
  waterTrees: '100',
  litersPerTreeDay: '10',
  waterDays: '7',
}

function deriveCropRecommendation(crop: Crop | null, areaRaiStr: string) {
  const recommended = new Set<FieldKey>()
  const missing: string[] = []
  const values: Partial<Record<AllFieldKey, string>> = {}
  if (!crop) return { recommended, missing, values }

  const rai = Number(areaRaiStr) > 0 ? Number(areaRaiStr) : 1

  if (crop.row_spacing_m != null) {
    values.rowSpacing = String(crop.row_spacing_m)
    recommended.add('rowSpacing')
  } else {
    values.rowSpacing = ''
    missing.push('ระยะระหว่างแถว')
  }

  if (crop.col_spacing_m != null) {
    values.colSpacing = String(crop.col_spacing_m)
    recommended.add('colSpacing')
  } else {
    values.colSpacing = ''
    missing.push('ระยะระหว่างต้น')
  }

  if (crop.price_per_tree != null) {
    values.pricePerTree = String(crop.price_per_tree)
    recommended.add('pricePerTree')
  } else {
    values.pricePerTree = ''
    missing.push('ราคากล้าพันธุ์')
  }

  if (crop.trees_per_rai != null) {
    const estTrees = String(Math.round(crop.trees_per_rai * rai))
    values.fertTrees = estTrees
    values.waterTrees = estTrees
    recommended.add('fertTrees')
    recommended.add('waterTrees')
  } else {
    values.fertTrees = ''
    values.waterTrees = ''
    missing.push('จำนวนต้นต่อไร่')
  }

  if (crop.fertilizer_g_per_tree != null) {
    values.gramsPerTree = String(crop.fertilizer_g_per_tree)
    recommended.add('gramsPerTree')
  } else {
    values.gramsPerTree = ''
    missing.push('อัตราใส่ปุ๋ย')
  }

  if (crop.water_l_per_tree_day != null) {
    values.litersPerTreeDay = String(crop.water_l_per_tree_day)
    recommended.add('litersPerTreeDay')
  } else {
    values.litersPerTreeDay = ''
    missing.push('ปริมาณน้ำ/ต้น/วัน')
  }

  return { recommended, missing, values }
}

// หน้าเครื่องคำนวณทางการเกษตร (/calculator)
export function CalculatorPage() {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  const { data: crops = [], isLoading: loadingCrops, isError: cropsError, error } = useCropsQuery()
  const { data: gardens = [] } = useMyGardensQuery()
  const [tab, setTab] = useState<CalculatorTab>('trees')

  const [selectedGardenId, setSelectedGardenId] = useState('')
  const [cropOverride, setCropOverride] = useState<'url' | Crop | null>('url')
  const [pendingCrop, setPendingCrop] = useState<Crop | null>(null)
  const [userEdited, setUserEdited] = useState(false)
  const [fieldDrafts, setFieldDrafts] = useState<Partial<Record<AllFieldKey, string>>>({})

  const [areaRai, setAreaRai] = useState(() => {
    const qArea = searchParams.get('areaRai')
    return qArea && Number(qArea) > 0 ? qArea : '1'
  })

  const urlCropQuery = searchParams.get('crop') ?? ''
  const matchedUrlCrop = useMemo(
    () => findMatchingCrop(crops, urlCropQuery),
    [crops, urlCropQuery],
  )
  const selectedCrop = cropOverride === 'url' ? matchedUrlCrop : cropOverride

  const cropDefaults = useMemo(
    () => deriveCropRecommendation(selectedCrop, areaRai),
    [selectedCrop, areaRai],
  )

  const getFieldValue = (key: AllFieldKey): string => {
    if (fieldDrafts[key] !== undefined) return fieldDrafts[key]!
    if (cropDefaults.values[key] !== undefined) return cropDefaults.values[key]!
    return DEFAULT_VALUES[key]
  }

  const isFieldRecommended = (key: FieldKey): boolean =>
    fieldDrafts[key] === undefined && cropDefaults.recommended.has(key)

  const applyCropSelection = (crop: Crop | null) => {
    setCropOverride(crop)
    setPendingCrop(null)
    setFieldDrafts({})
    setUserEdited(false)
  }

  const handleSelectCrop = (crop: Crop) => {
    if (userEdited && selectedCrop?.id !== crop.id) {
      setPendingCrop(crop)
      return
    }
    applyCropSelection(crop)
  }

  const handleClearCrop = () => {
    applyCropSelection(null)
  }

  const handleSelectGarden = (gardenId: string) => {
    setSelectedGardenId(gardenId)
    const found = gardens.find((g) => g.id === gardenId)
    if (!found) return
    const pRai = found.farm_plots?.[0]?.calculated_area_rai ?? found.area_rai
    const nextDrafts: Partial<Record<AllFieldKey, string>> = {}
    const plantName = found.plants?.name
    const autoCrop = !selectedCrop ? findMatchingCrop(crops, plantName) : null
    const targetCrop = selectedCrop ?? autoCrop

    if (pRai != null && Number(pRai) > 0) {
      const raiNum = Number(pRai)
      setAreaRai(String(Number(raiNum.toFixed(2))))
      if (targetCrop?.trees_per_rai == null && found.tree_count && found.tree_count > 0) {
        nextDrafts.fertTrees = String(found.tree_count)
        nextDrafts.waterTrees = String(found.tree_count)
      }
    } else if (found.tree_count && found.tree_count > 0) {
      nextDrafts.fertTrees = String(found.tree_count)
      nextDrafts.waterTrees = String(found.tree_count)
    }

    if (autoCrop) {
      setCropOverride(autoCrop)
      setUserEdited(false)
    }
    setFieldDrafts(nextDrafts)
  }

  const updateDraftField = (key: AllFieldKey, val: string) => {
    setUserEdited(true)
    setFieldDrafts((prev) => ({ ...prev, [key]: val }))
  }

  const handleReset = () => {
    setUserEdited(false)
    if (tab === 'trees') {
      setAreaRai('')
      setFieldDrafts((prev) => ({
        ...prev,
        rowSpacing: '',
        colSpacing: '',
        pricePerTree: '',
      }))
    } else if (tab === 'fertilizer') {
      setFieldDrafts((prev) => ({
        ...prev,
        fertTrees: '',
        gramsPerTree: '',
        pricePerBag: '',
      }))
    } else {
      setFieldDrafts((prev) => ({
        ...prev,
        waterTrees: '',
        litersPerTreeDay: '',
        waterDays: '',
      }))
    }
  }

  const rowSpacing = getFieldValue('rowSpacing')
  const colSpacing = getFieldValue('colSpacing')
  const pricePerTree = getFieldValue('pricePerTree')
  const fertTrees = getFieldValue('fertTrees')
  const gramsPerTree = getFieldValue('gramsPerTree')
  const pricePerBag = getFieldValue('pricePerBag')
  const waterTrees = getFieldValue('waterTrees')
  const litersPerTreeDay = getFieldValue('litersPerTreeDay')
  const waterDays = getFieldValue('waterDays')

  const treeResult = calculateTreeCount(
    Number(areaRai),
    Number(rowSpacing),
    Number(colSpacing),
    Number(pricePerTree),
  )
  const fertResult = calculateFertilizer(
    Number(fertTrees),
    Number(gramsPerTree),
    Number(pricePerBag),
  )
  const waterResult = calculateWaterUsage(
    Number(waterTrees),
    Number(litersPerTreeDay),
    Number(waterDays),
  )

  return (
    <section className="space-y-4">
      <BackButton fallbackTo="/" />

      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">เครื่องคำนวณ</h2>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            คำนวณต้นพันธุ์ ปุ๋ย และคำนวณน้ำในเบราว์เซอร์
          </p>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="touch-target inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-2xl border border-stone-200 bg-white px-3.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200"
        >
          <RotateCcw className="h-4 w-4 shrink-0" />
          ล้างค่า
        </button>
      </div>

      {/* ดึงขนาดพื้นที่จากแปลง GIS ของฉัน */}
      {user && gardens.length > 0 && (
        <div className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <label
            htmlFor="calc-garden-source"
            className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-stone-800 dark:text-stone-200"
          >
            <MapPin className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
            ดึงขนาดพื้นที่จากแปลง GIS ของฉัน (ไม่บังคับ)
          </label>
          <select
            id="calc-garden-source"
            value={selectedGardenId}
            onChange={(e) => handleSelectGarden(e.target.value)}
            className="min-h-[42px] w-full rounded-xl border border-stone-300 bg-stone-50 px-3 text-xs font-medium text-stone-900 outline-none focus:border-emerald-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
          >
            <option value="">-- กำหนดพื้นที่เอง --</option>
            {gardens.map((g) => {
              const pRai = g.farm_plots?.[0]?.calculated_area_rai ?? g.area_rai
              return (
                <option key={g.id} value={g.id}>
                  {g.name}
                  {pRai != null && Number(pRai) > 0 ? ` (${Number(pRai).toFixed(2)} ไร่)` : ''}
                </option>
              )
            })}
          </select>
        </div>
      )}

      {/* เลือกพืชจากฐานข้อมูล */}
      <CropPicker
        crops={crops}
        selectedCrop={selectedCrop}
        isLoading={loadingCrops}
        errorMessage={cropsError ? mapCalculatorError(error) : null}
        onSelect={handleSelectCrop}
        onClear={handleClearCrop}
      />

      {/* ถามยืนยันก่อนเขียนทับค่าที่ผู้ใช้แก้เอง */}
      {pendingCrop && (
        <div
          role="alertdialog"
          className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 dark:border-amber-900/60 dark:bg-amber-950/40"
        >
          <p className="text-xs font-medium text-amber-900 dark:text-amber-200">
            คุณได้แก้ไขตัวเลขเองแล้ว ต้องการเขียนทับด้วยค่าแนะนำของ "{pendingCrop.name_th}" ไหม?
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPendingCrop(null)}
              className="min-h-[44px] flex-1 rounded-xl border border-stone-300 bg-white text-xs font-semibold text-stone-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
            >
              คงค่าเดิมไว้
            </button>
            <button
              type="button"
              onClick={() => applyCropSelection(pendingCrop)}
              className="min-h-[44px] flex-1 rounded-xl bg-emerald-700 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              ใช้ค่าแนะนำใหม่
            </button>
          </div>
        </div>
      )}

      {/* แบนเนอร์แจ้งค่าแนะนำ */}
      {selectedCrop && (
        <div className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-xs dark:border-emerald-900/60 dark:bg-emerald-950/40">
          <div className="flex items-start justify-between gap-2">
            <p className="flex items-start gap-1.5 font-medium text-emerald-900 dark:text-emerald-200">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <span>
                ระบบใส่ค่าแนะนำสำหรับ <strong>{selectedCrop.name_th}</strong> ให้แล้ว คุณสามารถแก้ไขได้
              </span>
            </p>
            <button
              type="button"
              onClick={() => applyCropSelection(selectedCrop)}
              className="touch-target inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-emerald-300 bg-white px-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-stone-900 dark:text-emerald-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              คืนค่าแนะนำ
            </button>
          </div>
          {cropDefaults.missing.length > 0 && (
            <p className="text-amber-800 dark:text-amber-300">
              * พืชนี้ยังไม่มีข้อมูลแนะนำสำหรับ: {cropDefaults.missing.join(', ')} (เว้นว่างไว้ให้กรอกเอง)
            </p>
          )}
        </div>
      )}

      {/* แท็บเลือกสูตร */}
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-stone-100 p-1 dark:bg-stone-800">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={[
              'min-h-[44px] rounded-xl text-xs font-semibold transition-colors sm:text-sm',
              tab === t.id
                ? 'bg-white text-emerald-800 shadow-sm dark:bg-stone-950 dark:text-emerald-300'
                : 'text-stone-600 dark:text-stone-400',
            ].join(' ')}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ฟอร์มรับค่า */}
      <div className="space-y-3 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        {tab === 'trees' && (
          <>
            <NumberField
              label="พื้นที่ปลูก (ไร่)"
              value={areaRai}
              onChange={(v) => {
                setAreaRai(v)
                setUserEdited(true)
              }}
            />
            <div className="grid grid-cols-2 gap-3">
              <NumberField
                label="ระยะระหว่างแถว (ม.)"
                value={rowSpacing}
                recommended={isFieldRecommended('rowSpacing')}
                onChange={(v) => updateDraftField('rowSpacing', v)}
              />
              <NumberField
                label="ระยะระหว่างต้น (ม.)"
                value={colSpacing}
                recommended={isFieldRecommended('colSpacing')}
                onChange={(v) => updateDraftField('colSpacing', v)}
              />
            </div>
            <NumberField
              label="ราคากล้าพันธุ์ (บาท/ต้น)"
              value={pricePerTree}
              recommended={isFieldRecommended('pricePerTree')}
              onChange={(v) => updateDraftField('pricePerTree', v)}
            />
          </>
        )}

        {tab === 'fertilizer' && (
          <>
            <NumberField
              label="จำนวนต้นทั้งหมด (ต้น)"
              value={fertTrees}
              recommended={isFieldRecommended('fertTrees')}
              onChange={(v) => updateDraftField('fertTrees', v)}
            />
            <NumberField
              label="อัตราใส่ (กรัม/ต้น)"
              value={gramsPerTree}
              recommended={isFieldRecommended('gramsPerTree')}
              onChange={(v) => updateDraftField('gramsPerTree', v)}
            />
            <NumberField
              label="ราคาปุ๋ย (บาท/กระสอบ 50 กก.)"
              value={pricePerBag}
              onChange={(v) => updateDraftField('pricePerBag', v)}
            />
          </>
        )}

        {tab === 'water' && (
          <>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-400">
              <Droplets className="h-4 w-4" />
              <span>คำนวณปริมาณน้ำที่ต้องใช้ (ไม่มีส่วนผสมสารเคมี)</span>
            </div>
            <NumberField
              label="จำนวนต้นทั้งหมด (ต้น)"
              value={waterTrees}
              recommended={isFieldRecommended('waterTrees')}
              onChange={(v) => updateDraftField('waterTrees', v)}
            />
            <NumberField
              label="ปริมาณน้ำ (ลิตร/ต้น/วัน)"
              value={litersPerTreeDay}
              recommended={isFieldRecommended('litersPerTreeDay')}
              onChange={(v) => updateDraftField('litersPerTreeDay', v)}
            />
            <NumberField
              label="จำนวนวันต่อรอบการคำนวณ (วัน)"
              value={waterDays}
              onChange={(v) => updateDraftField('waterDays', v)}
            />
          </>
        )}
      </div>

      {/* ผลลัพธ์ */}
      {tab === 'trees' && treeResult && (
        <ResultBox
          items={[
            { label: 'พื้นที่รวม', value: `${treeResult.areaSqm.toLocaleString()} ตร.ม.` },
            { label: 'จำนวนต้นที่ปลูกได้', value: `${treeResult.treeCount.toLocaleString()} ต้น` },
            {
              label: 'งบค่ากล้าพันธุ์โดยประมาณ',
              value: `${treeResult.estimatedCost.toLocaleString()} บาท`,
            },
          ]}
        />
      )}

      {tab === 'fertilizer' && fertResult && (
        <ResultBox
          items={[
            { label: 'ปริมาณปุ๋ยรวม', value: `${fertResult.totalKg.toLocaleString()} กก.` },
            { label: 'จำนวนกระสอบ (50 กก.)', value: `${fertResult.bags.toLocaleString()} กระสอบ` },
            {
              label: 'งบค่าปุ๋ยโดยประมาณ',
              value: `${fertResult.estimatedCost.toLocaleString()} บาท`,
            },
          ]}
        />
      )}

      {tab === 'water' && waterResult && (
        <ResultBox
          items={[
            { label: 'ปริมาณน้ำต่อวัน', value: `${waterResult.litersPerDay.toLocaleString()} ลิตร/วัน` },
            {
              label: `ปริมาณน้ำรวม (${waterDays} วัน)`,
              value: `${waterResult.totalLiters.toLocaleString()} ลิตร`,
            },
            {
              label: 'เทียบเท่าถังเก็บน้ำ 200 ลิตร',
              value: `${waterResult.tanks200L.toFixed(1)} ถัง`,
            },
          ]}
        />
      )}

      {((tab === 'trees' && !treeResult) ||
        (tab === 'fertilizer' && !fertResult) ||
        (tab === 'water' && !waterResult)) && (
        <div className="rounded-3xl border border-stone-200 bg-white p-6 text-center dark:border-stone-800 dark:bg-stone-900">
          <Calculator className="mx-auto h-8 w-8 text-stone-400" />
          <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
            กรอกตัวเลขมากกว่า 0 ให้ครบเพื่อดูผลคำนวณ
          </p>
        </div>
      )}
    </section>
  )
}

function NumberField({
  label,
  value,
  recommended = false,
  onChange,
}: {
  label: string
  value: string
  recommended?: boolean
  onChange: (val: string) => void
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <label className="text-sm font-medium">{label}</label>
        {recommended && (
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
            แนะนำ
          </span>
        )}
      </div>
      <input
        type="number"
        min="0"
        step="any"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={[
          'min-h-[44px] w-full rounded-2xl border px-4 text-base text-stone-900 outline-none focus:border-emerald-600 dark:text-stone-100',
          recommended
            ? 'border-emerald-400 bg-emerald-50/40 dark:border-emerald-700 dark:bg-emerald-950/20'
            : 'border-stone-300 bg-white dark:border-stone-700 dark:bg-stone-950',
        ].join(' ')}
      />
    </div>
  )
}

function ResultBox({ items }: { items: { label: string; value: string }[] }) {
  return (
    <div className="space-y-2.5 rounded-3xl border border-emerald-200 bg-emerald-50/70 p-5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
      <h3 className="text-sm font-bold text-emerald-900 dark:text-emerald-200">ผลการคำนวณ</h3>
      {items.map((item) => (
        <div key={item.label} className="flex items-center justify-between gap-2 text-sm">
          <span className="text-stone-700 dark:text-stone-300">{item.label}</span>
          <span className="font-bold text-stone-900 dark:text-stone-100">{item.value}</span>
        </div>
      ))}
    </div>
  )
}
