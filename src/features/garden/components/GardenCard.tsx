import { ChevronRight, Droplets, MapPin, Sprout, Trees } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getWaterReminderText } from '../api'
import type { GardenListItem } from '../types'

interface GardenCardProps {
  item: GardenListItem
}

// การ์ดแสดงรายการพืชในสวน พร้อมจำนวน ต้น ตำแหน่งแปลง และป้ายเตือน
export function GardenCard({ item }: GardenCardProps) {
  const [imgError, setImgError] = useState(false)
  const imageSrc = item.photo_url || item.plants?.image_url || null
  const reminderText = getWaterReminderText(item)

  return (
    <Link
      to={`/garden/${item.id}`}
      className="touch-target flex items-center gap-3.5 rounded-3xl border border-stone-200 bg-white p-3.5 shadow-sm transition-colors hover:border-emerald-300 hover:bg-emerald-50/40 dark:border-stone-800 dark:bg-stone-900 dark:hover:border-emerald-800 dark:hover:bg-emerald-950/30"
    >
      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
        {imageSrc && !imgError ? (
          <img
            src={imageSrc}
            alt={item.name}
            className="h-full w-full object-cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <Sprout className="h-7 w-7" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <h3 className="truncate text-base font-bold text-stone-900 dark:text-stone-100">
          {item.name}
        </h3>

        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600 dark:text-stone-400">
          {item.tree_count != null && (
            <span className="inline-flex items-center gap-1">
              <Trees className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
              {item.tree_count.toLocaleString()} ต้น
            </span>
          )}
          {item.location_note && (
            <span className="inline-flex items-center gap-1 truncate">
              <MapPin className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
              {item.location_note}
            </span>
          )}
        </div>

        {reminderText && (
          <div className="mt-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300">
              <Droplets className="h-3 w-3" />
              {reminderText}
            </span>
          </div>
        )}
      </div>

      <ChevronRight className="h-5 w-5 shrink-0 text-stone-400" />
    </Link>
  )
}
