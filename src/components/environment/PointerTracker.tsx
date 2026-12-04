import { useFrame, useThree } from '@react-three/fiber'
import { pointerWorld } from '../../lib/sharedState'

/**
 * 把鼠标位置换算成"地面上的一点"，写进 pointerWorld 给雪花风场用。
 *
 * 做法：从相机往鼠标方向发射线，和 y = planeY 的水平面求交。
 * 鼠标指向上方天空时 dir.y > 0，交点在相机背后，t < 0 —— 这时标记为不活跃，
 * 风场会平滑退回 0，不会因为"鼠标移到天上"而突然把雪全吹开。
 */
export function PointerTracker({ planeY = 1.6 }: { planeY?: number }) {
  const { raycaster, pointer, camera } = useThree()

  useFrame(() => {
    raycaster.setFromCamera(pointer, camera)
    const direction = raycaster.ray.direction

    if (Math.abs(direction.y) < 0.001) {
      pointerWorld.active = false
      return
    }

    const t = (planeY - raycaster.ray.origin.y) / direction.y
    if (t <= 0 || t > 200) {
      pointerWorld.active = false
      return
    }

    pointerWorld.x = raycaster.ray.origin.x + direction.x * t
    pointerWorld.z = raycaster.ray.origin.z + direction.z * t
    pointerWorld.active = true
  })

  return null
}
