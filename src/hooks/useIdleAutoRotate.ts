import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * 空闲自动旋转：停手一段时间后恢复自转，一动就停。
 * 返回的三个属性直接展开给 <OrbitControls /> 即可。
 *
 * 为什么不自己管 controls 实例：drei 的 OrbitControls 已经暴露了 onStart / onEnd，
 * 用它自己的事件最准（能覆盖拖拽、滚轮、触摸全场景）。
 */
export function useIdleAutoRotate(delay: number, enabled = true) {
  const [autoRotate, setAutoRotate] = useState(enabled)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clear = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current)
      timer.current = null
    }
  }, [])

  const onStart = useCallback(() => {
    clear()
    setAutoRotate(false)
  }, [clear])

  const onEnd = useCallback(() => {
    if (!enabled) return
    clear()
    timer.current = setTimeout(() => setAutoRotate(true), delay)
  }, [clear, delay, enabled])

  // enabled 变 false 时只清定时器，不在这里 setState：
  // 自转开关直接由返回值派生，少一次额外渲染
  useEffect(() => {
    if (!enabled) clear()
  }, [enabled, clear])

  useEffect(() => clear, [clear])

  return { autoRotate: enabled && autoRotate, onStart, onEnd }
}
