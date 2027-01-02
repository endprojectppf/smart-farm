import type { User } from '@supabase/supabase-js'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { isSupabaseConfigured, supabase } from '../../../lib/supabase'
import type { Profile } from '../../../types/db'
import { getOrCreateProfile, mapAuthError, signOutUser } from '../api'
import { AuthContext } from './authContextDef'

// ตัวจัดการสถานะการเข้าสู่ระบบและข้อมูลโปรไฟล์ทั้งแอป
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured)
  const [profileLoading, setProfileLoading] = useState<boolean>(false)
  const [profileError, setProfileError] = useState<string | null>(null)

  const sessionSeqRef = useRef(0)

  const loadProfile = useCallback(async (targetUser: User, seq?: number) => {
    setProfileLoading(true)
    setProfileError(null)
    try {
      const data = await getOrCreateProfile(targetUser)
      if (seq !== undefined && seq !== sessionSeqRef.current) return
      setProfile(data)
    } catch (err) {
      if (seq !== undefined && seq !== sessionSeqRef.current) return
      setProfileError(mapAuthError(err))
    } finally {
      if (seq === undefined || seq === sessionSeqRef.current) {
        setProfileLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured) return

    let active = true

    const syncSessionUser = (nextUser: User | null) => {
      const seq = ++sessionSeqRef.current
      setUser(nextUser)
      if (!nextUser) {
        setProfile(null)
        setProfileError(null)
        setProfileLoading(false)
      } else {
        void loadProfile(nextUser, seq)
      }
    }

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      syncSessionUser(data.session?.user ?? null)
      setAuthLoading(false)
    })

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return
      syncSessionUser(session?.user ?? null)
    })

    return () => {
      active = false
      subscription.subscription.unsubscribe()
    }
  }, [loadProfile])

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
