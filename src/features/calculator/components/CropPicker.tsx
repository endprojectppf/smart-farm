import { ChevronDown, Search, Sparkles, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Crop } from '../../../types/db'

interface CropPickerProps {
  crops: Crop[]
  selectedCrop: Crop | null
  isLoading: boolean
  errorMessage: string | null
  onSelect: (crop: Crop) => void
  onClear: () => void
}

// ตัวเลือกพืชแบบ dropdown ที่พิมพ์ค้นหาได้สำหรับเครื่องคำนวณ
export function CropPicker({
  crops,
  selectedCrop,
  isLoading,
  errorMessage,
  onSelect,
  onClear,
}: CropPickerProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const containerRef = useRef<HTMLDivElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (!open) return
    const handlePointer = (ev: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setOpen(false)
      }
    }
    const handleKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', handlePointer)
    window.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handlePointer)
      window.removeEventListener('keydown', handleKey)
    }
  }, [open])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return crops
    return crops.filter(
      (c) => c.name_th.toLowerCase().includes(q) || c.category.toLowerCase().includes(q),
    )
  }, [crops, search])

  return (
    <div ref={containerRef} className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-sm font-semibold text-stone-800 dark:text-stone-200">
          เลือกพืชเพื่อใส่ค่าแนะนำอัตโนมัติ
        </label>
        {selectedCrop && (
          <button
            type="button"
            onClick={() => {
              onClear()
              setSearch('')
            }}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl px-2 text-xs font-medium text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200"
          >
            <X className="h-3.5 w-3.5" />
            ล้างพืช
          </button>
        )}
      </div>

      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="touch-target flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-stone-300 bg-white px-4 text-left text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
      >
        <span className="flex items-center gap-2 truncate">
          <Sparkles className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
          <span className="truncate font-medium">
            {isLoading
              ? 'กำลังโหลดรายการพืช...'
              : selectedCrop
                ? `${selectedCrop.name_th} (${selectedCrop.category})`
                : '-- ค้นหาและเลือกพืช (ไม่บังคับ) --'}
          </span>
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-stone-400" />
      </button>

      {errorMessage && (
        <p className="text-xs text-amber-700 dark:text-amber-300">{errorMessage}</p>
      )}

      {open && !isLoading && (
        <div className="space-y-2 rounded-2xl border border-stone-200 bg-white p-3 shadow-md dark:border-stone-800 dark:bg-stone-900">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="พิมพ์ชื่อพืช เช่น พริก, ทุเรียน, ข้าว..."
              aria-label="ค้นหาชื่อพืช"
              className="min-h-[44px] w-full rounded-xl border border-stone-200 bg-stone-50 pr-3 pl-9 text-sm text-stone-900 outline-none focus:border-emerald-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
            />
          </div>

          <div className="max-h-52 space-y-1 overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="py-4 text-center text-xs text-stone-500 dark:text-stone-400">
                ไม่พบพืชที่ค้นหา
              </p>
            ) : (
              filtered.map((crop) => (
                <button
                  key={crop.id}
                  type="button"
                  onClick={() => {
                    onSelect(crop)
                    setOpen(false)
                  }}
                  className={[
                    'flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 text-left text-sm transition-colors',
                    selectedCrop?.id === crop.id
                      ? 'bg-emerald-50 font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'text-stone-800 hover:bg-stone-50 dark:text-stone-200 dark:hover:bg-stone-800',
                  ].join(' ')}
                >
                  <span>{crop.name_th}</span>
                  <span className="text-xs text-stone-500 dark:text-stone-400">
                    {crop.category}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
