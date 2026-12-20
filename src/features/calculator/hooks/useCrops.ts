import { useQuery } from '@tanstack/react-query'
import { fetchCropsForCalculator } from '../api'

export function useCropsQuery() {
  return useQuery({
    queryKey: ['calculator', 'crops'],
    queryFn: fetchCropsForCalculator,
  })
}
