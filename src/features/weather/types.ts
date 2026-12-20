export interface WeatherPlaceDetails {
  subdistrict: string | null
  district: string | null
  province: string | null
  country: string | null
  accuracyMeters?: number | null
}

export interface WeatherLocation {
  name: string
  lat: number
  lon: number
  placeDetails?: WeatherPlaceDetails | null
}

export interface DailyForecast {
  date: string
  weatherCode: number
  tempMax: number
  tempMin: number
  precipProbMax: number
  precipSum: number
}

export interface WeatherSummary {
  locationName: string
  currentTemp: number
  currentHumidity: number
  currentWindSpeed: number
  currentWeatherCode: number
  daily: DailyForecast[]
}
