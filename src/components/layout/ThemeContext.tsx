import { createContext, useEffect, useState, type ReactNode } from 'react'

export type ThemeMode = 'light' | 'dark'
export type FontScalePreset = 'small' | 'medium' | 'large'

const FONT_SCALE_MAP: Record<FontScalePreset, number> = {
  small: 0.9,
  medium: 1,
  large: 1.15,
}

const THEME_STORAGE_KEY = 'smart-farm-theme'
const FONT_STORAGE_KEY = 'smart-farm-font-scale'

export interface ThemeContextValue {
  theme: ThemeMode
  fontScale: FontScalePreset
  toggleTheme: () => void
  setTheme: (mode: ThemeMode) => void
  setFontScale: (preset: FontScalePreset) => void
}

export const ThemeContext = createContext<ThemeContextValue | null>(null)

function getInitialTheme(): ThemeMode {
  const saved = localStorage.getItem(THEME_STORAGE_KEY)
  if (saved === 'dark' || saved === 'light') return saved
  return 'light'
}

function getInitialFontScale(): FontScalePreset {
  const saved = localStorage.getItem(FONT_STORAGE_KEY)
  if (saved === 'small' || saved === 'medium' || saved === 'large') return saved
  return 'medium'
}

// ตัวจัดการธีม (โหมดสว่าง/มืด) และขนาดตัวอักษร (--font-scale)
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme)
  const [fontScale, setFontScale] = useState<FontScalePreset>(getInitialFontScale)

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', theme === 'dark')
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  }, [theme])

  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--font-scale', String(FONT_SCALE_MAP[fontScale]))
    localStorage.setItem(FONT_STORAGE_KEY, fontScale)
  }, [fontScale])

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
  }

  return (
    <ThemeContext.Provider value={{ theme, fontScale, toggleTheme, setTheme, setFontScale }}>
      {children}
    </ThemeContext.Provider>
  )
}
