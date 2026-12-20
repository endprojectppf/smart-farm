import { ChevronRight, Clock, Sprout } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { PlantWithVarieties } from '../types'

interface PlantCardProps {
  plant: PlantWithVarieties
}

// การ์ดแสดงข้อมูลพืช 1 ชนิดในหน้ารายการ Library
export function PlantCard({ plant }: PlantCardProps) {
  const [imgError, setImgError] = useState(false)
  const isVerified = plant.varieties.some((v) => v.verified)

  return (
    <Link
      to={`/library/${plant.id}`}
      className="touch-target flex items-center gap-3.5 rounded-3xl border border-stone-200 bg-white p-3.5 shadow-sm transition-colors hover:border-emerald-300 hover:bg-emerald-50/40 dark:border-stone-800 dark:bg-stone-900 dark:hover:border-emerald-800 dark:hover:bg-emerald-950/30"
    >
      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
        {plant.image_url && !imgError ? (
          <img
            src={plant.image_url}
            alt={plant.name}
            className="h-full w-full object-cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <Sprout className="h-7 w-7" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <h3 className="truncate text-base font-bold text-stone-900 dark:text-stone-100">
            {plant.name}
          </h3>
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
            {plant.category}
          </span>
        </div>

        {plant.description && (
          <p className="mt-1 line-clamp-1 text-sm text-stone-600 dark:text-stone-400">
            {plant.description}
          </p>
        )}

        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          {!isVerified && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300">
              <Clock className="h-3 w-3" />
              รอแอดมินตรวจ
            </span>
          )}
          {plant.varieties.length > 0 && (
            <span className="text-xs text-stone-500 dark:text-stone-400">
              {plant.varieties.length} สายพันธุ์
            </span>
          )}
        </div>
      </div>

      <ChevronRight className="h-5 w-5 shrink-0 text-stone-400" />
    </Link>
  )
}
