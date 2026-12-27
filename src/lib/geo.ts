import type { GeoJsonPolygon } from '../types/db'

export const SQM_PER_RAI = 1600
export const EARTH_RADIUS_M = 6378137
export const SOUTH_THAILAND_CENTER: [number, number] = [8.15, 99.65]

export interface SamplePlotPreset {
  id: string
  name: string
  shortLabel: string
  province: string
  district: string
  subdistrict: string
  lat: number
  lon: number
  sampleAreaRai: number
  note: string
}

// พิกัดอ้างอิงศูนย์วิจัย/หน่วยงานยางพาราในภาคใต้ สำหรับทดสอบแผนที่และกรอบแปลงเบื้องต้น
export const SOUTH_THAILAND_SAMPLE_PLOTS: SamplePlotPreset[] = [
  {
    id: 'surat-thachana',
    name: 'แปลงตัวอย่าง อ.ท่าชนะ (ศูนย์วิจัยยางสุราษฎร์ฯ)',
    shortLabel: 'ท่าชนะ (สุราษฎร์ฯ)',
    province: 'สุราษฎร์ธานี',
    district: 'ท่าชนะ',
    subdistrict: 'คันธุลี',
    lat: 9.3291,
    lon: 99.01,
    sampleAreaRai: 6,
    note: 'แปลงสาธิตโซนสวนยางภาคใต้ตอนบน เห็นแนวต้นยางจากดาวเทียมชัด',
  },
  {
    id: 'nakhon-chawang',
    name: 'แปลงตัวอย่าง อ.ฉวาง (ใกล้ กยท. ฉวาง)',
    shortLabel: 'ฉวาง (นครศรีฯ)',
    province: 'นครศรีธรรมราช',
    district: 'ฉวาง',
    subdistrict: 'ไสหร้า',
    lat: 8.426103,
    lon: 99.518333,
    sampleAreaRai: 5,
    note: 'พื้นที่ปลูกยางพารา–สวนผลไม้ ลุ่มน้ำตาปีตอนกลาง',
  },
  {
    id: 'songkhla-khohong',
    name: 'แปลงตัวอย่าง อ.หาดใหญ่ (ศูนย์วิจัยยางสงขลา)',
    shortLabel: 'คอหงส์ (สงขลา)',
    province: 'สงขลา',
    district: 'หาดใหญ่',
    subdistrict: 'คอหงส์',
    lat: 7.01664,
    lon: 100.50544,
    sampleAreaRai: 4,
    note: 'แปลงทดลองยางพาราภาคใต้ตอนล่าง ติดเขตเมืองหาดใหญ่',
  },
]

const SOUTH_THAILAND_BOUNDS = {
  minLat: 5.5,
  maxLat: 11.2,
  minLon: 97.4,
  maxLon: 102.3,
}

const DEG_TO_RAD = Math.PI / 180

export function isLikelySouthernThailand(lat: number, lon: number): boolean {
  return (
    lat >= SOUTH_THAILAND_BOUNDS.minLat &&
    lat <= SOUTH_THAILAND_BOUNDS.maxLat &&
    lon >= SOUTH_THAILAND_BOUNDS.minLon &&
    lon <= SOUTH_THAILAND_BOUNDS.maxLon
  )
}

/**
 * คำนวณพื้นที่รูปหลายเหลี่ยมบนทรงกลมโลก WGS84 (ตารางเมตร)
 * pointsLatLon: [lat, lon][] อย่างน้อย 3 จุด
 */
export function calculatePolygonAreaSqm(pointsLatLon: Array<[number, number]>): number {
  if (pointsLatLon.length < 3) return 0

  let total = 0
  const len = pointsLatLon.length
  for (let i = 0; i < len; i += 1) {
    const [lat1, lon1] = pointsLatLon[i]
    const [lat2, lon2] = pointsLatLon[(i + 1) % len]
    const x1 = lon1 * DEG_TO_RAD
    const y1 = lat1 * DEG_TO_RAD
    const x2 = lon2 * DEG_TO_RAD
    const y2 = lat2 * DEG_TO_RAD
    total += (x2 - x1) * (2 + Math.sin(y1) + Math.sin(y2))
  }

  return Math.abs((total * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2)
}

export function sqmToRai(sqm: number): number {
  if (!Number.isFinite(sqm) || sqm <= 0) return 0
  return Math.round((sqm / SQM_PER_RAI) * 100) / 100
}

export function formatThaiRaiText(rai: number | null | undefined): string {
  if (rai == null || !Number.isFinite(rai) || rai <= 0) return '-'
  const wholeRai = Math.floor(rai)
  const remainderSqw = Math.round((rai - wholeRai) * 400)
  const ngan = Math.floor(remainderSqw / 100)
  const wah = remainderSqw % 100
  if (wholeRai === 0 && ngan === 0) {
    return `${rai.toFixed(2)} ไร่ (${wah} ตร.ว.)`
  }
  return `${rai.toFixed(2)} ไร่ (${wholeRai} ไร่ ${ngan} งาน ${wah} ตร.ว.)`
}

export function computeLatLonCentroid(pointsLatLon: Array<[number, number]>): [number, number] | null {
  if (pointsLatLon.length === 0) return null
  let sumLat = 0
  let sumLon = 0
  for (const [lat, lon] of pointsLatLon) {
    sumLat += lat
    sumLon += lon
  }
  return [
    Math.round((sumLat / pointsLatLon.length) * 1_000_000) / 1_000_000,
    Math.round((sumLon / pointsLatLon.length) * 1_000_000) / 1_000_000,
  ]
}

/**
 * แปลงจุด [lat, lon][] เป็น GeoJSON Polygon ([lon, lat] พร้อมปิดวงอัตโนมัติ)
 */
export function buildGeoJsonPolygon(pointsLatLon: Array<[number, number]>): GeoJsonPolygon | null {
  if (pointsLatLon.length < 3) return null
  const ring: Array<[number, number]> = pointsLatLon.map(([lat, lon]) => [
    Math.round(lon * 1_000_000) / 1_000_000,
    Math.round(lat * 1_000_000) / 1_000_000,
  ])
  const first = ring[0]
  const last = ring[ring.length - 1]
  if (first[0] !== last[0] || first[1] !== last[1]) {
    ring.push([first[0], first[1]])
  }
  return {
    type: 'Polygon',
    coordinates: [ring],
  }
}

/**
 * ดึงพิกัด [lat, lon][] จาก GeoJSON Polygon เพื่อแสดงหรือแก้ไขบน Leaflet
 */
export function extractLatLonPoints(geojson: unknown): Array<[number, number]> {
  if (!geojson || typeof geojson !== 'object') return []
  const obj = geojson as { type?: unknown; coordinates?: unknown }
  if (obj.type !== 'Polygon' || !Array.isArray(obj.coordinates) || !Array.isArray(obj.coordinates[0])) {
    return []
  }

  const ring = obj.coordinates[0] as unknown[]
  const pts: Array<[number, number]> = []
  for (const coord of ring) {
    if (
      Array.isArray(coord) &&
      coord.length >= 2 &&
      typeof coord[0] === 'number' &&
      typeof coord[1] === 'number'
    ) {
      pts.push([coord[1], coord[0]])
    }
  }

  if (pts.length >= 2) {
    const first = pts[0]
    const last = pts[pts.length - 1]
    if (Math.abs(first[0] - last[0]) < 1e-6 && Math.abs(first[1] - last[1]) < 1e-6) {
      pts.pop()
    }
  }
  return pts
}

/**
 * สร้างขอบเขตสี่เหลี่ยมชั่วคราวรอบจุดพิกัดให้มีพื้นที่ใกล้เคียง areaRai ไร่
 */
export function createSquarePolygonAroundPoint(
  lat: number,
  lon: number,
  areaRai: number,
): GeoJsonPolygon | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(areaRai) || areaRai <= 0) {
    return null
  }
  const sideMeters = Math.sqrt(areaRai * SQM_PER_RAI)
  const halfMeters = sideMeters / 2
  const dLat = (halfMeters / EARTH_RADIUS_M) * (180 / Math.PI)
  const dLon = (halfMeters / (EARTH_RADIUS_M * Math.cos(lat * DEG_TO_RAD))) * (180 / Math.PI)

  return buildGeoJsonPolygon([
    [lat + dLat, lon - dLon],
    [lat + dLat, lon + dLon],
    [lat - dLat, lon + dLon],
    [lat - dLat, lon - dLon],
  ])
}

export function getBboxFromPoints(
  pointsLatLon: Array<[number, number]>,
): [[number, number], [number, number]] | null {
  if (pointsLatLon.length === 0) return null
  let minLat = Infinity
  let maxLat = -Infinity
  let minLon = Infinity
  let maxLon = -Infinity
  for (const [lat, lon] of pointsLatLon) {
    if (lat < minLat) minLat = lat
    if (lat > maxLat) maxLat = lat
    if (lon < minLon) minLon = lon
    if (lon > maxLon) maxLon = lon
  }
  return [
    [minLat, minLon],
    [maxLat, maxLon],
  ]
}
