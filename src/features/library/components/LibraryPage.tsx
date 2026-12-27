import { AlertCircle, ChevronDown, ChevronUp, RefreshCw, Satellite, Search, Sprout, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { BackButton } from '../../../components/ui/BackButton'
import { mapLibraryError } from '../api'
import { usePlantsQuery } from '../hooks/usePlants'
import type { CategoryFilter } from '../types'
import { PlantCard } from './PlantCard'

const CATEGORIES: CategoryFilter[] = ['ทั้งหมด', 'พืชไร่', 'พืชสวน']

// หน้ารายการคลังข้อมูลพืชภาคใต้ (/library)
export function LibraryPage() {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<CategoryFilter>('ทั้งหมด')
  const [showNdviGuide, setShowNdviGuide] = useState(false)
  const { data: plants, isLoading, isError, error, refetch } = usePlantsQuery()

  const filteredPlants = useMemo(() => {
    const list = plants ?? []
    const q = search.trim().toLowerCase()

    return list.filter((plant) => {
      if (category !== 'ทั้งหมด' && plant.category !== category) return false
      if (!q) return true

      const inName = plant.name.toLowerCase().includes(q)
      const inDesc = (plant.description ?? '').toLowerCase().includes(q)
      const inVarieties = plant.varieties.some((v) => v.name.toLowerCase().includes(q))
      return inName || inDesc || inVarieties
    })
  }, [plants, search, category])

  return (
    <section className="space-y-4">
      <BackButton fallbackTo="/" />
      <div>
        <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
          คลังความรู้พืชภาคใต้ & ดัชนีดาวเทียม
        </h2>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          พืชนำร่อง: ยางพารา (RRIM 600, RRIT 251), ปาล์มน้ำมัน และพืชเศรษฐกิจภาคใต้ พร้อมเกณฑ์อ่านค่า NDVI / NDMI
        </p>
      </div>

      {/* คู่มือตีความ NDVI / NDMI สำหรับสวนยางพารา */}
      <div className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
        <button
          type="button"
          onClick={() => setShowNdviGuide((v) => !v)}
          className="flex w-full items-center justify-between gap-2 text-left text-xs font-bold text-emerald-900 dark:text-emerald-200"
        >
          <span className="flex items-center gap-2">
            <Satellite className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
            คู่มืออ่านค่า NDVI และ NDMI สำหรับสวนยางพาราภาคใต้
          </span>
          {showNdviGuide ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {showNdviGuide && (
          <div className="mt-3 space-y-2 border-t border-emerald-200 pt-2.5 text-xs text-stone-700 dark:border-emerald-900/60 dark:text-stone-300">
            <p>
              • <strong>NDVI &gt;= 0.65:</strong> ทรงพุ่มยางโตสมบูรณ์ ใบเขียวหนาแน่น (ปกติในระยะเปิดกรีดนอกฤดูผลัดใบ)
            </p>
            <p>
              • <strong>NDVI 0.45 – 0.64:</strong> ยางเล็กยังไม่ปิดพุ่ม หรือยางโตช่วง <strong>ผลัดใบภาคใต้ (ม.ค.–มี.ค.)</strong> — ควรดูความสม่ำเสมอทั้งแปลงเทียบกับหย่อมเฉพาะจุด
            </p>
            <p>
              • <strong>NDMI &lt; 0.02:</strong> ความชื้นในทรงพุ่มเริ่มต่ำ เฝ้าระวังความเครียดจากแล้งหรือดินขาดน้ำ
            </p>
          </div>
        )}
      </div>

      {/* ช่องค้นหา */}
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-stone-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ค้นหาชื่อพืช หรือสายพันธุ์ เช่น ยางพารา, RRIM 600, ปาล์ม, ทุเรียน"
          aria-label="ค้นหาพืช"
          className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white pr-11 pl-11 text-base text-stone-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            aria-label="ล้างคำค้นหา"
            className="touch-target absolute top-1/2 right-1 flex -translate-y-1/2 items-center justify-center rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* ตัวกรองหมวดหมู่ */}
      <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="กรองตามหมวดหมู่">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={[
              'min-h-[44px] shrink-0 rounded-2xl px-4 text-sm font-semibold transition-colors',
              category === cat
                ? 'bg-emerald-700 text-white'
                : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800',
            ].join(' ')}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* State 1: Loading (Skeleton) */}
      {isLoading && (
        <div className="space-y-3" aria-label="กำลังโหลดข้อมูลพืช">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="flex animate-pulse items-center gap-3.5 rounded-3xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-stone-900"
            >
              <div className="h-16 w-16 shrink-0 rounded-2xl bg-stone-200 dark:bg-stone-800" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-1/2 rounded-lg bg-stone-200 dark:bg-stone-800" />
                <div className="h-3 w-3/4 rounded-lg bg-stone-200 dark:bg-stone-800" />
                <div className="h-3 w-1/3 rounded-lg bg-stone-200 dark:bg-stone-800" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* State 2: Error */}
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

      {/* State 3: Empty */}
      {!isLoading && !isError && filteredPlants.length === 0 && (
        <div className="rounded-3xl border border-stone-200 bg-white p-8 text-center dark:border-stone-800 dark:bg-stone-900">
          <Sprout className="mx-auto h-9 w-9 text-emerald-700/60 dark:text-emerald-400/60" />
          <p className="mt-2 text-base font-medium text-stone-700 dark:text-stone-300">
            ยังไม่พบพืชที่ค้นหา ลองคำอื่นดูนะ
          </p>
        </div>
      )}

      {/* รายการการ์ดพืช */}
      {!isLoading && !isError && filteredPlants.length > 0 && (
        <div className="space-y-3">
          {filteredPlants.map((plant) => (
            <PlantCard key={plant.id} plant={plant} />
          ))}
        </div>
      )}
    </section>
  )
}
