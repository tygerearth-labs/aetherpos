'use client'
import { useState, useEffect, useCallback } from 'react'
import { applyThemeColor, THEME_COLORS, DEFAULT_THEME_COLOR } from '@/lib/theme-colors'

export { getThemeColorMap } from '@/lib/theme-colors'

const STORAGE_KEY = 'aether-theme-color'

/**
 * UX AUDIT FIX (S3) — no more accent FOUC.
 *
 * 1. Initial state is read from localStorage (cached on the last successful
 *    fetch), so the FIRST render already carries the correct accent.
 * 2. On repeat visits the pre-paint inline script in app/layout.tsx applies
 *    the accent before hydration — the hook then agrees with it.
 * 3. The network fetch only runs once and only overrides localStorage when
 *    the server value differs (e.g. accent changed on another device).
 */
export function useThemeColor() {
  const [theme, setTheme] = useState<string>(() => {
    if (typeof window === 'undefined') return DEFAULT_THEME_COLOR
    try {
      const cached = window.localStorage.getItem(STORAGE_KEY)
      return cached && THEME_COLORS[cached] ? cached : DEFAULT_THEME_COLOR
    } catch {
      return DEFAULT_THEME_COLOR
    }
  })

  useEffect(() => {
    const loadTheme = async () => {
      try {
        const res = await fetch('/api/settings')
        if (res.ok) {
          const data = await res.json()
          const next = data.themePrimaryColor || DEFAULT_THEME_COLOR
          if (next !== theme) {
            setTheme(next)
          }
          try {
            window.localStorage.setItem(STORAGE_KEY, next)
          } catch { /* private mode — cache is best-effort */ }
        }
      } catch {
        // Offline / server unreachable — keep the cached accent, no failure UI
        // needed for a cosmetic preference (deliberate degrade, not a silent
        // data failure).
      }
    }
    loadTheme()
  }, [])

  useEffect(() => {
    applyThemeColor(theme)
    try {
      window.localStorage.setItem(STORAGE_KEY, theme)
    } catch { /* best-effort */ }
  }, [theme])

  const setThemeColor = useCallback((next: string) => {
    setTheme(THEME_COLORS[next] ? next : DEFAULT_THEME_COLOR)
  }, [])

  return { theme, themeColors: THEME_COLORS[theme] || THEME_COLORS[DEFAULT_THEME_COLOR], setThemeColor }
}