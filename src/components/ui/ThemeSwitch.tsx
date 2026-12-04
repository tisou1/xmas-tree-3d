import { THEMES, THEME_ORDER } from '../../config/themes'
import { useTheme } from '../../theme/themeContext'

/**
 * 主题切换。
 *
 * 放在 DOM 层而不是 3D 里：按钮需要键盘可达、需要 aria 语义，
 * 用 HTML 写是几十行，用 drei 的 Html 或自绘 3D 按钮要绕一大圈还丢无障碍属性。
 *
 * 每个选项前面三个小圆点是这套主题的"色卡"（叶色 / 提亮色 / 主装饰色），
 * 比纯文字标签更快让人判断切换后长什么样。
 */
export function ThemeSwitch() {
  const { themeId, setThemeId } = useTheme()
  const active = THEMES[themeId]

  return (
    <div className="theme-switch">
      <div className="theme-switch__options" role="group" aria-label="圣诞主题">
        {THEME_ORDER.map((id) => {
          const theme = THEMES[id]
          const selected = id === themeId
          return (
            <button
              key={id}
              type="button"
              className={`theme-switch__option${selected ? ' is-active' : ''}`}
              aria-pressed={selected}
              onClick={() => setThemeId(id)}
            >
              <span className="theme-switch__dots" aria-hidden="true">
                <i style={{ background: theme.needles.colors[0] }} />
                <i style={{ background: theme.needles.colors[1] }} />
                <i style={{ background: theme.ornaments.groups[0].color }} />
              </span>
              {theme.label}
            </button>
          )
        })}
      </div>
      <p className="theme-switch__note">{active.note}</p>
    </div>
  )
}
