import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { isSupabaseConfigured, supabase } from '../../../lib/supabase'
import { fetchPlantById, fetchPlants } from '../api'

const PLANTS_KEY = ['library', 'plants'] as const

// ติดตามการเปลี่ยนแปลงข้อมูลพืช/พันธุ์แบบ Realtime เพื่ออัปเดตหน้าเว็บทันทีเมื่อแอดมินแก้ไข
function useLibraryRealtime() {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!isSupabaseConfigured) return

    const channel = supabase
      .channel('library-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'plants' }, () => {
        void queryClient.invalidateQueries({ queryKey: PLANTS_KEY })
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'varieties' }, () => {
        void queryClient.invalidateQueries({ queryKey: PLANTS_KEY })
      })
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [queryClient])
}

// Hook ดึงรายการพืชทั้งหมดใน Library
export function usePlantsQuery() {
  useLibraryRealtime()
  return useQuery({
    queryKey: PLANTS_KEY,
    queryFn: fetchPlants,
  })
}

// Hook ดึงรายละเอียดพืชตาม id
export function usePlantDetailQuery(id: string | undefined) {
  useLibraryRealtime()
  return useQuery({
    queryKey: [...PLANTS_KEY, id ?? ''],
    queryFn: () => fetchPlantById(id!),
    enabled: Boolean(id),
  })
}
