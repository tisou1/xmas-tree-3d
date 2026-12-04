import { BufferGeometry, Float32BufferAttribute } from 'three'
import { SCENE } from '../config/scene'

/**
 * 树形数学。Foliage（网格）、Ornaments（挂球）、LightStrings（灯串）全部从这里取半径，
 * 保证三者永远贴在同一个表面上 —— 这是"看起来是一棵树"而不是"三个东西叠在一起"的前提。
 *
 * 为什么不用多层锥体堆叠：
 * 层叠的圆锥在侧面会形成规律的"台阶"，像叠蛋糕，一眼就是程序生成的。
 * 真实冷杉的轮廓是连续的、边缘毛糙的、带枝轮起伏的 —— 所以要的是"扰动的锥面"，不是"堆起来的锥体"。
 */

/** 基础轮廓：t = 0 树底，t = 1 树顶 */
export function treeProfile(t: number) {
  const { baseRadius } = SCENE.tree
  // 指数取 0.86 而不是 1：上部收窄稍慢，得到略内凹的轮廓。
  // 用 1 就是标准直边三角形（很假），小于 0.8 会变成蘑菇。
  return baseRadius * Math.pow(1 - t, 1.22)
}

/**
 * 表面扰动。三层叠加，缺一层都会露馅：
 * - drift：沿高度的低频起伏 → 轮廓不走直线（真实树的边缘永远不会笔直）
 * - ripple：角度方向的多频叠加 → 剪影毛糙，像针叶而不是光滑的塑料锥
 * - whorl：按枝轮密度的细密起伏 → 近看有枝条一层层的暗示，但幅度小到不成台阶
 */
export function treeNoise(t: number, angle: number) {
  const { roughness, whorls } = SCENE.tree

  // ① 枝层（最重要的一层）：每一层枝条在层界处向外张开、往上收窄。
  //    用锯齿波而不是正弦 —— 正弦上下对称，出来的是"波纹"；
  //    锯齿在层界有一个小幅跳变，才是枝叶层叠叠的样子。
  const phase = t * whorls
  const frac = phase - Math.floor(phase)
  const tier = (Math.pow(1 - frac, 1.15) - 0.45) * 0.55

  // ② 低频漂移：让整体轮廓不走直线
  const drift = Math.sin(t * 5.3) * 0.3 + Math.sin(t * 11.7 + 1.1) * 0.15

  // ③ 角度方向的高频毛糙 + 让层界本身也不整齐
  const ripple =
    Math.sin(angle * 7 + t * 3.1) * 0.42 +
    Math.sin(angle * 13 - t * 7.3) * 0.26 +
    Math.sin(angle * 23 + t * 11.7) * 0.18 +
    Math.sin(angle * 3 + t * 2.2) * 0.28

  return (tier * 0.9 + drift * 0.6 + ripple * 0.55) * roughness
}

/** 某高度、某角度处的表面半径（含扰动） */
export function treeRadiusAt(t: number, angle: number) {
  const profile = treeProfile(t)
  // 底部 12% 做外张裙边：最下一层枝条是下垂外铺的，不收这个会像个倒扣的桶
  const skirt = t < 0.1 ? 1 + (0.1 - t) * 0.1 : 1
  return profile * skirt * (1 + treeNoise(t, angle))
}

/**
 * 生成树冠网格。
 *
 * 单个连续网格，1 个 draw call —— 原来是 6 个锥体 6 个 draw call。
 * 低多边形感靠 segments/rings 的数量控制，不靠"分层"。
 */
export function buildTreeGeometry() {
  const { height, segments, rings } = SCENE.tree
  const positions: number[] = []
  const indices: number[] = []

  // 主体：一圈圈向上收窄的顶点环
  for (let iy = 0; iy <= rings; iy++) {
    // 起点不从 0 开始：树冠贴地会让最下一圈枝条摊在雪面上，形成一圈扁平绿毯。
    // 抬高 4% 露出一点树干，树才是"从雪里长出来"而不是"铺在地上"。
    // 顶点只到 0.985，把最后一小段留给封顶点，避免顶部退化成一堆重合点
    const t = 0.04 + (iy / rings) * 0.945
    const y = t * height

    // 最底一环向内收一点做倒角：从侧上方看过去就看不到锥体的平底边缘，
    // 那圈深绿硬边是"这是个空心壳"最大的破绽
    const taper = iy === 0 ? 0.93 : 1

    for (let ia = 0; ia < segments; ia++) {
      const angle = (ia / segments) * Math.PI * 2
      const radius = treeRadiusAt(t, angle) * taper
      // 最底下几圈让高度也参差不齐，否则树底会是一个完美的圆盘边缘，像扣了只桶
      const drop = t < 0.12 ? Math.abs(Math.sin(angle * 4.5 + 1.2)) * 0.07 : 0
      positions.push(Math.cos(angle) * radius, y - drop, Math.sin(angle) * radius)
    }
  }

  // 侧面三角形
  for (let iy = 0; iy < rings; iy++) {
    for (let ia = 0; ia < segments; ia++) {
      const next = (ia + 1) % segments
      const a = iy * segments + ia
      const b = iy * segments + next
      const c = (iy + 1) * segments + ia
      const d = (iy + 1) * segments + next
      indices.push(a, c, b)
      indices.push(b, c, d)
    }
  }

  // 封顶
  const apexIndex = positions.length / 3
  positions.push(0, height, 0)
  const lastRing = rings * segments
  for (let ia = 0; ia < segments; ia++) {
    const next = (ia + 1) % segments
    indices.push(lastRing + ia, apexIndex, lastRing + next)
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  return geometry
}
