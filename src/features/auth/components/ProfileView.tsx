import { LogOut, Mail, RefreshCw, ShieldCheck, User as UserIcon } from 'lucide-react'
import { useState } from 'react'
import { mapAuthError } from '../api'
import { useAuth } from '../hooks/useAuth'

// หน้าแสดงโปรไฟล์ผู้ใช้เมื่อเข้าสู่ระบบแล้ว
export function ProfileView() {
  const { user, profile, isAdmin, profileError, signOut, refreshProfile } = useAuth()
  const [signingOut, setSigningOut] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  if (!user) return null

  const displayName =
    profile?.full_name ||
    (typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : null) ||
    'ผู้ใช้งาน'

  const handleSignOut = async () => {
    setErrorMsg(null)
    setSigningOut(true)
    try {
      await signOut()
    } catch (err) {
      setErrorMsg(mapAuthError(err))
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <section className="space-y-4 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
      <div className="flex items-center gap-3">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          <UserIcon className="h-7 w-7" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-lg font-bold text-stone-900 dark:text-stone-100">
              {displayName}
            </h2>
            {isAdmin && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                แอดมิน
              </span>
            )}
          </div>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-stone-600 dark:text-stone-400">
            <Mail className="h-4 w-4 shrink-0" />
            <span className="truncate">{user.email}</span>
          </p>
        </div>
      </div>

      {profileError && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
          <span>{profileError}</span>
          <button
            type="button"
            onClick={() => void refreshProfile()}
            className="touch-target inline-flex shrink-0 items-center gap-1 rounded-xl bg-amber-100 px-3 text-xs font-semibold text-amber-900 dark:bg-amber-900 dark:text-amber-100"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            ลองใหม่
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
        >
          {errorMsg}
        </div>
      )}

      <button
        type="button"
        disabled={signingOut}
        onClick={() => void handleSignOut()}
        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-base font-semibold text-red-700 transition-colors hover:bg-red-100 disabled:opacity-60 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950/70"
      >
        <LogOut className="h-5 w-5" />
        <span>{signingOut ? 'กำลังออกจากระบบ...' : 'ออกจากระบบ'}</span>
      </button>
    </section>
  )
}
