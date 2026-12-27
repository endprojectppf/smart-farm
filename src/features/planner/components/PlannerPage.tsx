import { AlertCircle, CalendarRange, Check, Copy, Loader2, MapPin, Plus, Printer, RefreshCw, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BackButton } from '../../../components/ui/BackButton'
import { useAuth } from '../../auth/hooks/useAuth'
import { useMyGardensQuery } from '../../garden/hooks/useGardens'
import { mapPlannerError } from '../api'
import {
  useCreateFarmPlanMutation,
  useDeleteFarmPlanMutation,
  useFarmPlansQuery,
  useVarietyOptionsQuery,
} from '../hooks/usePlanner'

const SHOW_NET_PROFIT_KEY = 'smart-farm-show-net-profit'

function getInitialShowNetProfit(): boolean {
  try {
    const saved = localStorage.getItem(SHOW_NET_PROFIT_KEY)
    if (saved === 'false') return false
  } catch {
    // ข้ามถ้าอ่าน localStorage ไม่ได้
  }
  return true
}

// หน้าวางแผนทำไร่ (/planner)
export function PlannerPage() {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  const { data: varieties } = useVarietyOptionsQuery()
  const { data: gardens = [] } = useMyGardensQuery()
  const { data: plans, isLoading, isError, error, refetch } = useFarmPlansQuery()
  const createMutation = useCreateFarmPlanMutation()
  const deleteMutation = useDeleteFarmPlanMutation()

  const [showNetProfit, setShowNetProfit] = useState<boolean>(getInitialShowNetProfit)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [selectedGardenId, setSelectedGardenId] = useState('')
  const [showForm, setShowForm] = useState(() => Boolean(searchParams.get('areaRai')))
  const [name, setName] = useState(() => {
    const qName = searchParams.get('name')
    return qName ? `แผนดูแล${qName}` : ''
  })
  const [varietyId, setVarietyId] = useState('')
  const [areaRai, setAreaRai] = useState(() => {
    const qArea = searchParams.get('areaRai')
    return qArea && Number(qArea) > 0 ? qArea : '1'
  })
  const [treeCount, setTreeCount] = useState(() => {
    const qTrees = searchParams.get('trees')
    return qTrees && Number(qTrees) > 0 ? qTrees : '100'
  })
  const [seedlingCost, setSeedlingCost] = useState('50')
  const [careCostPerRai, setCareCostPerRai] = useState('5000')
  const [expectedYield, setExpectedYield] = useState('10')
  const [expectedPrice, setExpectedPrice] = useState('35')
  const [formError, setFormError] = useState<string | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(SHOW_NET_PROFIT_KEY, String(showNetProfit))
    } catch {
      // ข้ามถ้าบันทึก localStorage ไม่ได้
    }
  }, [showNetProfit])

  const handleVarietyChange = (nextId: string) => {
    setVarietyId(nextId)
    const found = (varieties ?? []).find((v) => v.id === nextId)
    if (!found) return
    const rai = Number(areaRai) || 1
    if (found.trees_per_rai) {
      setTreeCount(String(Math.round(found.trees_per_rai * rai)))
    }
    if (found.price_per_tree != null) {
      setSeedlingCost(String(found.price_per_tree))
    }
  }

  const handleAreaChange = (val: string) => {
    setAreaRai(val)
    const found = (varieties ?? []).find((v) => v.id === varietyId)
    const rai = Number(val)
    if (found?.trees_per_rai && rai > 0) {
      setTreeCount(String(Math.round(found.trees_per_rai * rai)))
    }
  }

  const handleSelectGarden = (gardenId: string) => {
    setSelectedGardenId(gardenId)
    const g = gardens.find((item) => item.id === gardenId)
    if (!g) return
    if (!name.trim()) setName(`แผนดูแล${g.name}`)
    const pRai = g.farm_plots?.[0]?.calculated_area_rai ?? g.area_rai
    if (pRai != null && Number(pRai) > 0) {
      const raiStr = String(Number(Number(pRai).toFixed(2)))
      handleAreaChange(raiStr)
    }
    if (g.tree_count && g.tree_count > 0) {
      setTreeCount(String(g.tree_count))
    }
  }

  const totalCost =
    (Number(treeCount) || 0) * (Number(seedlingCost) || 0) +
    (Number(areaRai) || 0) * (Number(careCostPerRai) || 0)
  const estimatedRevenue =
    (Number(treeCount) || 0) * (Number(expectedYield) || 0) * (Number(expectedPrice) || 0)
  const estimatedProfit = estimatedRevenue - totalCost

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)
    if (!user) return

    const rai = Number(areaRai)
    const trees = Number(treeCount)
    if (Number.isNaN(rai) || rai <= 0 || Number.isNaN(trees) || trees <= 0) {
      setFormError('กรุณากรอกพื้นที่และจำนวนต้นมากกว่า 0')
      return
    }

    try {
      await createMutation.mutateAsync({
        userId: user.id,
        name,
        varietyId: varietyId || null,
        areaRai: rai,
        treeCount: trees,
        seedlingCost: Number(seedlingCost) || 0,
        careCostPerRai: Number(careCostPerRai) || 0,
        expectedYieldKgPerTree: Number(expectedYield) || 0,
        expectedPricePerKg: Number(expectedPrice) || 0,
      })
      setName('')
      setShowForm(false)
    } catch (err) {
      setFormError(mapPlannerError(err))
    }
  }

  const handleExportPlan = async (plan: NonNullable<typeof plans>[number]) => {
    const profit =
      typeof plan.result?.estimatedProfit === 'number' ? plan.result.estimatedProfit : null
    const lines = [
      `แผนทำไร่: ${plan.name || 'แผนทำไร่'}`,
      plan.summary_text || '',
      showNetProfit && profit != null ? `กำไรสุทธิคาดหวัง: ${profit.toLocaleString()} บาท` : '',
    ].filter(Boolean)

    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      setCopiedId(plan.id)
      setTimeout(() => setCopiedId(null), 2000)
    } catch {
      // ข้ามหากเบราว์เซอร์ไม่รองรับ clipboard
    }
  }

  return (
    <section className="space-y-4">
      <div className="print:hidden">
        <BackButton
          fallbackTo="/"
          hasUnsavedChanges={Boolean(showForm && name.trim())}
          onStepBack={() => {
            if (showForm && !name.trim()) {
              setShowForm(false)
              return true
            }
            return false
          }}
        />
      </div>

      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">วางแผนทำไร่</h2>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            ประมาณการต้นทุน-รายได้ และบันทึกแผนปลูก
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="touch-target print:hidden inline-flex items-center gap-1.5 rounded-2xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          <Plus className="h-4 w-4" />
          สร้างแผน
        </button>
      </div>

      {/* สวิตช์เปิด/ปิดการแสดงกำไรสุทธิ + ปุ่มพิมพ์รายงาน */}
      <div className="print:hidden flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-white px-4 py-2.5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-sm font-medium text-stone-800 dark:text-stone-200">
          <button
            type="button"
            role="switch"
            aria-checked={showNetProfit}
            aria-label="แสดงกำไรสุทธิ"
            onClick={() => setShowNetProfit((v) => !v)}
            className={[
              'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors',
              showNetProfit ? 'bg-emerald-700' : 'bg-stone-300 dark:bg-stone-700',
            ].join(' ')}
          >
            <span
              className={[
                'inline-block h-5 w-5 transform rounded-full bg-white transition-transform',
                showNetProfit ? 'translate-x-6' : 'translate-x-1',
              ].join(' ')}
            />
          </button>
          <span>แสดงกำไรสุทธิ</span>
        </label>

        <button
          type="button"
          onClick={() => window.print()}
          className="touch-target inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-semibold text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
        >
          <Printer className="h-4 w-4" />
          พิมพ์รายงาน
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-3xl border border-emerald-200 bg-white p-4 shadow-sm dark:border-emerald-900/60 dark:bg-stone-900"
        >
          {user && gardens.length > 0 && (
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                <MapPin className="h-3.5 w-3.5" />
                ดึงขนาดพื้นที่จากแปลง GIS ของฉัน (ไม่บังคับ)
              </label>
              <select
                value={selectedGardenId}
                onChange={(e) => handleSelectGarden(e.target.value)}
                className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-stone-50 px-3 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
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

          <div>
            <label className="mb-1 block text-xs font-medium">ชื่อแผน</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น แปลงพริกหน้าแล้ง"
              className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3.5 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">เลือกสายพันธุ์ (ไม่บังคับ)</label>
            <select
              value={varietyId}
              onChange={(e) => handleVarietyChange(e.target.value)}
              className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
            >
              <option value="">-- กำหนดเอง --</option>
              {(varieties ?? []).map((v) => (
                <option key={v.id} value={v.id}>
                  {v.plants?.name ? `${v.plants.name} - ` : ''}
                  {v.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium">พื้นที่ (ไร่)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={areaRai}
                onChange={(e) => handleAreaChange(e.target.value)}
                className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">จำนวนต้น (ต้น)</label>
              <input
                type="number"
                min="1"
                value={treeCount}
                onChange={(e) => setTreeCount(e.target.value)}
                className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium">ค่ากล้าพันธุ์ (บาท/ต้น)</label>
              <input
                type="number"
                min="0"
                value={seedlingCost}
                onChange={(e) => setSeedlingCost(e.target.value)}
                className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">ค่าดูแล (บาท/ไร่)</label>
              <input
                type="number"
                min="0"
                value={careCostPerRai}
                onChange={(e) => setCareCostPerRai(e.target.value)}
                className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium">ผลผลิตคาดหวัง (กก./ต้น)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={expectedYield}
                onChange={(e) => setExpectedYield(e.target.value)}
                className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">ราคาขาย (บาท/กก.)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={expectedPrice}
                onChange={(e) => setExpectedPrice(e.target.value)}
                className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
              />
            </div>
          </div>

          <div className="space-y-1 rounded-2xl bg-emerald-50 p-3 text-xs dark:bg-emerald-950/40">
            <p className="flex justify-between">
              <span>ต้นทุนรวมโดยประมาณ</span>
              <span className="font-bold">{totalCost.toLocaleString()} บาท</span>
            </p>
            <p className="flex justify-between">
              <span>รายได้คาดหวัง</span>
              <span className="font-bold">{estimatedRevenue.toLocaleString()} บาท</span>
            </p>
            {showNetProfit ? (
              <p className="flex justify-between">
                <span>กำไรสุทธิคาดหวัง</span>
                <span className="font-bold text-emerald-700 dark:text-emerald-300">
                  {estimatedProfit.toLocaleString()} บาท
                </span>
              </p>
            ) : (
              <p className="text-right text-[11px] text-stone-500 dark:text-stone-400">
                ซ่อนกำไรสุทธิอยู่
              </p>
            )}
          </div>

          {formError && <p className="text-sm text-red-600 dark:text-red-400">{formError}</p>}

          <button
            type="submit"
            disabled={createMutation.isPending}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            {createMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            บันทึกแผนทำไร่
          </button>
        </form>
      )}

      {isLoading && (
        <div className="space-y-2">
          {[1, 2].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-3xl bg-stone-200 dark:bg-stone-800" />
          ))}
        </div>
      )}

      {!isLoading && isError && (
        <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-900/60 dark:bg-red-950/40">
          <AlertCircle className="mx-auto h-8 w-8 text-red-600 dark:text-red-400" />
          <p className="mt-2 text-sm text-red-800 dark:text-red-200">{mapPlannerError(error)}</p>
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

      {!isLoading && !isError && (plans?.length ?? 0) === 0 && (
        <div className="rounded-3xl border border-stone-200 bg-white p-8 text-center dark:border-stone-800 dark:bg-stone-900">
          <CalendarRange className="mx-auto h-9 w-9 text-stone-400" />
          <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
            ยังไม่มีแผนทำไร่ที่บันทึกไว้ กดปุ่ม "สร้างแผน" เพื่อคำนวณได้เลย
          </p>
        </div>
      )}

      {!isLoading && !isError && (plans?.length ?? 0) > 0 && (
        <div className="space-y-3">
          {plans!.map((plan) => (
            <div
              key={plan.id}
              className="flex items-start justify-between gap-3 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <h3 className="truncate text-base font-bold text-stone-900 dark:text-stone-100">
                  {plan.name || 'แผนทำไร่'}
                </h3>
                {plan.varieties && (
                  <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    {plan.varieties.plants?.name ? `${plan.varieties.plants.name} • ` : ''}
                    {plan.varieties.name}
                  </p>
                )}
                {plan.summary_text && (
                  <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                    {plan.summary_text}
                  </p>
                )}
                {typeof plan.result?.estimatedProfit === 'number' &&
                  (showNetProfit ? (
                    <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                      กำไรสุทธิคาดหวัง: {plan.result.estimatedProfit.toLocaleString()} บาท
                    </p>
                  ) : (
                    <p className="text-[11px] text-stone-400 dark:text-stone-500">
                      ซ่อนกำไรสุทธิอยู่
                    </p>
                  ))}
              </div>
              <div className="print:hidden flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  aria-label="คัดลอกรายงานแผน"
                  onClick={() => void handleExportPlan(plan)}
                  className="touch-target flex items-center justify-center rounded-xl text-stone-400 hover:text-emerald-700"
                >
                  {copiedId === plan.id ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  aria-label="ลบแผน"
                  disabled={deleteMutation.isPending}
                  onClick={() =>
                    user && void deleteMutation.mutateAsync({ id: plan.id, userId: user.id })
                  }
                  className="touch-target flex items-center justify-center rounded-xl text-stone-400 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
