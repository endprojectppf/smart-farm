import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../auth/hooks/useAuth'
import { createLedgerEntry, deleteLedgerEntry, fetchLedgerEntries } from '../api'
import type { CreateLedgerInput } from '../types'

const LEDGER_KEY = ['ledger'] as const

export function useLedgerQuery() {
  const { user } = useAuth()
  return useQuery({
    queryKey: [...LEDGER_KEY, user?.id ?? ''],
    queryFn: () => fetchLedgerEntries(user!.id),
    enabled: Boolean(user?.id),
  })
}

export function useCreateLedgerMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateLedgerInput) => createLedgerEntry(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: LEDGER_KEY })
    },
  })
}

export function useDeleteLedgerMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, userId }: { id: string; userId: string }) => deleteLedgerEntry(id, userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: LEDGER_KEY })
    },
  })
}
