import type { WeatherLocation, WeatherSummary } from '../features/weather/types'

export const THAI_LOCATIONS: WeatherLocation[] = [
  { name: 'กรุงเทพมหานคร', lat: 13.7563, lon: 100.5018 },
  { name: 'เชียงใหม่', lat: 18.7883, lon: 98.9853 },
  { name: 'ขอนแก่น', lat: 16.4322, lon: 102.8236 },
  { name: 'นครราชสีมา', lat: 14.9799, lon: 102.0978 },
  { name: 'จันทบุรี', lat: 12.6113, lon: 102.1039 },
  { name: 'ชุมพร', lat: 10.493, lon: 99.18 },
  { name: 'สงขลา', lat: 7.1898, lon: 100.5951 },
]

// แปลงรหัสสภาพอากาศ WMO เป็นข้อความภาษาไทย
export function describeWeatherCode(code: number): string {
  if (code === 0) return 'ท้องฟ้าแจ่มใส'
  if (code >= 1 && code <= 3) return 'มีเมฆบางส่วน'
  if (code === 45 || code === 48) return 'มีหมอก'
  if (code >= 51 && code <= 57) return 'ฝนปรอย'
  if (code >= 61 && code <= 67) return 'ฝนตก'
  if (code >= 80 && code <= 82) return 'ฝนตกเป็นช่วง ๆ'
  if (code >= 95) return 'พายุฝนฟ้าคะนอง'
  return 'อากาศแปรปรวน'
}

// ดึงพยากรณ์อากาศ 7 วันจาก Open-Meteo (ฟรี ไม่ต้องใช้ key)
export async function fetchOpenMeteoWeather(
  location: WeatherLocation,
): Promise<WeatherSummary> {
  const params = new URLSearchParams({
    latitude: String(location.lat),
    longitude: String(location.lon),
    current: 'temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum',
    timezone: 'Asia/Bangkok',
    forecast_days: '7',
  })

  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`)
  if (!res.ok) {
    throw new Error(`Open-Meteo HTTP ${res.status}`)
  }

  const json = (await res.json()) as {
    current?: {
      temperature_2m?: number
      relative_humidity_2m?: number
      weather_code?: number
      wind_speed_10m?: number
    }
    daily?: {
      time?: string[]
      weather_code?: number[]
      temperature_2m_max?: number[]
      temperature_2m_min?: number[]
      precipitation_probability_max?: number[]
      precipitation_sum?: number[]
    }
  }

  const times = json.daily?.time ?? []
  const daily = times.map((date, idx) => ({
    date,
    weatherCode: json.daily?.weather_code?.[idx] ?? 0,
    tempMax: json.daily?.temperature_2m_max?.[idx] ?? 0,
    tempMin: json.daily?.temperature_2m_min?.[idx] ?? 0,
    precipProbMax: json.daily?.precipitation_probability_max?.[idx] ?? 0,
    precipSum: json.daily?.precipitation_sum?.[idx] ?? 0,
  }))

  return {
    locationName: location.name,
    currentTemp: json.current?.temperature_2m ?? 0,
    currentHumidity: json.current?.relative_humidity_2m ?? 0,
    currentWindSpeed: json.current?.wind_speed_10m ?? 0,
    currentWeatherCode: json.current?.weather_code ?? 0,
    daily,
  }
}
