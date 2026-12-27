import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../auth/hooks/useAuth'
import {
  createGarden,
  createGardenLog,
  deleteGarden,
  deleteGardenLog,
  fetchGardenById,
  fetchMyGardens,
  fetchPlantOptions,
  updateGarden,
} from '../api'
import type { CreateGardenLogInput, SaveGardenInput } from '../types'

const GARDENS_KEY = ['gardens'] as const

// ดึงตัวเลือกพืชทั้งหมดจากคลังความรู้
export function usePlantOptionsQuery() {
  return useQuery({
    queryKey: ['gardens', 'plant-options'],
    queryFn: fetchPlantOptions,
  })
}

// ดึงรายการพืชในสวนของผู้ใช้ปัจจุบัน
export function useMyGardensQuery() {
  const { user } = useAuth()
  return useQuery({
    queryKey: [...GARDENS_KEY, user?.id ?? ''],
    queryFn: () => fetchMyGardens(user!.id),
    enabled: Boolean(user?.id),
  })
}

// ดึงรายละเอียดพืชในสวน 1 รายการ
export function useGardenDetailQuery(id: string | undefined) {
  const { user } = useAuth()
  return useQuery({
    queryKey: [...GARDENS_KEY, user?.id ?? '', id ?? ''],
    queryFn: () => fetchGardenById(id!, user!.id),
    enabled: Boolean(user?.id && id),
  })
}

// บันทึกพืชใหม่ลงสวน
export function useCreateGardenMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ input, plantName }: { input: SaveGardenInput; plantName: string }) =>
      createGarden(input, plantName),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: GARDENS_KEY })
      void queryClient.invalidateQueries({ queryKey: ['admin'] })
    },
  })
}

// แก้ไขข้อมูลพืชในสวน
export function useUpdateGardenMutation(gardenId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ input, plantName }: { input: SaveGardenInput; plantName: string }) =>
      updateGarden(gardenId, input, plantName),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: GARDENS_KEY })
      void queryClient.invalidateQueries({ queryKey: ['admin'] })
    },
  })
}

// ลบพืชออกจากสวน
export function useDeleteGardenMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ gardenId, userId }: { gardenId: string; userId: string }) =>
      deleteGarden(gardenId, userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: GARDENS_KEY })
    },
  })
}

// เพิ่มกิจกรรมรดน้ำ/ใส่ปุ๋ย/พ่นยา/อื่น ๆ
export function useCreateGardenLogMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateGardenLogInput) => createGardenLog(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: GARDENS_KEY })
    },
  })
}

// ลบกิจกรรม
export function useDeleteGardenLogMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ logId, gardenId }: { logId: string; gardenId: string }) =>
      deleteGardenLog(logId, gardenId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: GARDENS_KEY })
    },
  })
}
