import { useEffect, useState } from 'react'

/**
 * 读系统的"减少动效"设置。
 * 为真时应当：关自动旋转、雪花减量、入场动画退化为淡入。
 * 这是无障碍底线，不是可选项。
 */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  )

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReduced(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  return reduced
}
