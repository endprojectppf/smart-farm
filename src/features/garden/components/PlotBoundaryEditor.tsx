import L from 'leaflet'
import {
  Compass,
  Crosshair,
  Layers,
  Loader2,
  MapPin,
  RotateCcw,
  Search,
  Square,
  Trash2,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  calculatePolygonAreaSqm,
  computeLatLonCentroid,
  createSquarePolygonAroundPoint,
  extractLatLonPoints,
  formatThaiRaiText,
  getBboxFromPoints,
  isLikelySouthernThailand,
  SOUTH_THAILAND_CENTER,
  sqmToRai,
} from '../../../lib/geo'
import {
  getAccuratePosition,
  parseLatLonInput,
  searchThaiPlaces,
  type PlaceSearchCandidate,
} from '../../../lib/geolocation'
import {
  BASEMAP_TILES,
  createPlotPinIcon,
  createVertexIcon,
  type BasemapKind,
} from '../../../lib/leafletHelpers'
import type { AreaSource } from '../../../types/db'
import { reverseGeocodeLocation } from '../../weather/api'

interface PlotBoundaryEditorProps {
  points: Array<[number, number]>
  onChangePoints: (next: Array<[number, number]>) => void
  pinPoint: [number, number] | null
  onChangePinPoint: (next: [number, number] | null) => void
  areaSource: AreaSource
  onChangeAreaSource: (source: AreaSource) => void
  manualAreaRai: string
  onAdminAreaDetected?: (meta: {
    province: string | null
    district: string | null
    subdistrict: string | null
  }) => void
}

type DrawMode = 'polygon' | 'pin'

// เครื่องมือวาดขอบเขตแปลงเกษตร, จับ GPS แม่นยำสูง, ค้นหาตำบล/อำเภอ หรือวางพิกัดบนแผนที่ดาวเทียม
export function PlotBoundaryEditor({
  points,
  onChangePoints,
  pinPoint,
  onChangePinPoint,
  areaSource,
  onChangeAreaSource,
  manualAreaRai,
  onAdminAreaDetected,
}: PlotBoundaryEditorProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const tileLayerRef = useRef<L.TileLayer | null>(null)
  const drawLayerRef = useRef<L.LayerGroup | null>(null)
  const initialFitDoneRef = useRef(false)

  const [basemap, setBasemap] = useState<BasemapKind>('satellite')
  const [drawMode, setDrawMode] = useState<DrawMode>('polygon')
  const [gpsLoading, setGpsLoading] = useState(false)
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null)
  const [gpsAnchor, setGpsAnchor] = useState<[number, number] | null>(null)
  const [geoLoading, setGeoLoading] = useState(false)

  const [searchQuery, setSearchQuery] = useState('')
  const [searchLoading, setSearchLoading] = useState(false)
  const [searchResults, setSearchResults] = useState<PlaceSearchCandidate[]>([])
  const [mapNotice, setMapNotice] = useState<{ type: 'info' | 'warn'; text: string } | null>(null)

  const clickHandlerRef = useRef<(lat: number, lon: number) => void>(() => {})

  useEffect(() => {
    clickHandlerRef.current = (lat: number, lon: number) => {
      setMapNotice(null)
      const roundedLat = Math.round(lat * 1_000_000) / 1_000_000
      const roundedLon = Math.round(lon * 1_000_000) / 1_000_000
      if (drawMode === 'polygon') {
        onChangePoints([...points, [roundedLat, roundedLon]])
        onChangeAreaSource('polygon')
      } else {
        setGpsAccuracy(null)
        setGpsAnchor(null)
        onChangePinPoint([roundedLat, roundedLon])
        if (points.length === 0) {
          onChangeAreaSource('manual')
        }
      }
    }
  }, [drawMode, points, onChangePoints, onChangePinPoint, onChangeAreaSource])

  // 1. สร้างแผนที่ Leaflet ครั้งแรก
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const map = L.map(containerRef.current, {
      center: SOUTH_THAILAND_CENTER,
      zoom: 7,
      zoomControl: true,
    })

    const layerGroup = L.layerGroup().addTo(map)
    mapRef.current = map
    drawLayerRef.current = layerGroup

    map.on('click', (ev: L.LeafletMouseEvent) => {
      clickHandlerRef.current(ev.latlng.lat, ev.latlng.lng)
    })

    return () => {
      map.remove()
      mapRef.current = null
      tileLayerRef.current = null
      drawLayerRef.current = null
      initialFitDoneRef.current = false
    }
  }, [])

  // 2. สลับภาพพื้นหลัง (ดาวเทียม / ถนน)
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current)
    }
    const cfg = BASEMAP_TILES[basemap]
    const tile = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(map)
    tileLayerRef.current = tile
  }, [basemap])

  // 3. วาดหมุด วงกลมความแม่นยำ GPS และรูปหลายเหลี่ยมลงบนแผนที่ทุกครั้งที่จุดเปลี่ยน
  useEffect(() => {
    const map = mapRef.current
    const group = drawLayerRef.current
    if (!map || !group) return

    group.clearLayers()

    if (gpsAnchor && gpsAccuracy != null && gpsAccuracy > 0) {
      L.circle(gpsAnchor, {
        radius: gpsAccuracy,
        color: '#0284c7',
        weight: 1.5,
        fillColor: '#38bdf8',
        fillOpacity: 0.14,
        interactive: false,
      }).addTo(group)
    }

    if (points.length >= 3) {
      L.polygon(points, {
        color: '#047857',
        weight: 3,
        fillColor: '#10b981',
        fillOpacity: 0.28,
      }).addTo(group)
    } else if (points.length === 2) {
      L.polyline(points, { color: '#047857', weight: 3, dashArray: '6 4' }).addTo(group)
    }

    points.forEach(([lat, lon], idx) => {
      const marker = L.marker([lat, lon], {
        icon: createVertexIcon(idx),
        draggable: true,
      }).addTo(group)
      marker.on('dragend', () => {
        const pos = marker.getLatLng()
        const updated = points.map((pt, i) =>
          i === idx
            ? ([
                Math.round(pos.lat * 1_000_000) / 1_000_000,
                Math.round(pos.lng * 1_000_000) / 1_000_000,
              ] as [number, number])
            : pt,
        )
        onChangePoints(updated)
        onChangeAreaSource('polygon')
      })
    })

    if (pinPoint && points.length < 3) {
      const pinMarker = L.marker(pinPoint, {
        icon: createPlotPinIcon(true),
        draggable: true,
      }).addTo(group)
      pinMarker.on('dragend', () => {
        const pos = pinMarker.getLatLng()
        setGpsAccuracy(null)
        setGpsAnchor(null)
        onChangePinPoint([
          Math.round(pos.lat * 1_000_000) / 1_000_000,
          Math.round(pos.lng * 1_000_000) / 1_000_000,
        ])
      })
    }

    if (!initialFitDoneRef.current) {
      if (points.length >= 2) {
        const bbox = getBboxFromPoints(points)
        if (bbox) {
          map.fitBounds(bbox, { padding: [32, 32], maxZoom: 17 })
          initialFitDoneRef.current = true
        }
      } else if (pinPoint) {
        map.setView(pinPoint, 16)
        initialFitDoneRef.current = true
      }
    }
  }, [points, pinPoint, gpsAnchor, gpsAccuracy, onChangePoints, onChangePinPoint, onChangeAreaSource])

  const liveAreaRai = useMemo(() => {
    if (points.length < 3) return null
    return sqmToRai(calculatePolygonAreaSqm(points))
  }, [points])

  const activeCentroid = useMemo(() => {
    if (points.length > 0) return computeLatLonCentroid(points)
    return pinPoint
  }, [points, pinPoint])

  const inSouthThailand = activeCentroid
    ? isLikelySouthernThailand(activeCentroid[0], activeCentroid[1])
    : true

  const handleUseGps = async () => {
    setMapNotice(null)
    setGpsLoading(true)
    try {
      const pos = await getAccuratePosition({ targetAccuracyMeters: 25, maxWaitMs: 7500 })
      const zoom = pos.accuracyMeters != null && pos.accuracyMeters <= 35 ? 18 : pos.isCoarse ? 14 : 16
      mapRef.current?.setView([pos.lat, pos.lon], zoom)
      setGpsAnchor([pos.lat, pos.lon])
      setGpsAccuracy(pos.accuracyMeters)
      onChangePinPoint([pos.lat, pos.lon])

      if (pos.isCoarse && pos.accuracyMeters != null) {
        setMapNotice({
          type: 'warn',
          text: `พบตำแหน่งจากอุปกรณ์คลาดเคลื่อน ±${pos.accuracyMeters.toLocaleString()} ม. (มักเกิดบนคอมพิวเตอร์/Wi-Fi) กรุณาลากหมุดสีเขียวหรือค้นหาชื่อตำบล/วางพิกัด Google Maps ด้านบนเพื่อเล็งตรงแปลงจริง`,
        })
      } else {
        setMapNotice({
          type: 'info',
          text: `จับตำแหน่ง GPS สำเร็จ${pos.accuracyMeters != null ? ` (คลาดเคลื่อน ±${pos.accuracyMeters} ม.)` : ''} สามารถลากหมุดปรับจุดหรือแตะมุมรอบแปลงได้เลย`,
        })
      }
    } catch (err) {
      setMapNotice({
        type: 'warn',
        text: err instanceof Error ? err.message : 'ไม่สามารถระบุตำแหน่ง GPS ได้ในขณะนี้',
      })
    } finally {
      setGpsLoading(false)
    }
  }

  const handleSearchOrCoords = async () => {
    const q = searchQuery.trim()
    if (!q) return
    setMapNotice(null)
    setSearchResults([])

    // 1. ตรวจว่าเป็นพิกัด Lat, Lon หรือลิงก์ Google Maps หรือไม่
    const coords = parseLatLonInput(q)
    if (coords) {
      setGpsAccuracy(null)
      setGpsAnchor(null)
      onChangePinPoint(coords)
      mapRef.current?.setView(coords, 17)
      setMapNotice({
        type: 'info',
        text: `ไปยังพิกัด ${coords[0].toFixed(5)}, ${coords[1].toFixed(5)} แล้ว (แตะรอบแปลงเพื่อวาดขอบเขตหรือลากหมุดได้เลย)`,
      })
      return
    }

    // 2. ค้นหาชื่อตำบล / อำเภอ / จังหวัดในไทย
    setSearchLoading(true)
    try {
      const results = await searchThaiPlaces(q)
      if (results.length === 0) {
        setMapNotice({
          type: 'warn',
          text: 'ไม่พบสถานที่ที่ค้นหา ลองใส่ชื่ออำเภอ/จังหวัดเพิ่ม หรือวางพิกัดจาก Google Maps (เช่น 8.1632, 99.6815)',
        })
      } else if (results.length === 1) {
        applySearchCandidate(results[0])
      } else {
        setSearchResults(results)
      }
    } catch (err) {
      setMapNotice({
        type: 'warn',
        text: err instanceof Error ? err.message : 'ค้นหาพื้นที่ไม่สำเร็จ',
      })
    } finally {
      setSearchLoading(false)
    }
  }

  const applySearchCandidate = (item: PlaceSearchCandidate) => {
    setSearchResults([])
    setGpsAccuracy(null)
    setGpsAnchor(null)
    onChangePinPoint([item.lat, item.lon])
    mapRef.current?.setView([item.lat, item.lon], 15)
    onAdminAreaDetected?.({
      province: item.province,
      district: item.district,
      subdistrict: item.subdistrict,
    })
    setMapNotice({
      type: 'info',
      text: `เลื่อนแผนที่ไปยังพื้นที่ "${item.subdistrict || item.district || item.province || item.displayName}" แล้ว ลากหมุดหรือแตะวาดขอบเขตแปลงได้เลย`,
    })
  }

  const handleCreateBufferBox = () => {
    setMapNotice(null)
    const center = activeCentroid ?? SOUTH_THAILAND_CENTER
    const parsedRai = Number(manualAreaRai)
    const rai = Number.isFinite(parsedRai) && parsedRai > 0 ? parsedRai : 5
    const poly = createSquarePolygonAroundPoint(center[0], center[1], rai)
    if (!poly) return
    const nextPts = extractLatLonPoints(poly)
    onChangePoints(nextPts)
    onChangePinPoint(center)
    onChangeAreaSource('point_buffer')
    const bbox = getBboxFromPoints(nextPts)
    if (bbox) {
      mapRef.current?.fitBounds(bbox, { padding: [36, 36], maxZoom: 17 })
    }
    setMapNotice({
      type: 'info',
      text: `สร้างกรอบแปลงเบื้องต้น ${rai.toFixed(2)} ไร่แล้ว (สามารถลากจุดมุม 1–4 เพื่อปรับให้ตรงแปลงจริงได้)`,
    })
  }

  const handleFetchAdminName = async () => {
    if (!activeCentroid) {
      setMapNotice({ type: 'warn', text: 'กรุณาปักหมุดหรือวาดจุดบนแผนที่ก่อนดึงชื่อพื้นที่' })
      return
    }
    setGeoLoading(true)
    setMapNotice(null)
    const res = await reverseGeocodeLocation(activeCentroid[0], activeCentroid[1], gpsAccuracy)
    setGeoLoading(false)
    if (!res.ok) {
      setMapNotice({ type: 'warn', text: res.errorMessage })
      return
    }
    onAdminAreaDetected?.({
      province: res.details.province,
      district: res.details.district,
      subdistrict: res.details.subdistrict,
    })
    setMapNotice({ type: 'info', text: 'ดึงชื่อตำบล/อำเภอ/จังหวัดจากพิกัดแล้ว' })
  }

  return (
    <div className="space-y-3 rounded-3xl border border-stone-200 bg-stone-50/70 p-3.5 dark:border-stone-800 dark:bg-stone-950/60">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
            แผนที่และขอบเขตแปลง (GIS Polygon)
          </h3>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            ค้นหาชื่อตำบล วางพิกัดจาก Google Maps หรือใช้ GPS แล้วลากหมุด/แตะมุมแปลงบนภาพดาวเทียม
          </p>
        </div>

        {/* สลับดาวเทียม / แผนที่ถนน */}
        <div className="flex rounded-xl border border-stone-200 bg-white p-0.5 dark:border-stone-700 dark:bg-stone-900">
          {(['satellite', 'street'] as const).map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => setBasemap(kind)}
              className={[
                'inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold',
                basemap === kind
                  ? 'bg-emerald-700 text-white'
                  : 'text-stone-600 dark:text-stone-300',
              ].join(' ')}
            >
              <Layers className="h-3.5 w-3.5" />
              {BASEMAP_TILES[kind].label}
            </button>
          ))}
        </div>
      </div>

      {/* ช่องค้นหาพื้นที่หรือวางพิกัด Lat, Lon */}
      <div className="space-y-1.5">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  void handleSearchOrCoords()
                }
              }}
              placeholder="ค้นหาตำบล/อำเภอ หรือวางพิกัด/ลิงก์ Google Maps (เช่น 8.1523, 99.6512)"
              className="min-h-[42px] w-full rounded-xl border border-stone-300 bg-white pr-3 pl-9 text-xs text-stone-900 outline-none focus:border-emerald-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
            />
          </div>
          <button
            type="button"
            onClick={() => void handleSearchOrCoords()}
            disabled={searchLoading || !searchQuery.trim()}
            className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl bg-stone-800 px-3.5 text-xs font-semibold text-white hover:bg-stone-900 disabled:opacity-50 dark:bg-emerald-700 dark:hover:bg-emerald-800"
          >
            {searchLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
            ค้นหา / ไปพิกัด
          </button>
        </div>

        {searchResults.length > 0 && (
          <div className="rounded-2xl border border-stone-200 bg-white p-1.5 shadow-sm dark:border-stone-700 dark:bg-stone-900">
            {searchResults.map((item, idx) => (
              <button
                key={`${item.lat}-${item.lon}-${idx}`}
                type="button"
                onClick={() => applySearchCandidate(item)}
                className="flex w-full items-start gap-2 rounded-xl px-3 py-2 text-left text-xs text-stone-800 hover:bg-emerald-50 dark:text-stone-200 dark:hover:bg-emerald-950/40"
              >
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                <span className="line-clamp-2">{item.displayName}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* แถบโหมดวาด + ปุ่ม GPS + ปุ่มจัดการ */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setDrawMode('polygon')}
          className={[
            'inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold',
            drawMode === 'polygon'
              ? 'bg-emerald-700 text-white'
              : 'border border-stone-200 bg-white text-stone-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200',
          ].join(' ')}
        >
          <Compass className="h-3.5 w-3.5" />
          วาดขอบเขต ({points.length} จุด)
        </button>

        <button
          type="button"
          onClick={() => setDrawMode('pin')}
          className={[
            'inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold',
            drawMode === 'pin'
              ? 'bg-emerald-700 text-white'
              : 'border border-stone-200 bg-white text-stone-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200',
          ].join(' ')}
        >
          <MapPin className="h-3.5 w-3.5" />
          ปัก/ลากหมุดจุด
        </button>

        <button
          type="button"
          onClick={() => void handleUseGps()}
          disabled={gpsLoading}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-60 dark:border-emerald-800 dark:bg-stone-900 dark:text-emerald-300"
        >
          {gpsLoading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Crosshair className="h-3.5 w-3.5" />
          )}
          {gpsLoading ? 'กำลังจับ GPS แม่นยำสูง...' : 'ตำแหน่ง GPS ฉัน'}
        </button>

        {points.length > 0 && (
          <button
            type="button"
            onClick={() => onChangePoints(points.slice(0, -1))}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            ย้อน 1 จุด
          </button>
        )}

        {(points.length > 0 || pinPoint) && (
          <button
            type="button"
            onClick={() => {
              onChangePoints([])
              onChangePinPoint(null)
              setGpsAnchor(null)
              setGpsAccuracy(null)
              onChangeAreaSource('manual')
              setMapNotice(null)
            }}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            ล้างพิกัด
          </button>
        )}
      </div>

      {/* ตัวแผนที่ Leaflet */}
      <div
        ref={containerRef}
        className="z-0 h-[320px] w-full overflow-hidden rounded-2xl border border-stone-300 sm:h-[380px] dark:border-stone-700"
        aria-label="แผนที่สำหรับกำหนดขอบเขตแปลงเกษตร"
      />

      {/* ตัวช่วยสร้างขอบเขตจากหมุด + ไร่ สำหรับมือถือ */}
      {activeCentroid && points.length < 3 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3 text-xs dark:border-emerald-900/60 dark:bg-emerald-950/30">
          <span className="text-emerald-900 dark:text-emerald-200">
            ต้องการสร้างกรอบสี่เหลี่ยมจากพิกัดที่ปักหมุดตามขนาดพื้นที่ ({manualAreaRai || '5'} ไร่) แล้วค่อยลากจุดมุมปรับให้ตรงแปลงจริงหรือไม่?
          </span>
          <button
            type="button"
            onClick={handleCreateBufferBox}
            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            <Square className="h-3.5 w-3.5" />
            สร้างกรอบแปลงอัตโนมัติ
          </button>
        </div>
      )}

      {/* สรุปพิกัด พื้นที่ ความแม่นยำ และปุ่มดึงชื่อจังหวัด/อำเภอ */}
      <div className="grid grid-cols-1 gap-2 rounded-2xl border border-stone-200 bg-white p-3 text-xs sm:grid-cols-3 dark:border-stone-800 dark:bg-stone-900">
        <div>
          <span className="text-stone-500 dark:text-stone-400">พื้นที่คำนวณจากขอบเขต</span>
          <p className="mt-0.5 font-bold text-emerald-700 dark:text-emerald-400">
            {liveAreaRai != null
              ? `${formatThaiRaiText(liveAreaRai)}${areaSource === 'point_buffer' ? ' (ประมาณการ)' : ''}`
              : 'ยังไม่ได้วาดครบ 3 จุด'}
          </p>
        </div>
        <div>
          <span className="text-stone-500 dark:text-stone-400">
            พิกัดกลางแปลง {gpsAccuracy != null ? `(±${gpsAccuracy.toLocaleString()} ม.)` : ''}
          </span>
          <p className="mt-0.5 font-mono font-semibold text-stone-800 dark:text-stone-200">
            {activeCentroid
              ? `${activeCentroid[0].toFixed(5)}, ${activeCentroid[1].toFixed(5)}`
              : 'ยังไม่กำหนดพิกัด'}
          </p>
        </div>
        <div className="flex items-center sm:justify-end">
          <button
            type="button"
            onClick={() => void handleFetchAdminName()}
            disabled={!activeCentroid || geoLoading}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-semibold text-stone-800 hover:bg-stone-100 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-200"
          >
            {geoLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <MapPin className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
            )}
            ดึงชื่อตำบล/อำเภอ/จังหวัด
          </button>
        </div>
      </div>

      {activeCentroid && !inSouthThailand && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          หมายเหตุ: พิกัดนี้อยู่นอกเขตภูมิภาคภาคใต้ (พื้นที่นำร่องยางพารา) แต่คุณยังสามารถบันทึกแปลงได้ตามปกติ
        </p>
      )}

      {mapNotice && (
        <p
          className={[
            'rounded-xl px-3 py-2 text-xs font-medium',
            mapNotice.type === 'warn'
              ? 'bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200'
              : 'bg-blue-50 text-blue-900 dark:bg-blue-950/40 dark:text-blue-200',
          ].join(' ')}
        >
          {mapNotice.text}
        </p>
      )}
    </div>
  )
}
