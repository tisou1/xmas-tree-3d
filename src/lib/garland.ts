import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  Float32BufferAttribute,
  Matrix4,
  Quaternion,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { SCENE } from '../config/scene'
import { mulberry32, randRange } from './random'
import { treeRadiusAt } from './treeShape'

/**
 * 花环的几何生成：螺旋缎带 + 蝴蝶结。
 *
 * 从组件里拆出来的原因很实际：一个 .tsx 文件如果同时导出组件和工厂函数，
 * React Fast Refresh 会失效（每次改动都整页刷新），调三维参数时非常难受。
 */

/** 缎带沿高度的采样数。320 段已经看不出棱，再高只是白给三角面 */
const RIBBON_SAMPLES = 320

export function buildRibbonGeometry(turns: number, width: number) {
  const { height } = SCENE.tree
  const centers: Vector3[] = []
  const outwards: Vector3[] = []

  for (let i = 0; i <= RIBBON_SAMPLES; i++) {
    const p = i / RIBBON_SAMPLES
    // 上下各留一段，缎带不要顶到星星，也不要拖到雪地里
    const t = 0.1 + p * 0.8
    const angle = p * turns * Math.PI * 2 + 0.7
    // 比表面再往外 4%：缎带是绑在枝叶外面的，贴太紧会被针叶吃掉
    const radius = treeRadiusAt(t, angle) * 1.1 + 0.07

    centers.push(new Vector3(Math.cos(angle) * radius, t * height, Math.sin(angle) * radius))
    outwards.push(new Vector3(Math.cos(angle), 0, Math.sin(angle)))
  }

  const positions: number[] = []
  const indices: number[] = []
  const tangent = new Vector3()
  const side = new Vector3()
  const twistQ = new Quaternion()

  for (let i = 0; i <= RIBBON_SAMPLES; i++) {
    const p = i / RIBBON_SAMPLES
    const center = centers[i]
    const prev = centers[Math.max(i - 1, 0)]
    const next = centers[Math.min(i + 1, RIBBON_SAMPLES)]

    tangent.subVectors(next, prev).normalize()
    // 带宽方向 = 表面法线 × 切线，落在切平面内、大致竖直
    side.crossVectors(outwards[i], tangent).normalize()

    // 扭转：绕自身切线摆动，让缎带的明暗沿路径起伏
    twistQ.setFromAxisAngle(tangent, Math.sin(p * Math.PI * 2 * 2.4) * 0.09)
    side.applyQuaternion(twistQ)

    // 两端收窄，缎带头不会是一个生硬的方角
    const taper =
      p < 0.04 ? 0.45 + (p / 0.04) * 0.55 : p > 0.96 ? 0.45 + ((1 - p) / 0.04) * 0.55 : 1
    const half = width * 0.5 * taper

    positions.push(
      center.x - side.x * half,
      center.y - side.y * half,
      center.z - side.z * half,
      center.x + side.x * half,
      center.y + side.y * half,
      center.z + side.z * half,
    )
  }

  for (let i = 0; i < RIBBON_SAMPLES; i++) {
    const a = i * 2
    indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  return geometry
}

/**
 * 一个蝴蝶结：两个环 + 中心结 + 两条飘带，合并成一个几何体后实例化。
 *
 * 环用 TubeGeometry 沿闭合 CatmullRom 曲线扫出来：
 * 四个控制点在中心收成一个尖，就是布带被捏住的样子 —— 这是蝴蝶结最难糊过去的地方。
 */
function buildLoop(sign: number) {
  const curve = new CatmullRomCurve3(
    [
      new Vector3(0.012 * sign, 0, 0),
      new Vector3(0.125 * sign, 0.1, 0.012),
      new Vector3(0.25 * sign, 0.065, 0),
      new Vector3(0.29 * sign, 0, 0),
      new Vector3(0.25 * sign, -0.065, 0),
      new Vector3(0.125 * sign, -0.1, 0.012),
    ],
    true,
  )
  return new TubeGeometry(curve, 26, 0.030, 6, true)
}

export function buildBowGeometry() {
  const parts: BufferGeometry[] = [
    buildLoop(1),
    buildLoop(-1),
    new SphereGeometry(0.072, 10, 8),
  ]

  // 两条飘带：向下垂、略微外撇
  for (const sign of [1, -1]) {
    const tail = new BoxGeometry(0.095, 0.33, 0.018)
    tail.translate(0, -0.16, 0)
    tail.rotateZ(sign * 0.22)
    tail.translate(sign * 0.03, -0.02, 0.002)
    parts.push(tail)
  }

  const merged = mergeGeometries(parts, false)
  parts.forEach((part) => part.dispose())
  merged.computeBoundingSphere()
  return merged
}

export interface BowPlacement {
  position: Vector3
  quaternion: Quaternion
  scale: number
}

export function buildBows(count: number, seed: number): BowPlacement[] {
  const rng = mulberry32(seed + 401)
  const { height } = SCENE.tree
  const out: BowPlacement[] = []

  // 黄金角散开：按等差角度分会排成一条螺旋线，看着很规律
  const golden = Math.PI * (3 - Math.sqrt(5))

  for (let i = 0; i < count; i++) {
    const t = 0.18 + (i / Math.max(count - 1, 1)) * 0.62 + randRange(rng, -0.02, 0.02)
    const angle = i * golden + randRange(rng, -0.2, 0.2)
    const radius = treeRadiusAt(t, angle) * 1.13

    const outward = new Vector3(Math.cos(angle), 0, Math.sin(angle))
    const y = t * height

    const z = outward.clone()
    const yAxis = new Vector3(0, 1, 0)
    // X = Y × Z，保证是右手系，否则实例的卷绕方向会反
    const xAxis = new Vector3().crossVectors(yAxis, z).normalize()

    const basis = new Matrix4().makeBasis(xAxis, yAxis, z)
    const quaternion = new Quaternion().setFromRotationMatrix(basis)
    // 稍微低头：蝴蝶结是挂在枝条上的，正对着镜头会很"贴图"
    quaternion.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -0.1))

    out.push({
      position: new Vector3(outward.x * radius, y, outward.z * radius),
      quaternion,
      scale: randRange(rng, 0.95, 1.2),
    })
  }

  return out
}

