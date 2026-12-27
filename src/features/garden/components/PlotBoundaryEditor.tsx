import L from 'leaflet'
import {
  Compass,
  Crosshair,
  FileUp,
  Layers,
  Loader2,
  MapPin,
  Navigation,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import {
  calculatePolygonAreaSqm,
  computeLatLonCentroid,
  createSquarePolygonAroundPoint,
  extractLatLonPoints,
  formatThaiRaiText,
  getBboxFromPoints,
  isLikelySouthernThailand,
  SOUTH_THAILAND_CENTER,
  SOUTH_THAILAND_SAMPLE_PLOTS,
  sqmToRai,
  type SamplePlotPreset,
} from '../../../lib/geo'
import {
  getAccuratePosition,
  mapGeolocationErrorMessage,
  parseBoundaryImport,
  parseLatLonInput,
  searchThaiPlaces,
  type PlaceSearchCandidate,
} from '../../../lib/geolocation'
import {
  BASEMAP_TILES,
  createBasemapLayers,
  createLiveGpsIcon,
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
  onSamplePresetApplied?: (preset: SamplePlotPreset) => void
}

type DrawMode = 'crosshair' | 'polygon' | 'pin'

// เครื่องมือกำหนดขอบเขตแปลงเกษตรความละเอียดสูง:
// 1. แผนที่ดาวเทียมซ้อนชื่อถนน/สถานที่ (Hybrid Labels)
// 2. เป้าเล็งกลางจอ (+) สำหรับซูมเล็งมุมแปลงบนมือถือ/คอม
// 3. โหมดเดินถือมือถือปักมุมจาก GPS จริงแบบติดตามตำแหน่งสด
// 4. นำเข้าไฟล์ .kml (เช่น LING) / .geojson / วางพิกัดหลายมุมจาก Google Maps
export function PlotBoundaryEditor({
  points,
  onChangePoints,
  pinPoint,
  onChangePinPoint,
  areaSource,
  onChangeAreaSource,
  manualAreaRai,
  onAdminAreaDetected,
  onSamplePresetApplied,
}: PlotBoundaryEditorProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const tileLayersRef = useRef<L.TileLayer[]>([])
  const drawLayerRef = useRef<L.LayerGroup | null>(null)
  const liveLayerRef = useRef<L.LayerGroup | null>(null)
  const liveWatchIdRef = useRef<number | null>(null)
  const initialFitDoneRef = useRef(false)

  const [basemap, setBasemap] = useState<BasemapKind>('satellite')
  const [showLabels, setShowLabels] = useState(true)
  const [drawMode, setDrawMode] = useState<DrawMode>('crosshair')
  const [mapCenter, setMapCenter] = useState<[number, number]>(SOUTH_THAILAND_CENTER)

  const [gpsLoading, setGpsLoading] = useState(false)
  const [liveTracking, setLiveTracking] = useState(false)
  const [livePos, setLivePos] = useState<[number, number] | null>(null)
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null)
  const [gpsAnchor, setGpsAnchor] = useState<[number, number] | null>(null)

  const [geoLoading, setGeoLoading] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchLoading, setSearchLoading] = useState(false)
  const [searchResults, setSearchResults] = useState<PlaceSearchCandidate[]>([])

  const [showImportBox, setShowImportBox] = useState(false)
  const [showPresetBox, setShowPresetBox] = useState(false)
  const [importText, setImportText] = useState('')
  const [mapNotice, setMapNotice] = useState<{ type: 'info' | 'warn'; text: string } | null>(null)

  // ปิดกล่องนำเข้า / ตัวอย่างสวนด้วยปุ่ม Escape (ไม่ค้างซ้อน)
  useEffect(() => {
    if (!showImportBox && !showPresetBox) return
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowImportBox(false)
        setShowPresetBox(false)
      }
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [showImportBox, showPresetBox])

  const clickHandlerRef = useRef<(lat: number, lon: number) => void>(() => {})

  useEffect(() => {
    clickHandlerRef.current = (lat: number, lon: number) => {
      if (drawMode === 'crosshair') return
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

  // 1. สร้างแผนที่ Leaflet ครั้งแรก + ติดตามจุดศูนย์กลางแผนที่
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const map = L.map(containerRef.current, {
      center: SOUTH_THAILAND_CENTER,
      zoom: 7,
      zoomControl: true,
    })

    const drawGroup = L.layerGroup().addTo(map)
    const liveGroup = L.layerGroup().addTo(map)
    mapRef.current = map
    drawLayerRef.current = drawGroup
    liveLayerRef.current = liveGroup

    const updateCenter = () => {
      const c = map.getCenter()
      setMapCenter([
        Math.round(c.lat * 1_000_000) / 1_000_000,
        Math.round(c.lng * 1_000_000) / 1_000_000,
      ])
    }

    map.on('move', updateCenter)
    map.on('moveend', updateCenter)
    map.on('click', (ev: L.LeafletMouseEvent) => {
      clickHandlerRef.current(ev.latlng.lat, ev.latlng.lng)
    })

    return () => {
      if (liveWatchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(liveWatchIdRef.current)
        liveWatchIdRef.current = null
      }
      map.remove()
      mapRef.current = null
      tileLayersRef.current = []
      drawLayerRef.current = null
      liveLayerRef.current = null
      initialFitDoneRef.current = false
    }
  }, [])

  // 2. สลับภาพพื้นหลัง (ดาวเทียม + Hybrid Labels / ถนน)
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    tileLayersRef.current.forEach((layer) => map.removeLayer(layer))
    tileLayersRef.current = createBasemapLayers(map, basemap, showLabels)
  }, [basemap, showLabels])

  // 3. วาดขอบเขต Polygon และหมุดหลัก
  useEffect(() => {
    const map = mapRef.current
    const group = drawLayerRef.current
    if (!map || !group) return

    group.clearLayers()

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
          map.fitBounds(bbox, { padding: [32, 32], maxZoom: 18 })
          initialFitDoneRef.current = true
        }
      } else if (pinPoint) {
        map.setView(pinPoint, 17)
        initialFitDoneRef.current = true
      }
    }
  }, [points, pinPoint, onChangePoints, onChangePinPoint, onChangeAreaSource])

  // 4. วาดจุด GPS สดและรัศมีความแม่นยำแยกชั้น
  useEffect(() => {
    const group = liveLayerRef.current
    if (!group) return
    group.clearLayers()

    const dotCoords = livePos ?? gpsAnchor
    if (!dotCoords) return

    if (gpsAccuracy != null && gpsAccuracy > 0) {
      L.circle(dotCoords, {
        radius: gpsAccuracy,
        color: '#0284c7',
        weight: 1.5,
        fillColor: '#38bdf8',
        fillOpacity: 0.14,
        interactive: false,
      }).addTo(group)
    }
    L.marker(dotCoords, {
      icon: createLiveGpsIcon(),
      interactive: false,
    }).addTo(group)
  }, [livePos, gpsAnchor, gpsAccuracy])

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

  const toggleLiveTracking = () => {
    setMapNotice(null)
    if (liveTracking) {
      if (liveWatchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(liveWatchIdRef.current)
        liveWatchIdRef.current = null
      }
      setLiveTracking(false)
      return
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setMapNotice({ type: 'warn', text: 'อุปกรณ์หรือเบราว์เซอร์นี้ไม่รองรับการติดตาม GPS' })
      return
    }

    setLiveTracking(true)
    let centeredOnce = false
    liveWatchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = Math.round(pos.coords.latitude * 1_000_000) / 1_000_000
        const lon = Math.round(pos.coords.longitude * 1_000_000) / 1_000_000
        const acc = typeof pos.coords.accuracy === 'number' ? Math.round(pos.coords.accuracy) : null
        setLivePos([lat, lon])
        setGpsAnchor([lat, lon])
        setGpsAccuracy(acc)
        if (!centeredOnce) {
          centeredOnce = true
          mapRef.current?.setView([lat, lon], acc != null && acc <= 35 ? 19 : 16)
        }
      },
      (err) => {
        setMapNotice({ type: 'warn', text: mapGeolocationErrorMessage(err.code) })
        if (err.code === 1) {
          setLiveTracking(false)
          if (liveWatchIdRef.current !== null) {
            navigator.geolocation.clearWatch(liveWatchIdRef.current)
            liveWatchIdRef.current = null
          }
        }
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 },
    )
  }

  const handleUseGpsOnce = async () => {
    setMapNotice(null)
    setGpsLoading(true)
    try {
      const pos = await getAccuratePosition({ targetAccuracyMeters: 20, maxWaitMs: 7500 })
      const zoom = pos.accuracyMeters != null && pos.accuracyMeters <= 35 ? 19 : pos.isCoarse ? 14 : 17
      mapRef.current?.setView([pos.lat, pos.lon], zoom)
      setGpsAnchor([pos.lat, pos.lon])
      setLivePos([pos.lat, pos.lon])
      setGpsAccuracy(pos.accuracyMeters)
      onChangePinPoint([pos.lat, pos.lon])

      if (pos.isCoarse && pos.accuracyMeters != null) {
        setMapNotice({
          type: 'warn',
          text: `พบตำแหน่งจาก Wi-Fi/IP คลาดเคลื่อน ±${pos.accuracyMeters.toLocaleString()} ม. แนะนำเปิดโหมด "เป้าเล็ง (+)" แล้วเลื่อนภาพดาวเทียม (หรือวางพิกัด Google Maps) ไปทาบสวนยางจริง`,
        })
      } else {
        setMapNotice({
          type: 'info',
          text: `จับตำแหน่ง GPS สำเร็จ${pos.accuracyMeters != null ? ` (±${pos.accuracyMeters} ม.)` : ''} สามารถซูมและปักมุมแปลงต่อได้ทันที`,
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

  const handleDropVertexAtCrosshair = () => {
    setMapNotice(null)
    onChangePoints([...points, mapCenter])
    onChangeAreaSource('polygon')
  }

  const handleDropPinAtCrosshair = () => {
    setMapNotice(null)
    setGpsAccuracy(null)
    setGpsAnchor(null)
    onChangePinPoint(mapCenter)
    if (points.length === 0) onChangeAreaSource('manual')
  }

  const handleDropVertexAtLiveGps = () => {
    if (!livePos) {
      setMapNotice({ type: 'warn', text: 'กำลังรอสัญญาณ GPS โปรดรอสักครู่ให้ขึ้นจุดสีน้ำเงินก่อนปักมุม' })
      return
    }
    setMapNotice(null)
    onChangePoints([...points, livePos])
    onChangeAreaSource('polygon')
    mapRef.current?.panTo(livePos)
  }

  const handleSearchOrCoords = async () => {
    const q = searchQuery.trim()
    if (!q) return
    setMapNotice(null)
    setSearchResults([])

    const coords = parseLatLonInput(q)
    if (coords) {
      setGpsAccuracy(null)
      setGpsAnchor(null)
      onChangePinPoint(coords)
      mapRef.current?.setView(coords, 18)
      setMapNotice({
        type: 'info',
        text: `ไปยังพิกัด ${coords[0].toFixed(5)}, ${coords[1].toFixed(5)} แล้ว (ซูมระดับแปลงพร้อมปักมุมได้เลย)`,
      })
      return
    }

    setSearchLoading(true)
    try {
      const results = await searchThaiPlaces(q)
      if (results.length === 0) {
        setMapNotice({
          type: 'warn',
          text: 'ไม่พบสถานที่ที่ค้นหา ลองพิมพ์อำเภอ/จังหวัดเพิ่ม หรือวางพิกัดจาก Google Maps (เช่น 8.1632, 99.6815)',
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
    mapRef.current?.setView([item.lat, item.lon], 16)
    onAdminAreaDetected?.({
      province: item.province,
      district: item.district,
      subdistrict: item.subdistrict,
    })
    setMapNotice({
      type: 'info',
      text: `เลื่อนไปที่ "${item.subdistrict || item.district || item.province || item.displayName}" แล้ว เลื่อนเป้า (+) ตามแนวถนนสีขาวไปหาสวนจริงได้เลย`,
    })
  }

  const applyImportedBoundary = (rawText: string) => {
    setMapNotice(null)
    const { points: importedPts, sourceFormat } = parseBoundaryImport(rawText)
    if (importedPts.length === 0) {
      setMapNotice({
        type: 'warn',
        text: 'ไม่พบพิกัดที่ถูกต้อง กรุณาวางพิกัด Lat, Lon บรรทัดละจุด หรือไฟล์ .kml / .geojson',
      })
      return
    }

    if (importedPts.length === 1) {
      onChangePinPoint(importedPts[0])
      mapRef.current?.setView(importedPts[0], 18)
      setShowImportBox(false)
      setMapNotice({ type: 'info', text: 'นำเข้าจุดพิกัดจากข้อความเรียบร้อยแล้ว' })
      return
    }

    onChangePoints(importedPts)
    onChangeAreaSource('polygon')
    const center = computeLatLonCentroid(importedPts)
    if (center) onChangePinPoint(center)
    const bbox = getBboxFromPoints(importedPts)
    if (bbox) {
      mapRef.current?.fitBounds(bbox, { padding: [36, 36], maxZoom: 18 })
    }
    setShowImportBox(false)
    const formatLabel =
      sourceFormat === 'kml' ? 'KML' : sourceFormat === 'geojson' ? 'GeoJSON' : 'รายการพิกัด'
    setMapNotice({
      type: 'info',
      text: `นำเข้าขอบเขตแปลงจาก ${formatLabel} สำเร็จ (${importedPts.length} จุดมุม)`,
    })
  }

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const text = await file.text()
    setImportText(text)
    applyImportedBoundary(text)
  }

  const handleCreateBufferBox = () => {
    setMapNotice(null)
    const center = activeCentroid ?? mapCenter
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
      mapRef.current?.fitBounds(bbox, { padding: [36, 36], maxZoom: 18 })
    }
    setMapNotice({
      type: 'info',
      text: `สร้างกรอบแปลงเบื้องต้น ${rai.toFixed(2)} ไร่แล้ว (สามารถลากจุดมุม 1–4 ปรับให้ตรงแนวต้นยางจริงได้)`,
    })
  }

  const handleApplySamplePreset = (preset: SamplePlotPreset) => {
    setMapNotice(null)
    setGpsAccuracy(null)
    setGpsAnchor(null)
    const poly = createSquarePolygonAroundPoint(preset.lat, preset.lon, preset.sampleAreaRai)
    const nextPts = poly ? extractLatLonPoints(poly) : []
    if (nextPts.length >= 3) {
      onChangePoints(nextPts)
      onChangeAreaSource('point_buffer')
    }
    onChangePinPoint([preset.lat, preset.lon])
    const bbox = getBboxFromPoints(nextPts)
    if (bbox) {
      mapRef.current?.fitBounds(bbox, { padding: [36, 36], maxZoom: 17 })
    } else {
      mapRef.current?.setView([preset.lat, preset.lon], 17)
    }
    onAdminAreaDetected?.({
      province: preset.province,
      district: preset.district,
      subdistrict: preset.subdistrict,
    })
    onSamplePresetApplied?.(preset)
    setShowPresetBox(false)
    setMapNotice({
      type: 'info',
      text: `โหลดพิกัดตัวอย่างรอบ "${preset.shortLabel}" (${preset.sampleAreaRai} ไร่จำลอง) แล้ว — เลื่อน/ลากมุม 1–4 บนภาพดาวเทียมเพื่อปรับให้ตรงแปลงที่ต้องการได้เลย`,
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
            กำหนดตำแหน่งและขอบเขตแปลงความละเอียดสูง (GIS)
          </h3>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            เลื่อนเป้า (+) ทับแนวสวนบนภาพดาวเทียม เดินปัก GPS จากมือถือ หรือนำเข้าไฟล์จากแอปวัดที่ดิน (.kml/.geojson)
          </p>
        </div>

        {/* สลับดาวเทียม / ถนน + ปุ่มเปิดปิดชื่อถนน */}
        <div className="flex flex-wrap items-center gap-1.5">
          {basemap === 'satellite' && (
            <button
              type="button"
              onClick={() => setShowLabels((v) => !v)}
              className={[
                'min-h-9 rounded-xl border px-2.5 text-xs font-semibold',
                showLabels
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'border-stone-200 bg-white text-stone-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300',
              ].join(' ')}
            >
              {showLabels ? 'ซ่อนชื่อถนน/หมู่บ้าน' : 'แสดงชื่อถนน/หมู่บ้าน'}
            </button>
          )}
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
              placeholder="ค้นหาตำบล/หมู่บ้าน/วัด หรือวางพิกัด/ลิงก์ Google Maps (เช่น 8.1523, 99.6512)"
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

      {/* แถบโหมดปักหมุด + GPS + นำเข้าไฟล์ */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setDrawMode('crosshair')}
          className={[
            'inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold',
            drawMode === 'crosshair'
              ? 'bg-emerald-700 text-white'
              : 'border border-stone-200 bg-white text-stone-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200',
          ].join(' ')}
        >
          <Crosshair className="h-3.5 w-3.5" />
          เป้าเล็ง (+) แม่นยำสูง
        </button>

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
          แตะจุดมุม ({points.length})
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
          onClick={() => void handleUseGpsOnce()}
          disabled={gpsLoading}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-60 dark:border-emerald-800 dark:bg-stone-900 dark:text-emerald-300"
        >
          {gpsLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Navigation className="h-3.5 w-3.5" />}
          {gpsLoading ? 'กำลังจับ GPS...' : 'ดึง GPS ฉัน'}
        </button>

        <button
          type="button"
          onClick={toggleLiveTracking}
          className={[
            'inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold',
            liveTracking
              ? 'border-sky-600 bg-sky-600 text-white'
              : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200',
          ].join(' ')}
        >
          <Navigation className={['h-3.5 w-3.5', liveTracking ? 'animate-pulse' : ''].join(' ')} />
          {liveTracking ? 'กำลังติดตามตัว (เดินปัก)' : 'เดินปัก GPS มือถือ'}
        </button>

        <button
          type="button"
          onClick={() => {
            setShowImportBox((v) => !v)
            setShowPresetBox(false)
          }}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
        >
          <FileUp className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
          นำเข้า KML / GeoJSON / พิกัด
        </button>

        <button
          type="button"
          onClick={() => {
            setShowPresetBox((v) => !v)
            setShowImportBox(false)
          }}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/70 px-3 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-800/70 dark:bg-amber-950/30 dark:text-amber-200"
        >
          <Sparkles className="h-3.5 w-3.5" />
          ใช้สวนตัวอย่างภาคใต้
        </button>
      </div>

      {/* ตัวเลือกสวนตัวอย่างภาคใต้ (อ้างอิงพิกัดจริงสำหรับทดสอบระบบ) */}
      {showPresetBox && (
        <div className="space-y-2.5 rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs dark:border-amber-900/60 dark:bg-amber-950/30">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-bold text-stone-900 dark:text-stone-100">
                เลือกพื้นที่สวนตัวอย่างในภาคใต้ (สำหรับทดลองส่องภาพดาวเทียมและวิเคราะห์ GeoAI)
              </p>
              <p className="text-[11px] text-stone-600 dark:text-stone-400">
                ระบบจะสร้างกรอบจำลองรอบจุดอ้างอิง แล้วคุณสามารถลากมุม 1–4 หรือใช้เป้า (+) ปรับตามแปลงต้นยางจริงได้
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPresetBox(false)}
              className="rounded-lg px-2 py-1 text-[11px] font-semibold text-stone-500 hover:bg-white/80 dark:text-stone-300"
            >
              ปิด
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {SOUTH_THAILAND_SAMPLE_PLOTS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleApplySamplePreset(preset)}
                className="flex flex-col justify-between rounded-xl border border-amber-200 bg-white p-2.5 text-left transition-colors hover:border-emerald-500 hover:bg-emerald-50/50 dark:border-stone-700 dark:bg-stone-900 dark:hover:border-emerald-500"
              >
                <div>
                  <p className="font-bold text-stone-900 dark:text-stone-100">
                    {preset.shortLabel}
                  </p>
                  <p className="mt-0.5 text-[11px] text-stone-500 dark:text-stone-400">
                    ต.{preset.subdistrict} อ.{preset.district} จ.{preset.province}
                  </p>
                </div>
                <p className="mt-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  โหลดกรอบ ~{preset.sampleAreaRai} ไร่ →
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* กล่องนำเข้าไฟล์ KML / GeoJSON / พิกัดหลายมุม */}
      {showImportBox && (
        <div className="space-y-2.5 rounded-2xl border border-emerald-200 bg-white p-3.5 text-xs dark:border-emerald-900/60 dark:bg-stone-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-stone-900 dark:text-stone-100">
              นำเข้าขอบเขตแปลงจากแอปวัดที่ดิน (.kml, .geojson) หรือวางพิกัดหลายมุม
            </span>
            <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800">
              <FileUp className="h-3.5 w-3.5" />
              เลือกไฟล์ .kml / .geojson
              <input
                type="file"
                accept=".kml,.geojson,.json,.txt"
                onChange={(e) => void handleImportFile(e)}
                className="sr-only"
              />
            </label>
          </div>
          <textarea
            rows={3}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={'วางพิกัดบรรทัดละ 1 มุม เช่น:\n8.15210, 99.65100\n8.15210, 99.65280\n8.15080, 99.65280\n8.15080, 99.65100\nหรือวางข้อความ JSON / KML ที่นี่'}
            className="w-full rounded-xl border border-stone-300 bg-stone-50 p-2.5 font-mono text-[11px] text-stone-900 outline-none focus:border-emerald-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!importText.trim()}
              onClick={() => applyImportedBoundary(importText)}
              className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-stone-900 px-3.5 font-semibold text-white disabled:opacity-50 dark:bg-emerald-700"
            >
              นำเข้าขอบเขตลงแผนที่
            </button>
            <button
              type="button"
              onClick={() => setShowImportBox(false)}
              className="inline-flex min-h-9 items-center rounded-xl border border-stone-200 px-3 font-semibold text-stone-600 dark:border-stone-700 dark:text-stone-300"
            >
              ปิด
            </button>
          </div>
        </div>
      )}

      {/* ตัวแผนที่ Leaflet + เป้าเล็ง (+) ตรงกลางจอ */}
      <div className="relative overflow-hidden rounded-2xl border border-stone-300 dark:border-stone-700">
        <div
          ref={containerRef}
          className="z-0 h-[340px] w-full sm:h-[400px]"
          aria-label="แผนที่สำหรับกำหนดขอบเขตแปลงเกษตร"
        />

        {drawMode === 'crosshair' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[460] flex items-center justify-center"
          >
            <div className="relative flex h-11 w-11 items-center justify-center">
              <span className="absolute h-10 w-0.5 bg-white shadow-[0_0_4px_rgba(0,0,0,0.9)]" />
              <span className="absolute h-0.5 w-10 bg-white shadow-[0_0_4px_rgba(0,0,0,0.9)]" />
              <span className="h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-600 shadow-md" />
            </div>
          </div>
        )}

        {/* แถบพิกัดเป้ากลางจอ */}
        <div className="pointer-events-none absolute top-2.5 right-2.5 z-[460] rounded-xl bg-stone-950/75 px-2.5 py-1 font-mono text-[11px] font-semibold text-white backdrop-blur-sm">
          เป้ากลาง: {mapCenter[0].toFixed(5)}, {mapCenter[1].toFixed(5)}
        </div>
      </div>

      {/* ปุ่มสั่งการใต้แผนที่ตามโหมดความแม่นยำ */}
      <div className="flex flex-wrap items-center gap-2">
        {drawMode === 'crosshair' && (
          <>
            <button
              type="button"
              onClick={handleDropVertexAtCrosshair}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-emerald-700 px-4 text-xs font-bold text-white shadow-sm hover:bg-emerald-800"
            >
              <Plus className="h-4 w-4" />
              ปักจุดมุม #{points.length + 1} ที่เป้า (+)
            </button>
            <button
              type="button"
              onClick={handleDropPinAtCrosshair}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-emerald-300 bg-white px-3.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 dark:border-emerald-800 dark:bg-stone-900 dark:text-emerald-300"
            >
              <MapPin className="h-4 w-4" />
              วางหมุดหลักที่เป้า (+)
            </button>
          </>
        )}

        {liveTracking && (
          <button
            type="button"
            onClick={handleDropVertexAtLiveGps}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-sky-600 px-4 text-xs font-bold text-white shadow-sm hover:bg-sky-700"
          >
            <Navigation className="h-4 w-4" />
            ปักมุมจากตำแหน่ง GPS ตัวฉัน {gpsAccuracy != null ? `(±${gpsAccuracy} ม.)` : ''}
          </button>
        )}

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
              setLivePos(null)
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

      {/* ตัวช่วยสร้างขอบเขตจากหมุด + ไร่ */}
      {activeCentroid && points.length < 3 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3 text-xs dark:border-emerald-900/60 dark:bg-emerald-950/30">
          <span className="text-emerald-900 dark:text-emerald-200">
            ต้องการสร้างกรอบสี่เหลี่ยมจากหมุดตามขนาดพื้นที่ ({manualAreaRai || '5'} ไร่) แล้วค่อยลากจุดมุมปรับให้ตรงแปลงจริงหรือไม่?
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
              : `ยังวาดไม่ครบ 3 จุด (${points.length}/3)`}
          </p>
        </div>
        <div>
          <span className="text-stone-500 dark:text-stone-400">
            พิกัดกลางแปลง {gpsAccuracy != null ? `(GPS ±${gpsAccuracy.toLocaleString()} ม.)` : ''}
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
