export interface UpdateSettingsInput {
  userId: string
  fullName: string
  phone: string
  address: string
  theme: 'light' | 'dark'
  fontScale: number
}
