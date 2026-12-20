import type { User } from '@supabase/supabase-js'
import { createContext, useCallback, useEffect, useState, type ReactNode } from 'react'
import { isSupabaseConfigured, supabase } from '../../../lib/supabase'
import type { Profile } from '../../../types/db'
import { getOrCreateProfile, mapAuthError, signOutUser } from '../api'
import type { AuthContextValue } from '../types'

export const AuthContext = createContext<AuthContextValue | null>(null)

// ตัวจัดการสถานะการเข้าสู่ระบบและข้อมูลโปรไฟล์ทั้งแอป
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured)
  const [profileLoading, setProfileLoading] = useState<boolean>(false)
  const [profileError, setProfileError] = useState<string | null>(null)

  const loadProfile = useCallback(async (targetUser: User) => {
    setProfileLoading(true)
    setProfileError(null)
    try {
      const data = await getOrCreateProfile(targetUser)
      setProfile(data)
    } catch (err) {
      setProfileError(mapAuthError(err))
    } finally {
      setProfileLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured) return

    let active = true

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      const nextUser = data.session?.user ?? null
      setUser(nextUser)
      if (nextUser) {
        setProfileLoading(true)
      }
      setAuthLoading(false)
    })

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return
      const nextUser = session?.user ?? null
      setUser(nextUser)
      if (!nextUser) {
        setProfile(null)
        setProfileError(null)
        setProfileLoading(false)
      } else {
        setProfileLoading(true)
      }
    })

    return () => {
      active = false
      subscription.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!user) return
    void loadProfile(user)
  }, [user, loadProfile])

  const refreshProfile = useCallback(async () => {
    if (!user) return
    await loadProfile(user)
  }, [user, loadProfile])

  const signOut = useCallback(async () => {
    await signOutUser()
    setUser(null)
    setProfile(null)
    setProfileError(null)
  }, [])

  const loading = authLoading || profileLoading
  const isAdmin = profile?.role === 'admin'

  return (
    <AuthContext.Provider
      value={{ user, profile, isAdmin, loading, profileError, signOut, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  )
}
