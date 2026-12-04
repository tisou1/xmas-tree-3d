import {
  BufferGeometry,
  Float32BufferAttribute,
  Quaternion,
  Vector3,
} from 'three'
import { SCENE } from '../config/scene'
import type { Theme } from '../config/themes'
import { mulberry32, randRange } from './random'
import { treeProfile, treeRadiusAt } from './treeShape'

/**
 * 针叶层。
 *
 * 参考真实冷杉：树不是一整块绿锥面，而是一层层枝条上密布细长的针叶，
 * 剪影的毛糙感来自成千上万片叶子的尖端，不是来自锥面的噪声。
 *
 * 做法：一片叶子 = 一个十字交叉的细长条（12 三角面，带一点前弯），
 * 全部塞进 InstancedMesh。约 1.3 万片叶子 = 2 个 draw call（按颜色分两组）。
 * 这是本项目唯一"用数量堆真实感"的地方，也是性价比最高的一处 ——
 * 它一个人顶掉了之前所有噪声调参的活儿。
 */

/** 叶片在高度上的分布环数。环越多越均匀，但实例数也要跟着涨 */
const RING_COUNT = 66
/** 每单位轮廓半径上放多少片叶子。改这个数就是改整体密度 */
const DENSITY = 224

const UP = new Vector3(0, 1, 0)

export interface NeedleField {
  positions: Float32Array
  quaternions: Float32Array
  scales: Float32Array
  /** 0 = 主叶色，1 = 提亮色/雪霜 */
  groups: Uint8Array
  count: number
  counts: [number, number]
}

/**
 * 单片针叶的几何体。
 *
 * 局部坐标约定：长度沿 +Y，从 0 到 1；宽度在 X 轴，根部 1 单位宽、尖端收成一点；
 * Z 方向做一点前弯，让叶子不是死板的直片 —— 直片在侧光下会像塑料碎片。
 * 顶点色从根到尖做 0.66 → 1.08 的提亮，这是叶子有"透光感"的关键一笔。
 */
export function buildNeedleGeometry() {
  const segments = 3
  const positions: number[] = []
  const colors: number[] = []
  const indices: number[] = []

  /**
   * 两片十字交叉。
   *
   * 为什么不是单片：单片薄叶在侧对镜头时投影面积是 0，视觉上直接消失。
   * 随机翻滚之后总有一定比例的叶子正好侧对镜头，画面上就是一片一片的"空洞"，
   * 于是整棵树看起来像撒了点绿色纸屑的锥体。
   * 交叉两片互相补位，任何角度都至少有半边朝向镜头 —— 三角面翻倍，但覆盖率翻的不止一倍。
   */
  for (const crossed of [false, true]) {
    const base = positions.length / 3

    for (let i = 0; i <= segments; i++) {
      const f = i / segments
      // 尖端留 0.02 而不是 0：完全为 0 会让最后一圈三角形退化，法线算出来是 NaN
      const halfWidth = Math.max(0.5 * (1 - Math.pow(f, 1.7)), 0.02)
      const bend = Math.sin(f * Math.PI * 0.85) * 0.14

      // 交叉片绕 Y 轴转 90°：(x, y, z) → (z, y, -x)
      const ax = crossed ? bend : -halfWidth
      const az = crossed ? halfWidth : bend
      const bx = crossed ? bend : halfWidth
      const bz = crossed ? -halfWidth : bend

      positions.push(ax, f, az, bx, f, bz)

      const shade = 0.66 + 0.42 * Math.pow(f, 0.7)
      colors.push(shade, shade, shade, shade, shade, shade)
    }

    for (let i = 0; i < segments; i++) {
      const a = base + i * 2
      const b = a + 1
      const c = a + 2
      const d = a + 3
      indices.push(a, c, b, b, c, d)
    }
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

/**
 * 生成整棵树的针叶分布。
 * 半径全部从 treeShape 取，所以叶子和树冠、装饰球、灯串贴在同一个表面上 ——
 * 这一点比任何一个单独的参数都重要，四条东西各算各的必然穿帮。
 */
export function buildNeedleField(theme: Theme): NeedleField {
  const { height, seed } = SCENE.tree
  const rng = mulberry32(seed + 913)

  const positions: number[] = []
  const quaternions: number[] = []
  const scales: number[] = []
  const groups: number[] = []

  const align = new Quaternion()
  const roll = new Quaternion()
  const direction = new Vector3()
  const radial = new Vector3()
  const tangent = new Vector3()

  for (let ring = 0; ring <= RING_COUNT; ring++) {
    // 起点比锥体网格（0.04）还低一点：最下面一圈叶子要往下垂，
    // 盖住锥壳底边，否则树底会露出一圈没有叶子的光滑锥面，像被剥了皮
    const t = 0.022 + (ring / RING_COUNT) * 0.958
    const y = t * height
    // 按轮廓半径决定这一环放几片：树底周长长，叶子自然多，
    // 均匀撒点会让树底变稀、看起来像被剃过。
    const perRing = Math.max(Math.round(DENSITY * treeProfile(t)), 2)

    for (let k = 0; k < perRing; k++) {
      // 每环旋转一个固定偏移，环与环之间错开，避免形成整齐的竖直条纹
      const angle =
        (k / perRing) * Math.PI * 2 + ring * 0.68 + randRange(rng, -0.06, 0.06)

      const radius = treeRadiusAt(t, angle)
      // 0.88：叶根埋进锥面内部，这样看不到"插进去"的接缝
      const baseRadius = radius * 0.9

      const cos = Math.cos(angle)
      const sin = Math.sin(angle)

      // 叶片从锥面往外长，同时带随机的上下偏角：
      // 全朝一个方向会像刺猬，随机上下才是枝叶的蓬松感
      const upBias = randRange(rng, -0.5, 0.7)
      const swing = randRange(rng, -0.4, 0.4)

      radial.set(cos, 0, sin)
      tangent.set(-sin, 0, cos)
      direction
        .copy(radial)
        .addScaledVector(UP, upBias)
        .addScaledVector(tangent, swing)
        .normalize()
      // 整体下垂：树上的叶子受重力，末端都朝下偏一点。
      // 但底部要减量 —— 底部枝条本来是横向舒展的，下垂太狠会和上层叶片一起
      // 在树根堆成一圈乱草，剪影直接失去锥形轮廓。
      direction.y -= 0.14 * (0.35 + t * 0.9)

      // 单片叶子长度：树底长、树顶短，和真实树的叶片尺度变化一致。
      // 最下 14% 再额外收一档：那一带每环叶片数最多（半径最大），
      // 密度和长度叠在一起会炸出一圈蓬边，收短后树底才收得回去。
      const skirtScale = t < 0.14 ? 0.76 + (t / 0.14) * 0.24 : 1
      const length = randRange(rng, 0.17, 0.27) * (1.06 - t * 0.5) * skirtScale
      // 长宽比 ≈ 1 : 0.4：冷杉针叶本来就是细长条。
      // 太宽（>0.5）会变成小圆片，看着像贴了一层绿鳞；
      // 太细（<0.28）单片投影面积太小，即使密度拉满也还是会透光见缝。
      const width = length * randRange(rng, 0.34, 0.46)

      align.setFromUnitVectors(UP, direction.normalize())
      // 绕自身长轴随机翻滚，让叶面朝向均匀分布，
      // 否则整片叶子都朝同一个方向，反光会连成一片，看起来像金属鳞
      roll.setFromAxisAngle(UP, rng() * Math.PI * 2)
      align.multiply(roll)

      positions.push(cos * baseRadius, y, sin * baseRadius)
      quaternions.push(align.x, align.y, align.z, align.w)
      scales.push(width, length, width)

      groups.push(rng() < theme.needles.mix ? 1 : 0)
    }
  }

  const count = groups.length
  let second = 0
  for (let i = 0; i < count; i++) if (groups[i] === 1) second++

  return {
    positions: new Float32Array(positions),
    quaternions: new Float32Array(quaternions),
    scales: new Float32Array(scales),
    groups: new Uint8Array(groups),
    count,
    counts: [count - second, second],
  }
}
