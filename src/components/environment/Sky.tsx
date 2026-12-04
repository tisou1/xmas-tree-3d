import { useMemo } from 'react'
import { SCENE } from '../../config/scene'
import { mulberry32, randRange } from '../../lib/random'
import { useTheme } from '../../theme/themeContext'

/**
 * 远景星点。只负责"上方有星星"这个信息，不追求真实。
 * 半径故意压在雾的 far 之外、同时关掉 material 的 fog，否则会被雾整个吃掉。
 */
export function Sky() {
  const { theme } = useTheme()

  const positions = useMemo(() => {
    const rng = mulberry32(SCENE.tree.seed + 512)
    const { count, radius } = SCENE.skydome
    const array = new Float32Array(count * 3)

    for (let i = 0; i < count; i++) {
      // 球面上随机取点，只保留上半部分，下半部分在地面以下看不见
      const theta = rng() * Math.PI * 2
      const phi = Math.acos(randRange(rng, 0.05, 0.85))
      const r = radius * randRange(rng, 0.9, 1.05)

      array[i * 3] = Math.sin(phi) * Math.cos(theta) * r
      array[i * 3 + 1] = Math.cos(phi) * r
      array[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r
    }

    return array
  }, [])

  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={SCENE.skydome.size}
        color={theme.sky.stars}
        sizeAttenuation
        transparent
        opacity={theme.sky.starOpacity}
        depthWrite={false}
        fog={false}
        toneMapped={false}
      />
    </points>
  )
}
