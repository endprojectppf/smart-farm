import L from 'leaflet'
import { Layers } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  extractLatLonPoints,
  formatThaiRaiText,
  SOUTH_THAILAND_CENTER,
} from '../../../lib/geo'
import {
  createBasemapLayers,
  createPlotPinIcon,
  BASEMAP_TILES,
  type BasemapKind,
} from '../../../lib/leafletHelpers'
import type { GeoJsonPolygon } from '../../../types/db'

export interface OverviewPlotFeature {
  id: string
  gardenId: string
  name: string
  subtitle?: string | null
  areaRai?: number | null
  provinceDistrict?: string | null
  lat?: number | null
  lon?: number | null
  boundaryGeoJson?: GeoJsonPolygon | null
}

interface PlotOverviewMapProps {
  plots: OverviewPlotFeature[]
  heightClassName?: string
  rasterOverlayUrl?: string | null
  rasterOverlayBounds?: [[number, number], [number, number]] | null
  onSelectGarden?: (gardenId: string) => void
}

function createSafePopupNode(
  plot: OverviewPlotFeature,
  onSelect?: (gardenId: string) => void,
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

  if (plot.provinceDistrict) {
    const loc = document.createElement('div')
    loc.textContent = plot.provinceDistrict
    wrap.appendChild(loc)
  }

  if (onSelect) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.textContent = 'เปิดรายละเอียดแปลง ->'
    btn.style.marginTop = '6px'
    btn.style.padding = '4px 8px'
    btn.style.borderRadius = '8px'
    btn.style.border = 'none'
    btn.style.background = '#047857'
    btn.style.color = '#ffffff'
    btn.style.fontWeight = '600'
    btn.style.cursor = 'pointer'
    btn.addEventListener('click', () => onSelect(plot.gardenId))
    wrap.appendChild(btn)
  }

  return wrap
}

// แผนที่ภาพรวมแสดงตำแหน่งและขอบเขตแปลงเกษตรทั้งหมดด้วย Leaflet (โหมดอ่านอย่างเดียว)
export function PlotOverviewMap({
  plots,
  heightClassName = 'h-[260px] sm:h-[320px]',
  rasterOverlayUrl = null,
  rasterOverlayBounds = null,
  onSelectGarden,
}: PlotOverviewMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const tileLayersRef = useRef<L.TileLayer[]>([])
  const featureLayerRef = useRef<L.LayerGroup | null>(null)
  const [basemap, setBasemap] = useState<BasemapKind>('satellite')
  const [showLabels, setShowLabels] = useState(true)
  const selectRef = useRef(onSelectGarden)

  useEffect(() => {
    selectRef.current = onSelectGarden
  }, [onSelectGarden])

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

      if (ring.length >= 3) {
        const poly = L.polygon(ring, {
          color: '#047857',
          weight: 3,
          fillColor: '#10b981',
          fillOpacity: 0.3,
        }).addTo(group)
        poly.bindPopup(() => createSafePopupNode(plot, onOpen))
        allCoords.push(...ring)
      }

      if (plot.lat != null && plot.lon != null) {
        const marker = L.marker([plot.lat, plot.lon], {
          icon: createPlotPinIcon(ring.length >= 3),
        }).addTo(group)
        marker.bindPopup(() => createSafePopupNode(plot, onOpen))
        allCoords.push([plot.lat, plot.lon])
      }
    })

    if (rasterOverlayUrl && rasterOverlayBounds) {
      L.imageOverlay(rasterOverlayUrl, rasterOverlayBounds, {
        opacity: 0.78,
        interactive: false,
      }).addTo(group)
    }

    if (allCoords.length > 0) {
      const bounds = L.latLngBounds(allCoords)
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 })
    } else {
      map.setView(SOUTH_THAILAND_CENTER, 7)
    }
  }, [plots, rasterOverlayUrl, rasterOverlayBounds])

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">
          แผนที่ขอบเขตแปลง ({plots.filter((p) => p.lat != null || p.boundaryGeoJson).length} แปลงที่มีพิกัด)
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {basemap === 'satellite' && (
            <button
              type="button"
              onClick={() => setShowLabels((v) => !v)}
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
                onClick={() => setBasemap(kind)}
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

      <div
        ref={containerRef}
        className={`z-0 w-full overflow-hidden rounded-2xl border border-stone-200 dark:border-stone-800 ${heightClassName}`}
        aria-label="แผนที่ภาพรวมแปลงเกษตร"
      />
    </div>
  )
}
