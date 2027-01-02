import { useContext } from 'react'
import { AuthContext } from './authContextDef'

// Hook สำหรับอ่านสถานะผู้ใช้ โปรไฟล์ และสิทธิ์ admin
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth ต้องถูกเรียกใช้ภายใน AuthProvider')
  }
  return ctx
}
