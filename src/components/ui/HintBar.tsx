import { useEffect, useState } from 'react'

/**
 * 底部操作提示。几秒后自己淡出 —— 提示的目的达到就够了，
 * 一直挂在屏幕上会显得像没做完的原型。
 */
export function HintBar() {
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), 8000)
    return () => clearTimeout(timer)
  }, [])

  return (
    <div className={`hint${visible ? ' is-visible' : ''}`}>
      <span>拖动旋转</span>
      <i />
      <span>滚轮缩放</span>
      <i />
      <span>点击树身开灯</span>
    </div>
  )
}
