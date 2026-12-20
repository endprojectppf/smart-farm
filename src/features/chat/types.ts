export interface ChatReplyResult {
  aiReady: boolean
  reply: string
}

export interface ChatHistoryTurn {
  role: 'user' | 'assistant'
  content: string
}
