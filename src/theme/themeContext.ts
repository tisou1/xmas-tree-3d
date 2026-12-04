import { createContext, useContext } from 'react'
import type { Theme, ThemeId } from '../config/themes'

/**
 * 主题上下文。
 *
 * 单独放在 .ts 里而不是和 Provider 一起放 .tsx：
 * 一个模块同时导出组件和非组件，会让 React Fast Refresh 无法做热替换（会整页刷新），
 * 三维项目本来就慢，热更新失效很影响调参节奏。
 */
export interface ThemeContextValue {
  theme: Theme
  themeId: ThemeId
  setThemeId: (id: ThemeId) => void
}

export const ThemeContext = createContext<ThemeContextValue | null>(null)

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useTheme 必须在 ThemeProvider 内使用')
  return value
}
