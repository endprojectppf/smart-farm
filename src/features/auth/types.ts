import type { User } from '@supabase/supabase-js'
import type { Profile } from '../../types/db'

export type AuthTab = 'login' | 'register'

export interface LoginInput {
  email: string
  password: string
}

export interface RegisterInput {
  fullName: string
  email: string
  password: string
  confirmPassword: string
}

export interface AuthContextValue {
  user: User | null
  profile: Profile | null
  isAdmin: boolean
  loading: boolean
  profileError: string | null
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
}
