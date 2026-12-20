import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../auth/hooks/useAuth'
import { clearChatMessages, fetchChatMessages, sendChatMessage } from '../api'
import type { ChatHistoryTurn } from '../types'

const CHAT_KEY = ['chat', 'messages'] as const

export function useChatMessagesQuery() {
  const { user } = useAuth()
  return useQuery({
    queryKey: [...CHAT_KEY, user?.id ?? ''],
    queryFn: () => fetchChatMessages(user!.id),
    enabled: Boolean(user?.id),
  })
}

export function useSendChatMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (params: {
      userId: string
      content: string
      history: ChatHistoryTurn[]
      onDelta?: (accumulatedReply: string) => void
    }) =>
      sendChatMessage({
        ...params,
        onUserSaved: () => {
          void queryClient.invalidateQueries({ queryKey: CHAT_KEY })
        },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CHAT_KEY })
    },
  })
}

export function useClearChatMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (userId: string) => clearChatMessages(userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CHAT_KEY })
    },
  })
}
