import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../auth/hooks/useAuth'
import { createFarmPlan, deleteFarmPlan, fetchFarmPlans, fetchVarietyOptions } from '../api'
import type { CreateFarmPlanInput } from '../types'

const PLANNER_KEY = ['planner'] as const

export function useVarietyOptionsQuery() {
  return useQuery({
    queryKey: ['planner', 'varieties'],
    queryFn: fetchVarietyOptions,
  })
}

export function useFarmPlansQuery() {
  const { user } = useAuth()
  return useQuery({
    queryKey: [...PLANNER_KEY, user?.id ?? ''],
    queryFn: () => fetchFarmPlans(user!.id),
    enabled: Boolean(user?.id),
  })
}

export function useCreateFarmPlanMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateFarmPlanInput) => createFarmPlan(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PLANNER_KEY })
    },
  })
}

export function useDeleteFarmPlanMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, userId }: { id: string; userId: string }) => deleteFarmPlan(id, userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PLANNER_KEY })
    },
  })
}
