import { Loader2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

function AuthLoadingBox() {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-2 text-stone-600 dark:text-stone-300">
      <Loader2 className="h-7 w-7 animate-spin text-emerald-700 dark:text-emerald-400" />
      <p className="text-sm">กำลังตรวจสอบสิทธิ์การใช้งาน...</p>
    </div>
  )
}

// ป้องกันหน้าที่ต้องเข้าสู่ระบบก่อนใช้งาน
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return <AuthLoadingBox />
  }

  if (!user) {
    return <Navigate to="/auth" state={{ from: location.pathname }} replace />
  }

  return <>{children}</>
}

// ป้องกันหน้าผู้ดูแลระบบ (ต้องเป็นผู้ใช้ที่ profiles.role === 'admin' เท่านั้น)
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, isAdmin, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return <AuthLoadingBox />
  }

  if (!user) {
    return <Navigate to="/auth" state={{ from: location.pathname }} replace />
  }

  if (!isAdmin) {
    return <Navigate to="/" replace />
  }

  return <>{children}</>
}
