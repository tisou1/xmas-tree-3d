import { useMemo } from 'react'
import { CylinderGeometry, Float32BufferAttribute } from 'three'
import { SCENE } from '../../config/scene'
import { useTheme } from '../../theme/themeContext'

/**
 * 树底积雪堆。
 *
 * 这是最便宜的"可信度修补"：没有它，树冠会在雪地上切出一条生硬的
 * 多边形边缘（锥体底面和地面交界），一眼就看出是插进去的模型；
 * 加一圈雪堆把交界盖住，树立刻"长在雪地里"。
 *
 * 边缘用两条正弦叠加做起伏，避免变成一只扣着的奶油蛋糕。
 */
export function SnowMound() {
  const { theme } = useTheme()

  const geometry = useMemo(() => {
    const base = SCENE.tree.baseRadius
    const geo = new CylinderGeometry(
      base * 0.78, // 顶面半径：贴住树冠底部
      base * 1.14, // 底面半径：向外铺开
      0.34,
      40,
      2,
    )

    const position = geo.attributes.position
    const jittered = new Float32Array(position.count * 3)
    jittered.set(position.array as Float32Array)

    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i)
      const z = position.getZ(i)
      const y = position.getY(i)
      const angle = Math.atan2(z, x)

      // 顶面（y > 0）才有起伏，底面必须平整贴地，否则会漏缝
      const bump =
        y > 0 ? Math.sin(angle * 5.3) * 0.055 + Math.sin(angle * 11.7 + 1.3) * 0.03 : 0
      const radial = 1 + (y > 0 ? Math.sin(angle * 3.1 + 0.7) * 0.05 : 0)

      jittered[i * 3] = x * radial
      jittered[i * 3 + 1] = y + bump
      jittered[i * 3 + 2] = z * radial
    }

    geo.setAttribute('position', new Float32BufferAttribute(jittered, 3))
    geo.computeVertexNormals()
    geo.translate(0, 0.16, 0)
    return geo
  }, [])

  return (
    <mesh geometry={geometry} receiveShadow={false}>
      <meshStandardMaterial
        color={theme.ground}
        roughness={0.95}
        metalness={0}
        flatShading
      />
    </mesh>
  )
}
