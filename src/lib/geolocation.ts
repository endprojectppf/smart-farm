export interface AccuratePositionResult {
  lat: number
  lon: number
  accuracyMeters: number | null
  isCoarse: boolean
}

export interface PlaceSearchCandidate {
  displayName: string
  lat: number
  lon: number
  province: string | null
  district: string | null
  subdistrict: string | null
}

let lastNominatimSearchAt = 0

export function mapGeolocationErrorMessage(code?: number): string {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return 'อินเทอร์เน็ตมีปัญหา กรุณาตรวจสอบการเชื่อมต่อแล้วลองใหม่'
  }
  switch (code) {
    case 1:
      return 'ไม่ได้รับสิทธิ์เข้าถึงตำแหน่ง กรุณาอนุญาตในเบราว์เซอร์หรือค้นหาชื่อตำบล/วางพิกัดแทน'
    case 2:
      return 'ไม่สามารถระบุตำแหน่งได้ในขณะนี้ กรุณาลองใหม่หรือค้นหาพื้นที่บนแผนที่แทน'
    case 3:
      return 'ค้นหาตำแหน่ง GPS หมดเวลา กรุณาลองใหม่ในที่โล่งหรือค้นหาพื้นที่บนแผนที่แทน'
    default:
      return 'ไม่สามารถระบุตำแหน่งได้ กรุณาลองใหม่อีกครั้ง'
  }
}

/**
 * จับตำแหน่ง GPS โดยใช้ watchPosition สะสมค่าสูงสุด 7.5 วินาที แล้วเลือกจุดที่ accuracy ต่ำ (แม่น) ที่สุด
 * ช่วยลดปัญหาเบราว์เซอร์คืนค่า IP/Wi-Fi หยาบในเสี้ยววินาทีแรก
 */
export function getAccuratePosition(options?: {
  targetAccuracyMeters?: number
  maxWaitMs?: number
}): Promise<AccuratePositionResult> {
  const targetAccuracy = options?.targetAccuracyMeters ?? 25
  const maxWaitMs = options?.maxWaitMs ?? 7500

  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('อุปกรณ์หรือเบราว์เซอร์นี้ไม่รองรับ GPS'))
      return
    }

    let settled = false
    let watchId: number | null = null
    let timerId: ReturnType<typeof setTimeout> | null = null
    let best: GeolocationPosition | null = null

    const finishSuccess = (pos: GeolocationPosition) => {
      if (settled) return
      settled = true
      if (watchId !== null) navigator.geolocation.clearWatch(watchId)
      if (timerId !== null) clearTimeout(timerId)
      const acc = typeof pos.coords.accuracy === 'number' ? Math.round(pos.coords.accuracy) : null
      resolve({
        lat: Math.round(pos.coords.latitude * 1_000_000) / 1_000_000,
        lon: Math.round(pos.coords.longitude * 1_000_000) / 1_000_000,
        accuracyMeters: acc,
        isCoarse: acc != null && acc > 100,
      })
    }

    const finishError = (err?: GeolocationPositionError) => {
      if (settled) return
      if (best) {
        finishSuccess(best)
        return
      }
      settled = true
      if (watchId !== null) navigator.geolocation.clearWatch(watchId)
      if (timerId !== null) clearTimeout(timerId)
      reject(new Error(mapGeolocationErrorMessage(err?.code)))
    }

    timerId = setTimeout(() => {
      if (best) {
        finishSuccess(best)
      } else {
        finishError({ code: 3 } as GeolocationPositionError)
      }
    }, maxWaitMs)

    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const curAcc =
          typeof pos.coords.accuracy === 'number' ? pos.coords.accuracy : Number.MAX_SAFE_INTEGER
        const bestAcc =
          best && typeof best.coords.accuracy === 'number'
            ? best.coords.accuracy
            : Number.MAX_SAFE_INTEGER

        if (!best || curAcc < bestAcc) {
          best = pos
        }
        if (curAcc <= targetAccuracy) {
          finishSuccess(pos)
        }
      },
      (err) => {
        if (err.code === 1 || !best) {
          finishError(err)
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: maxWaitMs,
      },
    )
  })
}

/**
 * แปลงข้อความพิกัดหรือลิงก์ Google Maps เช่น "8.15234, 99.65123" หรือ "@8.15234,99.65123"
 */
export function parseLatLonInput(raw: string): [number, number] | null {
  const clean = raw.trim()
  if (!clean) return null

  const atMatch = clean.match(/@(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/)
  const qMatch = clean.match(/[?&](?:q|ll|query)=(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/)
  const plainMatch = clean.match(/^(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)$/)

  const match = atMatch ?? qMatch ?? plainMatch
  if (!match) return null

  const lat = Number(match[1])
  const lon = Number(match[2])
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null

  return [
    Math.round(lat * 1_000_000) / 1_000_000,
    Math.round(lon * 1_000_000) / 1_000_000,
  ]
}

/**
 * ค้นหาชื่อตำบล/อำเภอ/จังหวัดในประเทศไทยด้วย OpenStreetMap Nominatim (จำกัด <= 1 ครั้ง/วินาที)
 */
export async function searchThaiPlaces(query: string): Promise<PlaceSearchCandidate[]> {
  const q = query.trim()
  if (!q) return []

  const elapsed = Date.now() - lastNominatimSearchAt
  if (elapsed < 1000) {
    await new Promise((resolve) => setTimeout(resolve, 1000 - elapsed))
  }
  lastNominatimSearchAt = Date.now()

  const params = new URLSearchParams({
    format: 'jsonv2',
    q,
    countrycodes: 'th',
    'accept-language': 'th',
    addressdetails: '1',
    limit: '5',
  })

  const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) {
    throw new Error('ไม่สามารถค้นหาชื่อพื้นที่ได้ในขณะนี้')
  }

  const rows = (await res.json()) as Array<{
    display_name?: string
    lat?: string
    lon?: string
    address?: Record<string, string | undefined>
  }>

  return rows
    .map((r) => {
      const lat = Number(r.lat)
      const lon = Number(r.lon)
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null
      const addr = r.address ?? {}
      return {
        displayName: r.display_name ?? `${lat.toFixed(5)}, ${lon.toFixed(5)}`,
        lat: Math.round(lat * 1_000_000) / 1_000_000,
        lon: Math.round(lon * 1_000_000) / 1_000_000,
        subdistrict:
          addr.subdistrict || addr.suburb || addr.quarter || addr.village || addr.hamlet || addr.town || null,
        district:
          addr.county || addr.district || addr.city_district || addr.state_district || addr.municipality || null,
        province: addr.province || addr.state || addr.city || null,
      }
    })
    .filter((item): item is PlaceSearchCandidate => item !== null)
}

function stripClosingDuplicatePoint(pts: Array<[number, number]>): Array<[number, number]> {
  if (pts.length >= 2) {
    const first = pts[0]
    const last = pts[pts.length - 1]
    if (Math.abs(first[0] - last[0]) < 1e-6 && Math.abs(first[1] - last[1]) < 1e-6) {
      return pts.slice(0, -1)
    }
  }
  return pts
}

function roundCoord(val: number): number {
  return Math.round(val * 1_000_000) / 1_000_000
}

function extractRingFromGeoJsonObj(obj: unknown): Array<[number, number]> | null {
  if (!obj || typeof obj !== 'object') return null
  const rec = obj as {
    type?: unknown
    coordinates?: unknown
    geometry?: unknown
    features?: unknown
  }

  if (rec.type === 'FeatureCollection' && Array.isArray(rec.features)) {
    for (const f of rec.features) {
      const found = extractRingFromGeoJsonObj(f)
      if (found && found.length >= 3) return found
    }
    return null
  }

  if (rec.type === 'Feature' && rec.geometry) {
    return extractRingFromGeoJsonObj(rec.geometry)
  }

  if (rec.type === 'Polygon' && Array.isArray(rec.coordinates) && Array.isArray(rec.coordinates[0])) {
    const pts = (rec.coordinates[0] as unknown[])
      .map((pair): [number, number] | null => {
        if (!Array.isArray(pair) || pair.length < 2) return null
        const lon = Number(pair[0])
        const lat = Number(pair[1])
        if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
          return null
        }
        return [roundCoord(lat), roundCoord(lon)]
      })
      .filter((p): p is [number, number] => p !== null)
    return stripClosingDuplicatePoint(pts)
  }

  if (
    rec.type === 'MultiPolygon' &&
    Array.isArray(rec.coordinates) &&
    Array.isArray(rec.coordinates[0]) &&
    Array.isArray((rec.coordinates[0] as unknown[])[0])
  ) {
    const ring = (rec.coordinates[0] as unknown[])[0] as unknown[]
    const pts = ring
      .map((pair): [number, number] | null => {
        if (!Array.isArray(pair) || pair.length < 2) return null
        const lon = Number(pair[0])
        const lat = Number(pair[1])
        if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
          return null
        }
        return [roundCoord(lat), roundCoord(lon)]
      })
      .filter((p): p is [number, number] => p !== null)
    return stripClosingDuplicatePoint(pts)
  }

  if (rec.type === 'Point' && Array.isArray(rec.coordinates) && rec.coordinates.length >= 2) {
    const lon = Number(rec.coordinates[0])
    const lat = Number(rec.coordinates[1])
    if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
      return [[roundCoord(lat), roundCoord(lon)]]
    }
  }

  return null
}

/**
 * แปลงข้อความพิกัดหลายจุด, GeoJSON (.geojson/.json) หรือ KML (.kml เช่นจากแอป LING / Google Earth)
 * เป็นรายการพิกัด [lat, lon][]
 */
export function parseBoundaryImport(raw: string): {
  points: Array<[number, number]>
  sourceFormat: 'geojson' | 'kml' | 'coords'
} {
  const clean = raw.trim()
  if (!clean) {
    return { points: [], sourceFormat: 'coords' }
  }

  // 1. GeoJSON
  if (clean.startsWith('{') || clean.startsWith('[')) {
    try {
      const parsed = JSON.parse(clean) as unknown
      const pts = extractRingFromGeoJsonObj(parsed)
      if (pts && pts.length > 0) {
        return { points: pts, sourceFormat: 'geojson' }
      }
    } catch {
      // ลอง parser ถัดไป
    }
  }

  // 2. KML (<coordinates>lon,lat[,alt] ...</coordinates>)
  if (clean.toLowerCase().includes('<coordinates')) {
    const coordMatch = clean.match(/<coordinates[^>]*>([\s\S]*?)<\/coordinates>/i)
    if (coordMatch?.[1]) {
      const tuples = coordMatch[1].trim().split(/\s+/)
      const pts = tuples
        .map((t): [number, number] | null => {
          const parts = t.split(',')
          if (parts.length < 2) return null
          const lon = Number(parts[0])
          const lat = Number(parts[1])
          if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
            return null
          }
          return [roundCoord(lat), roundCoord(lon)]
        })
        .filter((p): p is [number, number] => p !== null)

      const cleaned = stripClosingDuplicatePoint(pts)
      if (cleaned.length > 0) {
        return { points: cleaned, sourceFormat: 'kml' }
      }
    }
  }

  // 3. พิกัดหลายบรรทัด หรือ ลิงก์ Google Maps หลายอัน
  const lines = clean.split(/[\r\n;]+/)
  const linePts: Array<[number, number]> = []
  for (const line of lines) {
    const pt = parseLatLonInput(line)
    if (pt) {
      linePts.push(pt)
    }
  }

  return { points: stripClosingDuplicatePoint(linePts), sourceFormat: 'coords' }
}
