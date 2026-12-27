import { ChevronRight, Droplets, Layers, MapPin, Ruler, Sprout, Trees } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { SEVERITY_META } from '../../../lib/geoai'
import type { AnomalySeverity } from '../../../types/db'
import { getWaterReminderText } from '../api'
import { RUBBER_PHASE_LABELS, type GardenListItem } from '../types'

export interface GardenSatelliteSummary {
  ndviMean?: number | null
  severity?: AnomalySeverity | null
  isDemo?: boolean
}

interface GardenCardProps {
  item: GardenListItem
  satelliteSummary?: GardenSatelliteSummary
}

// การ์ดแสดงรายการแปลงเกษตร พร้อมขนาดพื้นที่ (ไร่), สถานะขอบเขต GIS, ดัชนีดาวเทียม และป้ายเตือนรดน้ำ
export function GardenCard({ item, satelliteSummary }: GardenCardProps) {
  const [imgError, setImgError] = useState(false)
  const imageSrc = item.photo_url || item.plants?.image_url || null
  const reminderText = getWaterReminderText(item)
  const primaryPlot = item.farm_plots?.[0] ?? null
  const hasPolygon = Boolean(primaryPlot?.boundary_geojson)
  const areaRai = primaryPlot?.calculated_area_rai ?? item.area_rai
  const placeLabel =
    [primaryPlot?.district, primaryPlot?.province].filter(Boolean).join(', ') || item.location_note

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
        <div className="flex flex-wrap items-center gap-1.5">
          <h3 className="truncate text-base font-bold text-stone-900 dark:text-stone-100">
            {item.name}
          </h3>
          {hasPolygon ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              <Layers className="h-3 w-3" />
              GIS
            </span>
          ) : (
            <span className="inline-flex shrink-0 items-center rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-500 dark:bg-stone-800 dark:text-stone-400">
              ยังไม่วาดขอบเขต
            </span>
          )}
          {satelliteSummary?.ndviMean != null && (
            <span className="rounded-full bg-stone-100 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-800 dark:bg-stone-800 dark:text-emerald-300">
              NDVI {satelliteSummary.ndviMean.toFixed(2)}
            </span>
          )}
          {satelliteSummary?.severity && (
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${SEVERITY_META[satelliteSummary.severity].badgeClass}`}
            >
              {SEVERITY_META[satelliteSummary.severity].label}
            </span>
          )}
        </div>

        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600 dark:text-stone-400">
          {areaRai != null && areaRai > 0 && (
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
              <Ruler className="h-3.5 w-3.5" />
              {Number(areaRai).toFixed(2)} ไร่
            </span>
          )}
          {item.tree_count != null && (
            <span className="inline-flex items-center gap-1">
              <Trees className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
              {item.tree_count.toLocaleString()} ต้น
            </span>
          )}
          {placeLabel && (
            <span className="inline-flex items-center gap-1 truncate">
              <MapPin className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
              {placeLabel}
            </span>
          )}
        </div>

        {(primaryPlot?.crop_type === 'rubber' || reminderText) && (
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {primaryPlot?.crop_type === 'rubber' && (
              <span className="inline-flex items-center rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-medium text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                {RUBBER_PHASE_LABELS[primaryPlot.rubber_phase]}
              </span>
            )}
            {reminderText && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                <Droplets className="h-3 w-3" />
                {reminderText}
              </span>
            )}
          </div>
        )}
      </div>

      <ChevronRight className="h-5 w-5 shrink-0 text-stone-400" />
    </Link>
  )
}
