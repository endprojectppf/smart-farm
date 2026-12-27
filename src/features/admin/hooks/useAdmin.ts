import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { isSupabaseConfigured, supabase } from '../../../lib/supabase'
import {
  createAdminDisease,
  createAdminPlant,
  deleteAdminDisease,
  deleteAdminPlant,
  deleteAdminVariety,
  fetchAdminAnalyticsSummary,
  fetchAdminDiseases,
  fetchAdminPlants,
  fetchAdminSatelliteOverview,
  fetchAdminSystemHealth,
  fetchAdminVarieties,
  fetchApprovalLogs,
  fetchApprovalQueue,
  processApprovalAction,
  reviewFieldObservation,
} from '../api'
import type { ApprovalItemType } from '../types'

const ADMIN_KEY = ['admin'] as const

function useAdminRealtime() {
  const queryClient = useQueryClient()
  useEffect(() => {
    if (!isSupabaseConfigured) return
    const channel = supabase
      .channel('admin-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'plants' }, () => {
        void queryClient.invalidateQueries({ queryKey: ADMIN_KEY })
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'varieties' }, () => {
        void queryClient.invalidateQueries({ queryKey: ADMIN_KEY })
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'diseases' }, () => {
        void queryClient.invalidateQueries({ queryKey: ADMIN_KEY })
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'diagnosis_cases' }, () => {
        void queryClient.invalidateQueries({ queryKey: ADMIN_KEY })
      })
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [queryClient])
}

export function useAdminData() {
  useAdminRealtime()
  const approvalsQuery = useQuery({
    queryKey: [...ADMIN_KEY, 'approvals'],
    queryFn: fetchApprovalQueue,
  })
  const plantsQuery = useQuery({ queryKey: [...ADMIN_KEY, 'plants'], queryFn: fetchAdminPlants })
  const varietiesQuery = useQuery({
    queryKey: [...ADMIN_KEY, 'varieties'],
    queryFn: fetchAdminVarieties,
  })
  const diseasesQuery = useQuery({
    queryKey: [...ADMIN_KEY, 'diseases'],
    queryFn: fetchAdminDiseases,
  })
  return { approvalsQuery, plantsQuery, varietiesQuery, diseasesQuery }
}

export function useApprovalLogsQuery(itemType: ApprovalItemType | null, itemId: string | null) {
  return useQuery({
    queryKey: [...ADMIN_KEY, 'logs', itemType ?? '', itemId ?? ''],
    queryFn: () => fetchApprovalLogs(itemType!, itemId!),
    enabled: Boolean(itemType && itemId),
  })
}

export function useAdminAnalyticsQuery(days = 14) {
  return useQuery({
    queryKey: [...ADMIN_KEY, 'analytics', days],
    queryFn: () => fetchAdminAnalyticsSummary(days),
  })
}

export function useAdminHealthQuery() {
  return useQuery({
    queryKey: [...ADMIN_KEY, 'health'],
    queryFn: fetchAdminSystemHealth,
  })
}

export function useAdminSatelliteOverviewQuery() {
  return useQuery({
    queryKey: [...ADMIN_KEY, 'satellite-overview'],
    queryFn: fetchAdminSatelliteOverview,
  })
}

export function useReviewFieldObservationMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (params: {
      obsId: string
      reviewStatus: 'validated_ground_truth' | 'rejected_noisy' | 'pending_review'
      reviewNote?: string
    }) => reviewFieldObservation(params),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [...ADMIN_KEY, 'satellite-overview'] })
      void queryClient.invalidateQueries({ queryKey: ['satellite'] })
    },
  })
}

export function useAdminMutations() {
  const queryClient = useQueryClient()
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ADMIN_KEY })
    void queryClient.invalidateQueries({ queryKey: ['library'] })
    void queryClient.invalidateQueries({ queryKey: ['plantdoctor'] })
  }

  return {
    createPlant: useMutation({ mutationFn: createAdminPlant, onSuccess: invalidate }),
    deletePlant: useMutation({ mutationFn: deleteAdminPlant, onSuccess: invalidate }),
    deleteVariety: useMutation({ mutationFn: deleteAdminVariety, onSuccess: invalidate }),
    createDisease: useMutation({ mutationFn: createAdminDisease, onSuccess: invalidate }),
    deleteDisease: useMutation({ mutationFn: deleteAdminDisease, onSuccess: invalidate }),
    processApproval: useMutation({ mutationFn: processApprovalAction, onSuccess: invalidate }),
  }
}
