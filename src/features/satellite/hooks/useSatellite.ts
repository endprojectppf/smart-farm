import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../auth/hooks/useAuth'
import {
  fetchPlotAnalysisBundle,
  fetchUserPlotsWithLatestStats,
  runGeoAiAnalysis,
  submitFieldObservation,
  syncSatelliteForPlot,
} from '../api'
import type {
  FarmCropType,
  FieldVerdict,
  ObservationCategory,
  RubberPhase,
  VegetationIndex,
} from '../../../types/db'

const SATELLITE_KEY = ['satellite'] as const

export function useMyPlotsSummaryQuery() {
  const { user } = useAuth()
  return useQuery({
    queryKey: [...SATELLITE_KEY, 'plots-summary', user?.id ?? ''],
    queryFn: () => fetchUserPlotsWithLatestStats(user!.id),
    enabled: Boolean(user?.id),
  })
}

export function usePlotAnalysisQuery(plotId: string | undefined) {
  const { user } = useAuth()
  return useQuery({
    queryKey: [...SATELLITE_KEY, 'plot-bundle', user?.id ?? '', plotId ?? ''],
    queryFn: () => fetchPlotAnalysisBundle(plotId!, user!.id),
    enabled: Boolean(user?.id && plotId),
  })
}

export function useSyncSatelliteMutation(plotId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (params: {
      userId: string
      cropType: FarmCropType
      rubberPhase: RubberPhase
      days: number
      allowDemo: boolean
    }) => syncSatelliteForPlot({ plotId, ...params }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SATELLITE_KEY })
      void queryClient.invalidateQueries({ queryKey: ['admin'] })
    },
  })
}

export function useRunGeoAiMutation(plotId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (params: {
      userId: string
      cropType: FarmCropType
      rubberPhase: RubberPhase
      localIndices: VegetationIndex[]
    }) => runGeoAiAnalysis({ plotId, ...params }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SATELLITE_KEY })
      void queryClient.invalidateQueries({ queryKey: ['admin'] })
    },
  })
}

export function useFieldObservationMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (params: {
      anomalyId: string
      plotId: string
      userId: string
      verdict: FieldVerdict
      observationCategory?: ObservationCategory
      observedSymptoms: string
      subLocationNote?: string
      photoFile?: File | null
      notes: string
    }) => submitFieldObservation(params),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SATELLITE_KEY })
      void queryClient.invalidateQueries({ queryKey: ['admin'] })
    },
  })
}
