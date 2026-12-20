import { useQuery } from '@tanstack/react-query'
import { fetchOpenMeteoWeather } from '../api'
import type { WeatherLocation } from '../types'

// ดึงพยากรณ์อากาศตามพิกัดที่เลือก
export function useWeatherQuery(location: WeatherLocation) {
  return useQuery({
    queryKey: ['weather', location.lat, location.lon],
    queryFn: () => fetchOpenMeteoWeather(location),
    staleTime: 1000 * 60 * 15,
  })
}
