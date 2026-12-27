import L from 'leaflet'
import { Layers } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  extractLatLonPoints,
  formatThaiRaiText,
  SOUTH_THAILAND_CENTER,
} from '../../../lib/geo'
import { SEVERITY_META } from '../../../lib/geoai'
import {
  createBasemapLayers,
  createPlotPinIcon,
  BASEMAP_TILES,
  type BasemapKind,
} from '../../../lib/leafletHelpers'
import type { AnomalySeverity, GeoJsonPolygon } from '../../../types/db'

export interface OverviewPlotFeature {
  id: string
  plotId?: string | null
  gardenId: string
  name: string
  subtitle?: string | null
  areaRai?: number | null
  provinceDistrict?: string | null
  lat?: number | null
  lon?: number | null
  boundaryGeoJson?: GeoJsonPolygon | null
  ndviMean?: number | null
  ndmiMean?: number | null
  severity?: AnomalySeverity | null
  isDemo?: boolean
}

export interface DemoGridOverlayConfig {
  meanNdvi: number
  stdNdvi: number
  isDemo: boolean
}

interface PlotOverviewMapProps {
  plots: OverviewPlotFeature[]
  heightClassName?: string
  rasterOverlayUrl?: string | null
  rasterOverlayBounds?: [[number, number], [number, number]] | null
  demoGridOverlay?: DemoGridOverlayConfig | null
  showHealthLegend?: boolean
  basemapOverride?: BasemapKind
  showLabelsOverride?: boolean
  hideMapControls?: boolean
  onSelectGarden?: (gardenId: string) => void
  onAnalyzePlot?: (plotId: string) => void
}

function resolvePlotHealthStyle(plot: OverviewPlotFeature): {
  stroke: string
  fill: string
  label: string
} {
  if (plot.severity === 'critical') {
    return { stroke: '#b91c1c', fill: '#ef4444', label: 'เร่งด่วน' }
  }
  if (plot.severity === 'alert') {
    return { stroke: '#c2410c', fill: '#f97316', label: 'ผิดปกติ' }
  }
  if (plot.severity === 'watch') {
    return { stroke: '#b45309', fill: '#f59e0b', label: 'เฝ้าระวัง' }
  }
  if (plot.severity === 'normal') {
    return { stroke: '#047857', fill: '#10b981', label: 'ปกติ' }
  }
  if (plot.ndviMean != null) {
    if (plot.ndviMean >= 0.55) {
      return { stroke: '#047857', fill: '#10b981', label: 'ใบสมบูรณ์' }
    }
    if (plot.ndviMean >= 0.35) {
      return { stroke: '#b45309', fill: '#f59e0b', label: 'ทรงพุ่มปานกลาง' }
    }
    return { stroke: '#c2410c', fill: '#f97316', label: 'ใบโปร่ง' }
  }
  return { stroke: '#047857', fill: '#10b981', label: 'รอซิงค์ดาวเทียม' }
}

function ndviToGridColor(val: number): string {
  if (val >= 0.65) return '#047857'
  if (val >= 0.5) return '#22c55e'
  if (val >= 0.35) return '#f59e0b'
  return '#dc2626'
}

function createSafePopupNode(
  plot: OverviewPlotFeature,
  onSelect?: (gardenId: string) => void,
  onAnalyze?: (plotId: string) => void,
): HTMLElement {
  const wrap = document.createElement('div')
  wrap.style.fontSize = '12px'
  wrap.style.lineHeight = '1.45'

  const title = document.createElement('strong')
  title.textContent = plot.name
  wrap.appendChild(title)

  if (plot.subtitle) {
    const sub = document.createElement('div')
    sub.style.color = '#047857'
    sub.textContent = plot.subtitle
    wrap.appendChild(sub)
  }

  if (plot.areaRai != null) {
    const area = document.createElement('div')
    area.textContent = `พื้นที่: ${formatThaiRaiText(plot.areaRai)}`
    wrap.appendChild(area)
  }

  if (plot.ndviMean != null || plot.ndmiMean != null || plot.severity) {
    const health = document.createElement('div')
    health.style.marginTop = '3px'
    health.style.fontWeight = '600'
    const parts: string[] = []
    if (plot.ndviMean != null) parts.push(`NDVI ${Number(plot.ndviMean).toFixed(2)}`)
    if (plot.ndmiMean != null) parts.push(`NDMI ${Number(plot.ndmiMean).toFixed(2)}`)
    if (plot.severity) parts.push(SEVERITY_META[plot.severity].label)
    if (plot.isDemo) parts.push('(Demo)')
    health.textContent = parts.join(' • ')
    wrap.appendChild(health)
  }

  if (plot.provinceDistrict) {
    const loc = document.createElement('div')
    loc.textContent = plot.provinceDistrict
    wrap.appendChild(loc)
  }

  if (onSelect || (onAnalyze && plot.plotId)) {
    const btnRow = document.createElement('div')
    btnRow.style.display = 'flex'
    btnRow.style.flexWrap = 'wrap'
    btnRow.style.gap = '6px'
    btnRow.style.marginTop = '6px'

    if (onSelect) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.textContent = 'รายละเอียดแปลง'
      btn.style.padding = '4px 8px'
      btn.style.borderRadius = '8px'
      btn.style.border = '1px solid #d6d3d1'
      btn.style.background = '#ffffff'
      btn.style.color = '#1c1917'
      btn.style.fontWeight = '600'
      btn.style.cursor = 'pointer'
      btn.addEventListener('click', () => onSelect(plot.gardenId))
      btnRow.appendChild(btn)
    }

    if (onAnalyze && plot.plotId) {
      const targetPlotId = plot.plotId
      const analyzeBtn = document.createElement('button')
      analyzeBtn.type = 'button'
      analyzeBtn.textContent = 'วิเคราะห์ดาวเทียม ->'
      analyzeBtn.style.padding = '4px 8px'
      analyzeBtn.style.borderRadius = '8px'
      analyzeBtn.style.border = 'none'
      analyzeBtn.style.background = '#047857'
      analyzeBtn.style.color = '#ffffff'
      analyzeBtn.style.fontWeight = '600'
      analyzeBtn.style.cursor = 'pointer'
      analyzeBtn.addEventListener('click', () => onAnalyze(targetPlotId))
      btnRow.appendChild(analyzeBtn)
    }

    wrap.appendChild(btnRow)
  }

  return wrap
}

// แผนที่ภาพรวมแสดงตำแหน่ง ขอบเขต และสีสถานะสุขภาพพืช (NDVI/GeoAI) ของแปลงเกษตร
export function PlotOverviewMap({
  plots,
  heightClassName = 'h-[260px] sm:h-[320px]',
  rasterOverlayUrl = null,
  rasterOverlayBounds = null,
  demoGridOverlay = null,
  showHealthLegend = false,
  basemapOverride,
  showLabelsOverride,
  hideMapControls = false,
  onSelectGarden,
  onAnalyzePlot,
}: PlotOverviewMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const tileLayersRef = useRef<L.TileLayer[]>([])
  const featureLayerRef = useRef<L.LayerGroup | null>(null)
  const [internalBasemap, setInternalBasemap] = useState<BasemapKind>('satellite')
  const [internalShowLabels, setInternalShowLabels] = useState(true)
  const basemap = basemapOverride ?? internalBasemap
  const showLabels = showLabelsOverride ?? internalShowLabels
  const selectRef = useRef(onSelectGarden)
  const analyzeRef = useRef(onAnalyzePlot)

  useEffect(() => {
    selectRef.current = onSelectGarden
  }, [onSelectGarden])

  useEffect(() => {
    analyzeRef.current = onAnalyzePlot
  }, [onAnalyzePlot])

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    const map = L.map(containerRef.current, {
      center: SOUTH_THAILAND_CENTER,
      zoom: 7,
      zoomControl: true,
    })
    const group = L.layerGroup().addTo(map)
    mapRef.current = map
    featureLayerRef.current = group

    return () => {
      map.remove()
      mapRef.current = null
      tileLayersRef.current = []
      featureLayerRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    tileLayersRef.current.forEach((layer) => map.removeLayer(layer))
    tileLayersRef.current = createBasemapLayers(map, basemap, showLabels)
  }, [basemap, showLabels])

  useEffect(() => {
    const map = mapRef.current
    const group = featureLayerRef.current
    if (!map || !group) return

    group.clearLayers()
    const allCoords: Array<[number, number]> = []

    plots.forEach((plot) => {
      const ring = extractLatLonPoints(plot.boundaryGeoJson)
      const onOpen = selectRef.current
      const onAnalyze = analyzeRef.current
      const healthStyle = resolvePlotHealthStyle(plot)

      if (ring.length >= 3) {
        const poly = L.polygon(ring, {
          color: healthStyle.stroke,
          weight: 3,
          fillColor: healthStyle.fill,
          fillOpacity: demoGridOverlay ? 0.12 : 0.32,
        }).addTo(group)
        poly.bindPopup(() => createSafePopupNode(plot, onOpen, onAnalyze))
        allCoords.push(...ring)
      }

      if (plot.lat != null && plot.lon != null) {
        const marker = L.marker([plot.lat, plot.lon], {
          icon: createPlotPinIcon(ring.length >= 3, healthStyle.stroke),
        }).addTo(group)
        marker.bindPopup(() => createSafePopupNode(plot, onOpen, onAnalyze))
        allCoords.push([plot.lat, plot.lon])
      }
    })

    if (rasterOverlayUrl && rasterOverlayBounds) {
      L.imageOverlay(rasterOverlayUrl, rasterOverlayBounds, {
        opacity: 0.78,
        interactive: false,
      }).addTo(group)
    } else if (demoGridOverlay && rasterOverlayBounds) {
      const [[minLat, minLon], [maxLat, maxLon]] = rasterOverlayBounds
      const rows = 3
      const cols = 3
      const latStep = (maxLat - minLat) / rows
      const lonStep = (maxLon - minLon) / cols
      const spread = Math.max(0.04, demoGridOverlay.stdNdvi * 1.4)
      const offsets = [-0.85, -0.35, 0.25, -0.15, 0.1, 0.45, -0.6, 0.2, 0.55]

      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const cellVal = demoGridOverlay.meanNdvi + offsets[r * cols + c] * spread
          const south = minLat + r * latStep
          const north = minLat + (r + 1) * latStep
          const west = minLon + c * lonStep
          const east = minLon + (c + 1) * lonStep
          L.rectangle(
            [
              [south, west],
              [north, east],
            ],
            {
              color: '#ffffff',
              weight: 0.8,
              fillColor: ndviToGridColor(cellVal),
              fillOpacity: 0.52,
              interactive: false,
            },
          ).addTo(group)
        }
      }
    }

    if (allCoords.length > 0) {
      const bounds = L.latLngBounds(allCoords)
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 })
    } else {
      map.setView(SOUTH_THAILAND_CENTER, 7)
    }
  }, [plots, rasterOverlayUrl, rasterOverlayBounds, demoGridOverlay])

  const hasHealthData =
    showHealthLegend ||
    plots.some((p) => p.severity != null || p.ndviMean != null)

  return (
    <div className="space-y-2">
      {!hideMapControls && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">
            แผนที่ขอบเขตแปลง ({plots.filter((p) => p.lat != null || p.boundaryGeoJson).length} แปลงที่มีพิกัด)
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {basemap === 'satellite' && (
              <button
                type="button"
                onClick={() => setInternalShowLabels((v) => !v)}
                className={[
                  'min-h-8 rounded-lg border px-2.5 text-xs font-semibold',
                  showLabels
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'border-stone-200 bg-white text-stone-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300',
                ].join(' ')}
              >
                {showLabels ? 'ซ่อนชื่อถนน/สถานที่' : 'แสดงชื่อถนน/สถานที่'}
              </button>
            )}
            <div className="flex rounded-xl border border-stone-200 bg-white p-0.5 dark:border-stone-700 dark:bg-stone-900">
              {(['satellite', 'street'] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setInternalBasemap(kind)}
                  className={[
                    'inline-flex min-h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold',
                    basemap === kind
                      ? 'bg-emerald-700 text-white'
                      : 'text-stone-600 dark:text-stone-300',
                  ].join(' ')}
                >
                  <Layers className="h-3 w-3" />
                  {BASEMAP_TILES[kind].label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <div
        ref={containerRef}
        className={`z-0 w-full overflow-hidden rounded-2xl border border-stone-200 dark:border-stone-800 ${heightClassName}`}
        aria-label="แผนที่ภาพรวมแปลงเกษตร"
      />

      {hasHealthData && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-stone-600 dark:text-stone-400">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
            ปกติ
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
            เฝ้าระวัง
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-orange-500" />
            ผิดปกติ
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-red-600" />
            เร่งด่วน
          </span>
          {demoGridOverlay && (
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
              แสดงชั้นจำลองโซน NDVI (Demo Grid)
            </span>
          )}
        </div>
      )}
    </div>
  )
}
