import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, Color } from 'three'
import type { Mesh } from 'three'
import { SCENE } from '../../config/scene'
import { buildTreeGeometry } from '../../lib/treeShape'
import { useTheme } from '../../theme/themeContext'

/**
 * 树冠：一整块连续网格，不是多层锥体堆叠。
 *
 * 分层锥体的问题在于侧面会形成规律台阶（像叠蛋糕），一眼就是程序生成的。
 * 真实冷杉是一个连续、边缘毛糙、带枝轮起伏的锥面 —— 形状由 lib/treeShape.ts 的
 * 轮廓函数 + 噪声决定，这里只负责把它渲染出来。
 *
 * 颜色用顶点色做三段渐变（底墨绿 → 中翠 → 顶青）：
 * 单个网格只能有一份材质，顶点色是唯一不增加 draw call 还能分层着色的办法。
 */
export function Foliage({ reducedMotion }: { reducedMotion: boolean }) {
  const { theme } = useTheme()
  const meshRef = useRef<Mesh>(null)

  const geometry = useMemo(() => {
    const geo = buildTreeGeometry()
    const position = geo.attributes.position
    const { height } = SCENE.tree

    const bottom = new Color(theme.foliage.bottom)
    const mid = new Color(theme.foliage.mid)
    const top = new Color(theme.foliage.top)
    const scratch = new Color()
    const colors = new Float32Array(position.count * 3)

    const whorls = SCENE.tree.whorls

    for (let i = 0; i < position.count; i++) {
      const t = Math.min(position.getY(i) / height, 1)
      if (t <= 0.55) scratch.lerpColors(bottom, mid, t / 0.55)
      else scratch.lerpColors(mid, top, (t - 0.55) / 0.45)

      // 枝层明暗：每层底部（枝条伸出的位置）亮，往上到层界变暗。
      // 这一笔比加几何细节更管用 —— 人眼判断"这是一层层枝条"主要靠明暗节奏，不是靠轮廓。
      const phase = t * whorls
      const frac = phase - Math.floor(phase)
      const shade = 0.78 + 0.22 * Math.pow(1 - frac, 0.8)
      scratch.multiplyScalar(shade)

      colors[i * 3] = scratch.r
      colors[i * 3 + 1] = scratch.g
      colors[i * 3 + 2] = scratch.b
    }

    geo.setAttribute('color', new BufferAttribute(colors, 3))
    return geo
    // theme 变了要整体重建顶点色，所以它是依赖项而不是空数组
  }, [theme])

  useEffect(() => {
    return () => geometry.dispose()
  }, [geometry])

  // 整棵树一个极缓慢的摆动。
  // 不做每层独立摆动是因为现在只有一个网格了，而且"整棵树被风吹"比"每层各转各的"更真实。
  useFrame((state) => {
    const mesh = meshRef.current
    if (!mesh || reducedMotion) return
    const time = state.clock.elapsedTime
    mesh.rotation.z = Math.sin(time * 0.42) * 0.007
    mesh.rotation.x = Math.cos(time * 0.36) * 0.005
  })

  return (
    <mesh ref={meshRef} geometry={geometry}>
      <meshStandardMaterial
        vertexColors
        roughness={0.86}
        metalness={0.03}
        flatShading
        // 暗部补一点绿，否则背光面会黑成一团
        emissive={theme.foliage.emissive}
        emissiveIntensity={theme.foliage.emissiveIntensity}
      />
    </mesh>
  )
}
