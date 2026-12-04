import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  CylinderGeometry,
  LatheGeometry,
  MathUtils,
  Object3D,
  Quaternion,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { InstancedMesh, MeshStandardMaterial } from 'three'
import { SCENE } from '../../config/scene'
import { mulberry32, randRange } from '../../lib/random'
import { treeRadiusAt } from '../../lib/treeShape'
import { lightState } from '../../lib/sharedState'
import { useTheme } from '../../theme/themeContext'

/**
 * 灯笼。参考图里挂了一圈镂空金属灯笼，是"手作感"的主要来源之一。
 *
 * 造型用 LatheGeometry 一次旋转成型：给一条侧剖轮廓线，绕 Y 轴转一圈。
 * 这是做灯罩、花瓶这类旋转体最省事的方式 —— 不用建模，改轮廓点就能改造型。
 *
 * 拆两份材质：灯罩（自发光、半透感）和金属骨架（金属反射）。
 * 两者都用一个 InstancedMesh，所以 8 个灯笼总共只花 2 个 draw call。
 */

/** 灯笼侧剖轮廓：从底到顶，x 是半径，y 是高度 */
const LANTERN_PROFILE = [
  new Vector2(0.058, -0.152),
  new Vector2(0.078, -0.14),
  new Vector2(0.1, -0.08),
  new Vector2(0.108, -0.01),
  new Vector2(0.102, 0.055),
  new Vector2(0.08, 0.11),
  new Vector2(0.05, 0.142),
  new Vector2(0.038, 0.152),
]

function buildGlassGeometry() {
  const geometry = new LatheGeometry(LANTERN_PROFILE, 16)
  geometry.computeVertexNormals()
  return geometry
}

/**
 * 金属件：上下两道箍、六根笼骨、提环、吊绳。
 *
 * 笼骨是"这是灯笼"的唯一证据 —— 只有发光灯罩的话，渲染出来就是一颗发光的蛋。
 * 六根细柱的代价是 6 × 12 个三角面，换来的辨识度完全是另一个量级。
 */
const RIB_COUNT = 6

function buildFrameGeometry() {
  const parts = []

  const bottom = new TorusGeometry(0.062, 0.014, 5, 16)
  bottom.rotateX(Math.PI / 2)
  bottom.translate(0, -0.142, 0)
  parts.push(bottom)

  const top = new TorusGeometry(0.038, 0.011, 5, 14)
  top.rotateX(Math.PI / 2)
  top.translate(0, 0.128, 0)
  parts.push(top)

  // 笼骨：贴在灯罩最鼓的那一圈外侧，略微外倾贴合曲面
  for (let i = 0; i < RIB_COUNT; i++) {
    const angle = (i / RIB_COUNT) * Math.PI * 2
    const rib = new CylinderGeometry(0.0075, 0.0075, 0.25, 4)
    rib.translate(0, 0, 0.104)
    rib.rotateY(angle)
    rib.translate(0, 0.0, 0)
    parts.push(rib)
  }

  // 半圈提环：Math.PI 让圆环只画一半，正好是一个拱
  const handle = new TorusGeometry(0.05, 0.007, 5, 12, Math.PI)
  handle.translate(0, 0.148, 0)
  parts.push(handle)

  const string = new CylinderGeometry(0.004, 0.004, 0.22, 4)
  string.translate(0, 0.31, 0)
  parts.push(string)

  const merged = mergeGeometries(parts, false)
  parts.forEach((part) => part.dispose())
  merged.computeBoundingSphere()
  return merged
}

interface LanternPlacement {
  position: Vector3
  quaternion: Quaternion
  scale: number
}

function buildLanterns(count: number, seed: number): LanternPlacement[] {
  const rng = mulberry32(seed + 733)
  const { height } = SCENE.tree
  const out: LanternPlacement[] = []

  for (let i = 0; i < count; i++) {
    // 均匀铺在树的下半部：灯笼重，挂太高不符合物理直觉，也会挡住树顶星
    const t = 0.14 + (i / Math.max(count, 1)) * 0.5 + randRange(rng, -0.03, 0.03)
    const angle = (i / count) * Math.PI * 2 + randRange(rng, -0.25, 0.25)
    // 1.26：灯笼挂在枝条末端，必须探出针叶层。原来按 1.02 挂，
    // 灯笼垂直下垂的位置正好落在更宽的下层树冠里，整批都看不见
    const radius = treeRadiusAt(t, angle) * 1.16

    const outward = new Vector3(Math.cos(angle), 0, Math.sin(angle))
    // 吊绳顶端（接在枝条上），灯笼本体从 t 的高度往下挂
    const y = t * height

    out.push({
      position: new Vector3(outward.x * radius, y - 0.18, outward.z * radius),
      // 只绕 Y 转，让提环平面和切线对齐 —— 灯笼本身是旋转体，转多了看不出差别
      quaternion: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -angle),
      scale: randRange(rng, 1.02, 1.32),
    })
  }

  return out
}

export function Lanterns() {
  const { theme } = useTheme()
  const glassRef = useRef<InstancedMesh>(null)
  const frameRef = useRef<InstancedMesh>(null)
  const glassMatRef = useRef<MeshStandardMaterial>(null)
  const dummy = useMemo(() => new Object3D(), [])

  const glassGeometry = useMemo(() => buildGlassGeometry(), [])
  const frameGeometry = useMemo(() => buildFrameGeometry(), [])
  const placement = useMemo(
    () => buildLanterns(theme.lantern.count, SCENE.tree.seed),
    [theme.lantern.count],
  )

  useEffect(() => {
    const write = (mesh: InstancedMesh | null) => {
      if (!mesh) return
      placement.forEach((item, i) => {
        dummy.position.copy(item.position)
        dummy.quaternion.copy(item.quaternion)
        dummy.scale.setScalar(item.scale)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
      })
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
    write(glassRef.current)
    write(frameRef.current)
  }, [placement, dummy])

  useEffect(() => {
    return () => {
      glassGeometry.dispose()
      frameGeometry.dispose()
    }
  }, [glassGeometry, frameGeometry])

  // 烛火闪烁：频率刻意取质数比，避免和灯串的闪烁同频 —— 同频的话两处会一起呼吸，很假
  useFrame((state, delta) => {
    const material = glassMatRef.current
    if (!material) return
    const t = state.clock.elapsedTime
    const flicker = 0.86 + Math.sin(t * 3.7) * 0.09 + Math.sin(t * 7.3) * 0.05
    const target = MathUtils.lerp(0.28, 1.15, lightState.level) * flicker
    material.emissiveIntensity = MathUtils.damp(material.emissiveIntensity, target, 6, delta)
  })

  return (
    <group>
      <instancedMesh ref={glassRef} args={[glassGeometry, undefined, placement.length]}>
        <meshStandardMaterial
          ref={glassMatRef}
          color={theme.lantern.glass}
          emissive={theme.lantern.glass}
          emissiveIntensity={1.0}
          roughness={0.42}
          metalness={0}
          // 灯罩不写 transparent：透明物体要排序，十几盏灯互相遮挡时会出现闪烁，
          // 用自发光 + Bloom 表现"里面点着蜡烛"已经足够，还省一次排序
          toneMapped
        />
      </instancedMesh>

      <instancedMesh ref={frameRef} args={[frameGeometry, undefined, placement.length]}>
        <meshStandardMaterial
          color={theme.lantern.metal}
          metalness={0.85}
          roughness={0.32}
          envMapIntensity={1.6}
        />
      </instancedMesh>
    </group>
  )
}
