import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../auth/hooks/useAuth'
import { fetchDiagnosisCases, submitDiagnosisCase } from '../api'

const DOCTOR_KEY = ['plantdoctor', 'cases'] as const

export function useDiagnosisCasesQuery() {
  const { user } = useAuth()
  return useQuery({
    queryKey: [...DOCTOR_KEY, user?.id ?? ''],
    queryFn: () => fetchDiagnosisCases(user!.id),
    enabled: Boolean(user?.id),
  })
}

export function useSubmitDiagnosisMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: submitDiagnosisCase,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: DOCTOR_KEY })
    },
  })
}
