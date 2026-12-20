import {
  AlertCircle,
  CloudRain,
  CloudSun,
  Droplets,
  Loader2,
  MapPin,
  RefreshCw,
  Wind,
} from 'lucide-react'
import { useState } from 'react'
import { BackButton } from '../../../components/ui/BackButton'
import { describeWeatherCode, THAI_LOCATIONS } from '../../../lib/weather'
import {
  getFarmWeatherAdvice,
  getSavedWeatherLocation,
  mapWeatherError,
  reverseGeocodeLocation,
  saveWeatherLocation,
} from '../api'
import { useWeatherQuery } from '../hooks/useWeather'
import type { WeatherLocation } from '../types'

function formatDayLabel(dateStr: string, index: number) {
  if (index === 0) return 'วันนี้'
  const date = new Date(`${dateStr}T00:00:00`)
  return date.toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short' })
}

function mapGeolocationError(err: GeolocationPositionError): string {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return 'อินเทอร์เน็ตมีปัญหา กรุณาตรวจสอบการเชื่อมต่อแล้วลองใหม่'
  }
  switch (err.code) {
    case err.PERMISSION_DENIED:
      return 'คุณปฏิเสธสิทธิ์เข้าถึงตำแหน่ง กรุณาอนุญาตในการตั้งค่าเบราว์เซอร์หรือเลือกจังหวัดแทน'
    case err.POSITION_UNAVAILABLE:
      return 'ไม่สามารถระบุตำแหน่งได้ในขณะนี้ กรุณาลองใหม่หรือเลือกจังหวัดแทน'
    case err.TIMEOUT:
      return 'หมดเวลาในการค้นหาตำแหน่ง กรุณาลองใหม่อีกครั้ง'
    default:
      return 'ไม่สามารถระบุตำแหน่งได้ กรุณาลองใหม่อีกครั้ง'
  }
}

// หน้าพยากรณ์อากาศ (/weather)
export function WeatherPage() {
  const [location, setLocation] = useState<WeatherLocation>(getSavedWeatherLocation)
  const [gpsLoading, setGpsLoading] = useState(false)
  const [gpsError, setGpsError] = useState<string | null>(null)
  const [geocodeWarning, setGeocodeWarning] = useState<string | null>(null)
  const { data, isLoading, isError, error, refetch } = useWeatherQuery(location)

  const handleSelectProvince = (name: string) => {
    const found = THAI_LOCATIONS.find((loc) => loc.name === name)
    if (!found) return
    setGpsError(null)
    setGeocodeWarning(null)
    setLocation(found)
    saveWeatherLocation(found)
  }

  const handleUseGps = () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setGpsError('อินเทอร์เน็ตมีปัญหา กรุณาตรวจสอบการเชื่อมต่อแล้วลองใหม่')
      return
    }
    if (!navigator.geolocation) {
      setGpsError('เบราว์เซอร์นี้ไม่รองรับการระบุตำแหน่ง')
      return
    }
    setGpsLoading(true)
    setGpsError(null)
    setGeocodeWarning(null)

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4))
        const lon = Number(pos.coords.longitude.toFixed(4))
        const accuracy =
          typeof pos.coords.accuracy === 'number' ? Math.round(pos.coords.accuracy) : null

        void reverseGeocodeLocation(lat, lon, accuracy).then((geoRes) => {
          if (geoRes.ok) {
            const { subdistrict, district, province } = geoRes.details
            const summaryLabel =
              [subdistrict, district, province].filter(Boolean).join(' ') || 'ตำแหน่งปัจจุบันของคุณ'
            const next: WeatherLocation = {
              name: summaryLabel,
              lat,
              lon,
              placeDetails: geoRes.details,
            }
            setLocation(next)
            saveWeatherLocation(next)
          } else {
            const next: WeatherLocation = {
              name: `พิกัด ${lat.toFixed(4)}, ${lon.toFixed(4)}`,
              lat,
              lon,
              placeDetails: {
                subdistrict: null,
                district: null,
                province: null,
                country: null,
                accuracyMeters: accuracy,
              },
            }
            setLocation(next)
            saveWeatherLocation(next)
            setGeocodeWarning(geoRes.errorMessage)
          }
          setGpsLoading(false)
        })
      },
      (geoErr) => {
        setGpsError(mapGeolocationError(geoErr))
        setGpsLoading(false)
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    )
  }

  const place = location.placeDetails

  return (
    <section className="space-y-4">
      <BackButton fallbackTo="/" />

      <div>
        <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">พยากรณ์อากาศ</h2>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          ข้อมูลสภาพอากาศสำหรับวางแผนดูแลสวน (Open-Meteo)
        </p>
      </div>

      {/* ตัวเลือกพื้นที่ */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <select
          aria-label="เลือกจังหวัด"
          value={THAI_LOCATIONS.some((l) => l.name === location.name) ? location.name : ''}
          onChange={(e) => handleSelectProvince(e.target.value)}
          className="min-h-[44px] flex-1 rounded-2xl border border-stone-300 bg-white px-3.5 text-base text-stone-900 outline-none focus:border-emerald-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
        >
          <option value="" disabled>
            {location.name}
          </option>
          {THAI_LOCATIONS.map((loc) => (
            <option key={loc.name} value={loc.name}>
              {loc.name}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={handleUseGps}
          disabled={gpsLoading}
          className="touch-target inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 text-sm font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300"
        >
          {gpsLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4" />}
          {gpsLoading ? 'กำลังค้นหาตำแหน่ง...' : 'ตำแหน่งปัจจุบัน'}
        </button>
      </div>

      {/* Loading state ขณะหาตำแหน่งและชื่อสถานที่ */}
      {gpsLoading && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          <Loader2 className="h-4 w-4 animate-spin shrink-0" />
          <span>กำลังระบุตำแหน่งและแปลงชื่อสถานที่ภาษาไทย...</span>
        </div>
      )}

      {/* Error จาก Geolocation พร้อมปุ่มลองใหม่ */}
      {gpsError && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
          <span>{gpsError}</span>
          <button
            type="button"
            onClick={handleUseGps}
            className="touch-target inline-flex shrink-0 items-center gap-1 rounded-xl bg-red-600 px-3 text-xs font-semibold text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            ลองใหม่
          </button>
        </div>
      )}

      {/* เตือนเมื่อแปลงชื่อสถานที่ไม่สำเร็จ แต่ยังแสดงพยากรณ์ด้วยพิกัดได้ */}
      {geocodeWarning && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
          <span>{geocodeWarning}</span>
          <button
            type="button"
            onClick={handleUseGps}
            className="touch-target inline-flex shrink-0 items-center gap-1 rounded-xl bg-amber-600 px-3 text-xs font-semibold text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            ลองใหม่
          </button>
        </div>
      )}

      {/* การ์ดรายละเอียดสถานที่ปัจจุบัน */}
      {place && (
        <div className="rounded-3xl border border-stone-200 bg-white p-4 text-xs shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <div className="mb-2 flex items-center gap-1.5 font-bold text-stone-900 dark:text-stone-100">
            <MapPin className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            <span>รายละเอียดตำแหน่งปัจจุบัน</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-stone-700 dark:text-stone-300">
            <p>
              <span className="text-stone-500 dark:text-stone-400">ตำบล/แขวง: </span>
              <span className="font-medium">{place.subdistrict || '-'}</span>
            </p>
            <p>
              <span className="text-stone-500 dark:text-stone-400">อำเภอ/เขต: </span>
              <span className="font-medium">{place.district || '-'}</span>
            </p>
            <p>
              <span className="text-stone-500 dark:text-stone-400">จังหวัด: </span>
              <span className="font-medium">{place.province || '-'}</span>
            </p>
            <p>
              <span className="text-stone-500 dark:text-stone-400">ประเทศ: </span>
              <span className="font-medium">{place.country || '-'}</span>
            </p>
            <p className="col-span-2">
              <span className="text-stone-500 dark:text-stone-400">พิกัด: </span>
              <span className="font-medium">
                {location.lat.toFixed(4)}, {location.lon.toFixed(4)}
              </span>
              {place.accuracyMeters != null && (
                <span className="ml-2 text-stone-500 dark:text-stone-400">
                  (ความแม่นยำ ±{place.accuracyMeters} เมตร)
                </span>
              )}
            </p>
          </div>
        </div>
      )}

      {isLoading && (
        <div className="animate-pulse space-y-3">
          <div className="h-40 rounded-3xl bg-stone-200 dark:bg-stone-800" />
          <div className="h-52 rounded-3xl bg-stone-200 dark:bg-stone-800" />
        </div>
      )}

      {!isLoading && isError && (
        <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-900/60 dark:bg-red-950/40">
          <AlertCircle className="mx-auto h-8 w-8 text-red-600 dark:text-red-400" />
          <p className="mt-2 text-sm font-medium text-red-800 dark:text-red-200">
            {mapWeatherError(error)}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-red-600 px-5 text-sm font-semibold text-white hover:bg-red-700"
          >
            <RefreshCw className="h-4 w-4" />
            ลองใหม่
          </button>
        </div>
      )}

      {!isLoading && !isError && (!data || data.daily.length === 0) && (
        <div className="rounded-3xl border border-stone-200 bg-white p-8 text-center dark:border-stone-800 dark:bg-stone-900">
          <CloudSun className="mx-auto h-9 w-9 text-stone-400" />
          <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
            ยังไม่มีข้อมูลพยากรณ์อากาศสำหรับพื้นที่นี้
          </p>
        </div>
      )}

      {!isLoading && !isError && data && data.daily.length > 0 && (
        <>
          <div className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
                  {data.locationName}
                </p>
                <p className="mt-1 text-3xl font-bold text-stone-900 dark:text-stone-100">
                  {Math.round(data.currentTemp)}°C
                </p>
                <p className="text-sm text-stone-700 dark:text-stone-300">
                  {describeWeatherCode(data.currentWeatherCode)}
                </p>
              </div>
              <CloudSun className="h-12 w-12 text-emerald-700 dark:text-emerald-400" />
            </div>

            <div className="mt-4 flex gap-4 text-xs text-stone-700 dark:text-stone-300">
              <span className="inline-flex items-center gap-1">
                <Droplets className="h-4 w-4 text-sky-600" />
                ความชื้น {Math.round(data.currentHumidity)}%
              </span>
              <span className="inline-flex items-center gap-1">
                <Wind className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                ลม {Math.round(data.currentWindSpeed)} กม./ชม.
              </span>
            </div>

            <p className="mt-3 rounded-2xl bg-white/80 p-3 text-xs leading-relaxed text-stone-700 dark:bg-stone-900/80 dark:text-stone-300">
              คำแนะนำ: {getFarmWeatherAdvice(data)}
            </p>
          </div>

          <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
            <h3 className="mb-3 text-base font-bold text-stone-900 dark:text-stone-100">
              พยากรณ์ 7 วันข้างหน้า
            </h3>
            <div className="divide-y divide-stone-100 dark:divide-stone-800">
              {data.daily.map((day, idx) => (
                <div key={day.date} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-stone-900 dark:text-stone-100">
                      {formatDayLabel(day.date, idx)}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      {describeWeatherCode(day.weatherCode)}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs text-sky-700 dark:text-sky-400">
                    <CloudRain className="h-3.5 w-3.5" />
                    {day.precipProbMax}%
                  </span>
                  <span className="w-20 text-right font-semibold text-stone-800 dark:text-stone-200">
                    {Math.round(day.tempMin)}°–{Math.round(day.tempMax)}°
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  )
}
