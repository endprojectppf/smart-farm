import type { NotifyChannel } from '../../types/db'

export interface UpdateSettingsInput {
  userId: string
  fullName: string
  phone: string
  address: string
  notifyChannel: NotifyChannel
  theme: 'light' | 'dark'
  fontScale: number
}
