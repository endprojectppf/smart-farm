import { AlertTriangle, Loader2, Sprout } from 'lucide-react'
import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { BackButton } from '../../../components/ui/BackButton'
import { isSupabaseConfigured } from '../../../lib/supabase'
import { useAuth } from '../hooks/useAuth'
import type { AuthTab } from '../types'
import { LoginForm } from './LoginForm'
import { ProfileView } from './ProfileView'
import { RegisterForm } from './RegisterForm'

// หน้าเข้าสู่ระบบ / สมัครสมาชิก / โปรไฟล์ (/auth)
export function AuthPage() {
  const { user, loading } = useAuth()
  const location = useLocation()
  const [tab, setTab] = useState<AuthTab>('login')

  const state = location.state as { from?: string } | null
  const redirectTo = state?.from && state.from !== '/auth' ? state.from : '/'

  if (loading) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-2 text-stone-600 dark:text-stone-300">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-700 dark:text-emerald-400" />
        <p className="text-sm">กำลังโหลดข้อมูลบัญชี...</p>
      </div>
    )
  }

  if (user) {
    return (
      <div className="space-y-4">
        <BackButton fallbackTo="/" />
        <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">บัญชีผู้ใช้งาน</h2>
        <ProfileView />
      </div>
    )
  }

  return (
    <section className="space-y-4">
      <BackButton fallbackTo="/" />
      {!isSupabaseConfigured && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <p>ยังไม่ได้ตั้งค่า Supabase ในไฟล์ .env จึงยังไม่สามารถสมัครหรือเข้าสู่ระบบได้</p>
        </div>
      )}

      <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <div className="mb-5 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            <Sprout className="h-6 w-6" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
              ผู้ช่วยประจำสวน
            </h2>
            <p className="text-sm text-stone-500 dark:text-stone-400">
              เข้าสู่ระบบเพื่อบันทึกข้อมูลสวนและติดตามอาการพืช
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="เลือกเข้าสู่ระบบหรือสมัครสมาชิก"
          className="mb-5 grid grid-cols-2 gap-1 rounded-2xl bg-stone-100 p-1 dark:bg-stone-800"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'login'}
            onClick={() => setTab('login')}
            className={[
              'min-h-[44px] rounded-xl text-sm font-semibold transition-colors',
              tab === 'login'
                ? 'bg-white text-emerald-800 shadow-sm dark:bg-stone-950 dark:text-emerald-300'
                : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100',
            ].join(' ')}
          >
            เข้าสู่ระบบ
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'register'}
            onClick={() => setTab('register')}
            className={[
              'min-h-[44px] rounded-xl text-sm font-semibold transition-colors',
              tab === 'register'
                ? 'bg-white text-emerald-800 shadow-sm dark:bg-stone-950 dark:text-emerald-300'
                : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100',
            ].join(' ')}
          >
            สมัครสมาชิก
          </button>
        </div>

        {tab === 'login' ? <LoginForm redirectTo={redirectTo} /> : <RegisterForm />}
      </div>
    </section>
  )
}
