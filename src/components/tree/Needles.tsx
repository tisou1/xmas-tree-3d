import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { DoubleSide, Matrix4, Quaternion, Vector3 } from 'three'
import type { Group, InstancedMesh } from 'three'
import { buildNeedleField, buildNeedleGeometry } from '../../lib/needleField'
import { useTheme } from '../../theme/themeContext'

/**
 * 针叶层：整棵树最"贵"也最值的一处细节。
 *
 * 视觉上它做的是三件事：
 * 1. 撑出毛糙的剪影 —— 树边缘不再是一条数学曲线，是几千片叶尖；
 * 2. 近看有层次 —— 单色锥面近看就是塑料，叶片之间有真实的前后遮挡；
 * 3. 承接光照 —— 每片叶子朝向不同，受光面千差万别，树体立刻有了体积。
 *
 * 性能上：4800 片叶子按颜色拆成 2 个 InstancedMesh，2 个 draw call。
 * 实例矩阵只在挂载时算一次，之后一帧都不碰 —— 这是它能随便用的前提。
 */

interface BatchProps {
  field: ReturnType<typeof buildNeedleField>
  indices: number[]
  color: string
  emissive: string
  emissiveIntensity: number
  geometry: ReturnType<typeof buildNeedleGeometry>
}

const matrix = new Matrix4()
const position = new Vector3()
const quaternion = new Quaternion()
const scale = new Vector3()

function NeedleBatch({
  field,
  indices,
  color,
  emissive,
  emissiveIntensity,
  geometry,
}: BatchProps) {
  const meshRef = useRef<InstancedMesh>(null)

  useEffect(() => {
    const mesh = meshRef.current
    if (!mesh) return

    for (let i = 0; i < indices.length; i++) {
      const src = indices[i]
      position.fromArray(field.positions, src * 3)
      quaternion.fromArray(field.quaternions, src * 4)
      scale.fromArray(field.scales, src * 3)

      matrix.compose(position, quaternion, scale)
      mesh.setMatrixAt(i, matrix)
    }

    mesh.instanceMatrix.needsUpdate = true
    // 不算包围球的话，相机一转到侧面整片叶子就会消失（被视锥剔除）
    mesh.computeBoundingSphere()
  }, [field, indices])

  if (indices.length === 0) return null

  return (
    <instancedMesh ref={meshRef} args={[geometry, undefined, indices.length]}>
      <meshStandardMaterial
        color={color}
        vertexColors
        // 叶片是单层薄片，必须双面，否则从背面看是空的（会出现"破洞"）
        side={DoubleSide}
        roughness={0.84}
        metalness={0.02}
        flatShading
        emissive={emissive}
        emissiveIntensity={emissiveIntensity}
      />
    </instancedMesh>
  )
}

export function Needles({ reducedMotion }: { reducedMotion: boolean }) {
  const { theme } = useTheme()
  const groupRef = useRef<Group>(null)

  const field = useMemo(() => buildNeedleField(theme), [theme])
  const geometry = useMemo(() => buildNeedleGeometry(), [])

  const batches = useMemo(() => {
    const buckets: number[][] = [[], []]
    for (let i = 0; i < field.count; i++) buckets[field.groups[i]].push(i)
    return buckets
  }, [field])

  useEffect(() => {
    return () => geometry.dispose()
  }, [geometry])

  // 和树冠用同一个摆动函数、同一个相位：两层必须一起动，
  // 否则叶子会在锥面里穿来穿去，一闪就能看出来。
  useFrame((state) => {
    const group = groupRef.current
    if (!group || reducedMotion) return
    const time = state.clock.elapsedTime
    group.rotation.z = Math.sin(time * 0.42) * 0.007
    group.rotation.x = Math.cos(time * 0.36) * 0.005
  })

  return (
    <group ref={groupRef}>
      <NeedleBatch
        field={field}
        indices={batches[0]}
        color={theme.needles.colors[0]}
        emissive={theme.needles.emissive}
        emissiveIntensity={theme.needles.emissiveIntensity}
        geometry={geometry}
      />
      <NeedleBatch
        field={field}
        indices={batches[1]}
        color={theme.needles.colors[1]}
        emissive={theme.needles.emissive}
        emissiveIntensity={theme.needles.emissiveIntensity * 1.25}
        geometry={geometry}
      />
    </group>
  )
}
