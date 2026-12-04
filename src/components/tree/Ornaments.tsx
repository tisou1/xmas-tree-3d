import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { ThreeEvent } from '@react-three/fiber'
import { MathUtils, Object3D } from 'three'
import type { InstancedMesh, MeshStandardMaterial } from 'three'
import type { RefObject } from 'react'
import { SCENE } from '../../config/scene'
import { buildOrnaments, getTreeTopY } from '../../lib/treeLayout'
import type { OrnamentPlacement } from '../../lib/treeLayout'
import { lightState, requestBurst } from '../../lib/sharedState'
import { useTheme } from '../../theme/themeContext'

/**
 * 跨组共享的悬停状态。
 *
 * 为什么要共享：每组球是独立的 InstancedMesh，各自只能感知自己身上的悬停。
 * 但"涟漪"效果需要邻居组也被带动，所以把当前悬停的球（组号 + 位置）提到父级。
 */
interface HoverState {
  group: number
  index: number
  x: number
  y: number
  z: number
}

const HOVER_NONE: HoverState = { group: -1, index: -1, x: 0, y: 0, z: 0 }

interface GroupProps {
  items: OrnamentPlacement[]
  color: string
  groupIndex: number
  shape: 'sphere' | 'faceted'
  hoverRef: RefObject<HoverState>
  reducedMotion: boolean
  phase: number
}

/**
 * 一组同色同型的装饰球，用一个 InstancedMesh 渲染。
 *
 * 为什么按组分材质而不是一个 mesh + instanceColor：
 * instanceColor 只影响 diffuse，不影响 emissive。而这里发光才是主角，
 * 分组 = 每份材质能独立控制发光色和金属度。代价只是多几个 draw call，值。
 */
function OrnamentGroup({
  items,
  color,
  groupIndex,
  shape,
  hoverRef,
  reducedMotion,
  phase,
}: GroupProps) {
  const { theme } = useTheme()
  const meshRef = useRef<InstancedMesh>(null)
  const matRef = useRef<MeshStandardMaterial>(null)
  const dummy = useMemo(() => new Object3D(), [])

  // 当前每颗球的缩放（hover / 涟漪 / 通电弹跳都叠在这一个值上）
  const scales = useRef<number[]>(items.map((item) => item.scale))
  const treeTop = useMemo(() => getTreeTopY(), [])

  // 初始化实例矩阵：只在挂载时写一次
  useEffect(() => {
    const mesh = meshRef.current
    if (!mesh) return
    items.forEach((item, i) => {
      dummy.position.set(item.position[0], item.position[1], item.position[2])
      dummy.scale.setScalar(item.scale)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [items, dummy])

  useFrame((state, delta) => {
    const mesh = meshRef.current
    if (!mesh) return

    const elapsed = state.clock.elapsedTime
    const hover = hoverRef.current
    const hovering = hover.index >= 0
    const { hoverScale, rippleRadius, rippleAmount, lightBounce } = SCENE.ornaments
    const level = lightState.level

    let dirty = false

    // 只对"正在变化"的球重写矩阵，静止的完全不动 —— 这是这类交互能跑满 60fps 的关键
    for (let i = 0; i < items.length; i++) {
      const item = items[i]
      let target = item.scale

      // 1) 磁吸涟漪：被悬停的那颗放大，附近的被带起来一点
      if (hovering) {
        if (hover.group === groupIndex && hover.index === i) {
          target *= hoverScale
        } else {
          const dx = item.position[0] - hover.x
          const dy = item.position[1] - hover.y
          const dz = item.position[2] - hover.z
          const distance = Math.sqrt(dx * dx + dy * dy + dz * dz)
          if (distance < rippleRadius) {
            const falloff = 1 - distance / rippleRadius
            target *= 1 + falloff * rippleAmount
          }
        }
      }

      // 2) 通电弹跳：按高度给每颗球一个延迟，灯从下往上"逐颗亮起"
      if (level > 0.001 && level < 0.999) {
        const delay = (item.position[1] / treeTop) * 0.5
        const local = Math.min(Math.max((level - delay) / 0.24, 0), 1)
        target *= 1 + Math.sin(local * Math.PI) * lightBounce
      }

      const current = scales.current[i]
      if (Math.abs(current - target) < 0.0008) continue

      const next = MathUtils.damp(current, target, 9, delta)
      scales.current[i] = next

      dummy.position.set(item.position[0], item.position[1], item.position[2])
      dummy.scale.setScalar(next)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      dirty = true
    }

    if (dirty) mesh.instanceMatrix.needsUpdate = true

    // 呼吸发光：整组一个相位，组间错开
    const material = matRef.current
    if (material) {
      const breathe = reducedMotion
        ? 0
        : Math.sin(elapsed * SCENE.ornaments.breatheSpeed + phase) *
          SCENE.ornaments.breatheAmount
      const glow = MathUtils.lerp(theme.ornaments.glowIdle, theme.ornaments.glowOn, level)
      material.emissiveIntensity = MathUtils.damp(
        material.emissiveIntensity,
        glow + breathe,
        4,
        delta,
      )
    }
  })

  const handleMove = (event: ThreeEvent<PointerEvent>) => {
    if (event.instanceId === undefined) return
    event.stopPropagation()
    const item = items[event.instanceId]
    hoverRef.current = {
      group: groupIndex,
      index: event.instanceId,
      x: item.position[0],
      y: item.position[1],
      z: item.position[2],
    }
    document.body.style.cursor = 'pointer'
  }

  const handleOut = () => {
    // 只有自己还是当前悬停者时才清，否则会把别的组的悬停状态误清掉
    if (hoverRef.current.group === groupIndex) {
      hoverRef.current = HOVER_NONE
      document.body.style.cursor = ''
    }
  }

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    if (event.instanceId === undefined) return
    event.stopPropagation()
    const item = items[event.instanceId]
    hoverRef.current = {
      group: groupIndex,
      index: event.instanceId,
      x: item.position[0],
      y: item.position[1],
      z: item.position[2],
    }
    // 爆发点用射线交点（世界坐标），不用球的局部坐标：
    // 整棵树有视差旋转，直接用局部坐标粒子会飘到树外面
    requestBurst(event.point.x, event.point.y, event.point.z, color, 0.9)
  }

  if (items.length === 0) return null

  const radius = SCENE.ornaments.radius

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, items.length]}
      onPointerMove={handleMove}
      onPointerOut={handleOut}
      onClick={handleClick}
    >
      {shape === 'faceted' ? (
        // detail=1 的二十面体：42 个顶点、80 个面，配 flatShading 就是"切面玻璃"
        <icosahedronGeometry args={[radius, 1]} />
      ) : (
        <sphereGeometry args={[radius, 16, 12]} />
      )}
      <meshStandardMaterial
        ref={matRef}
        color={color}
        roughness={theme.ornaments.roughness}
        metalness={theme.ornaments.metalness}
        emissive={color}
        emissiveIntensity={theme.ornaments.glowIdle}
        flatShading={shape === 'faceted'}
        envMapIntensity={1.8}
      />
    </instancedMesh>
  )
}

export function Ornaments({ reducedMotion }: { reducedMotion: boolean }) {
  const { theme } = useTheme()
  const placements = useMemo(() => buildOrnaments(theme), [theme])
  const hoverRef = useRef<HoverState>(HOVER_NONE)

  const groups = useMemo(
    () =>
      theme.ornaments.groups.map((def, index) => ({
        def,
        items: placements.filter((placement) => placement.group === index),
      })),
    [placements, theme],
  )

  useEffect(() => {
    return () => {
      document.body.style.cursor = ''
    }
  }, [])

  return (
    <>
      {groups.map(({ def, items }, index) => (
        <OrnamentGroup
          key={`${def.shape}-${def.color}`}
          items={items}
          groupIndex={index}
          color={def.color}
          shape={def.shape}
          hoverRef={hoverRef}
          reducedMotion={reducedMotion}
          // 组间相位错开，避免所有组同时亮到峰值
          phase={index * 1.7}
        />
      ))}
    </>
  )
}
