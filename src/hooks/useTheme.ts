import { useContext } from 'react'
import { ThemeContext, type FontScalePreset, type ThemeMode } from '../components/layout/ThemeContext'

export type { FontScalePreset, ThemeMode }

// Hook สำหรับอ่านและเปลี่ยนโหมดมืดหรือขนาดตัวอักษร
export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) {
    throw new Error('useTheme ต้องถูกเรียกใช้ภายใน ThemeProvider')
  }
  return ctx
}
