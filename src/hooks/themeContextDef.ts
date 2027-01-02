import { createContext } from 'react'

export type ThemeMode = 'light' | 'dark'
export type FontScalePreset = 'small' | 'medium' | 'large'

export interface ThemeContextValue {
  theme: ThemeMode
  fontScale: FontScalePreset
  toggleTheme: () => void
  setTheme: (mode: ThemeMode) => void
  setFontScale: (preset: FontScalePreset) => void
}

export const ThemeContext = createContext<ThemeContextValue | null>(null)
