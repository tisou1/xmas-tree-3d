import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { THEMES } from '../config/themes'
import type { ThemeId } from '../config/themes'
import { ThemeContext } from './themeContext'

const STORAGE_KEY = 'xmas-theme'

/** 从本地存储读上次选的主题，读不到或值非法就回退到经典款 */
function readInitialTheme(): ThemeId {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'classic' || saved === 'champagne') return saved
  } catch {
    // 隐私模式下 localStorage 会抛异常，静默忽略即可，不值得打断渲染
  }
  return 'classic'
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeId, setThemeIdState] = useState<ThemeId>(readInitialTheme)

  const setThemeId = useCallback((id: ThemeId) => {
    setThemeIdState(id)
    try {
      localStorage.setItem(STORAGE_KEY, id)
    } catch {
      // 存不进去不影响当前会话，忽略
    }
  }, [])

  const theme = THEMES[themeId]

  // 页面底色跟着主题走：3D 背景是画在 canvas 里的，
  // 但加载遮罩、切换瞬间的空白区是 DOM，不统一就会闪一下异色。
  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--bg', theme.pageBg)
    root.style.setProperty('--accent', theme.star)
    root.style.setProperty('--theme-fg', theme.ornaments.groups[0].color)
  }, [theme])

  const value = useMemo(
    () => ({ theme, themeId, setThemeId }),
    [theme, themeId, setThemeId],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
