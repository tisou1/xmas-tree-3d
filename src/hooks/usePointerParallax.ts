import { useEffect, useRef } from 'react'
import { Vector2 } from 'three'

/**
 * 归一化的鼠标位置 [-1, 1]。
 * 注意：这里只负责采集，不做平滑——平滑必须放在 useFrame 里用 damp 做，
 * 直接在事件里赋值会跟着鼠标抖动，看起来像在抽筋。
 */
export function usePointerParallax() {
  const pointer = useRef(new Vector2())

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      pointer.current.set(
        (event.clientX / window.innerWidth) * 2 - 1,
        -((event.clientY / window.innerHeight) * 2 - 1),
      )
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  return pointer
}
