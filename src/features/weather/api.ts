import { fetchOpenMeteoWeather, THAI_LOCATIONS } from '../../lib/weather'
import type { WeatherLocation, WeatherPlaceDetails, WeatherSummary } from './types'

const STORAGE_KEY = 'smart-farm-weather-location'
const GEOCODE_CACHE_KEY = 'smart-farm-weather-geocode-cache'
const MIN_NOMINATIM_INTERVAL_MS = 1000
const COORD_CACHE_THRESHOLD = 0.001 // ~110 เมตร

let lastNominatimCallAt = 0

export function getSavedWeatherLocation(): WeatherLocation {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<WeatherLocation>
      if (typeof parsed.lat === 'number' && typeof parsed.lon === 'number' && parsed.name) {
        return {
          name: parsed.name,
          lat: parsed.lat,
          lon: parsed.lon,
          placeDetails: parsed.placeDetails ?? null,
        }
      }
    }
  } catch {
    // ข้ามหาก localStorage อ่านไม่ได้
  }
  return THAI_LOCATIONS[0]
}

export function saveWeatherLocation(loc: WeatherLocation): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(loc))
}

interface GeocodeCacheEntry {
  lat: number
  lon: number
  details: WeatherPlaceDetails
}

function getCachedPlaceDetails(lat: number, lon: number): WeatherPlaceDetails | null {
  try {
    const raw = localStorage.getItem(GEOCODE_CACHE_KEY)
    if (!raw) return null
    const cached = JSON.parse(raw) as GeocodeCacheEntry
    if (
      Math.abs(cached.lat - lat) < COORD_CACHE_THRESHOLD &&
      Math.abs(cached.lon - lon) < COORD_CACHE_THRESHOLD
    ) {
      return cached.details
    }
  } catch {
    // ข้ามถ้าอ่าน cache ไม่ได้
  }
  return null
}

function saveGeocodeCache(lat: number, lon: number, details: WeatherPlaceDetails): void {
  try {
    const entry: GeocodeCacheEntry = { lat, lon, details }
    localStorage.setItem(GEOCODE_CACHE_KEY, JSON.stringify(entry))
  } catch {
    // ข้ามถ้าบันทึก cache ไม่ได้
  }
}

export type ReverseGeocodeResult =
  | { ok: true; details: WeatherPlaceDetails }
  | { ok: false; errorMessage: string }

// แปลงพิกัดเป็นชื่อสถานที่ภาษาไทยด้วย OpenStreetMap Nominatim (จำกัด <= 1 ครั้ง/วินาที และแคชใน localStorage)
export async function reverseGeocodeLocation(
  lat: number,
  lon: number,
  accuracyMeters?: number | null,
): Promise<ReverseGeocodeResult> {
  const cached = getCachedPlaceDetails(lat, lon)
  if (cached) {
    return {
      ok: true,
      details: { ...cached, accuracyMeters: accuracyMeters ?? cached.accuracyMeters ?? null },
    }
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ok: false, errorMessage: 'อินเทอร์เน็ตมีปัญหา ไม่สามารถแปลงชื่อสถานที่ได้ (แสดงพยากรณ์ด้วยพิกัดแทน)' }
  }

  const elapsed = Date.now() - lastNominatimCallAt
  if (elapsed < MIN_NOMINATIM_INTERVAL_MS) {
    await new Promise((resolve) => setTimeout(resolve, MIN_NOMINATIM_INTERVAL_MS - elapsed))
  }
  lastNominatimCallAt = Date.now()

  try {
    const params = new URLSearchParams({
      format: 'jsonv2',
      lat: String(lat),
      lon: String(lon),
      'accept-language': 'th',
      addressdetails: '1',
    })
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?${params.toString()}`, {
      signal: AbortSignal.timeout(8000),
    })

    if (!res.ok) {
      return {
        ok: false,
        errorMessage: 'แปลงชื่อสถานที่ไม่สำเร็จ (ยังดูพยากรณ์จากพิกัดได้ตามปกติ)',
      }
    }

    const json = (await res.json()) as {
      address?: Record<string, string | undefined>
    }
    const addr = json.address ?? {}

    const details: WeatherPlaceDetails = {
      subdistrict:
        addr.subdistrict || addr.suburb || addr.quarter || addr.village || addr.hamlet || addr.town || null,
      district:
        addr.county || addr.district || addr.city_district || addr.state_district || addr.municipality || null,
      province: addr.province || addr.state || addr.city || null,
      country: addr.country || null,
      accuracyMeters: accuracyMeters ?? null,
    }

    saveGeocodeCache(lat, lon, details)
    return { ok: true, details }
  } catch {
    const offline = typeof navigator !== 'undefined' && !navigator.onLine
    return {
      ok: false,
      errorMessage: offline
        ? 'อินเทอร์เน็ตมีปัญหา ไม่สามารถแปลงชื่อสถานที่ได้ (แสดงพยากรณ์ด้วยพิกัดแทน)'
        : 'แปลงชื่อสถานที่ไม่สำเร็จ (ยังดูพยากรณ์จากพิกัดได้ตามปกติ)',
    }
  }
}

export function mapWeatherError(err: unknown): string {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return 'เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่นะ'
  }
  if (err instanceof Error && err.message.includes('Open-Meteo')) {
    return 'บริการพยากรณ์อากาศไม่ตอบสนองชั่วคราว ลองใหม่อีกครั้งนะ'
  }
  return 'ไม่สามารถโหลดพยากรณ์อากาศได้ในขณะนี้ ลองใหม่อีกครั้งนะ'
}

export function getFarmWeatherAdvice(summary: WeatherSummary): string {
  const today = summary.daily[0]
  if (today && today.precipProbMax >= 60) {
    return 'วันนี้มีโอกาสฝนตกสูง แนะนำงดรดน้ำและเลี่ยงการพ่นยาช่วงฝนใกล้ตก'
  }
  if (summary.currentTemp >= 35) {
    return 'อากาศร้อนจัด ควรรดน้ำช่วงเช้าตรู่หรือเย็น และคลุมโคนต้นรักษาความชื้น'
  }
  if (summary.currentWindSpeed >= 25) {
    return 'ลมค่อนข้างแรง ควรระวังกิ่งหักและหลีกเลี่ยงการพ่นสารละอองลอย'
  }
  return 'สภาพอากาศเหมาะแก่การดูแลสวน รดน้ำและใส่ปุ๋ยได้ตามปกติ'
}

export { fetchOpenMeteoWeather }
