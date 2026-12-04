/**
 * 全场景可调参数。调效果只改这个文件，不翻组件。
 * 单位约定：1 单位 ≈ 0.5 米，地面 y = 0。
 */

export const SCENE = {
  /** 树 */
  tree: {
    height: 6.4, // 总高
    baseRadius: 1.95, // 底部半径
    /** 圆周分段：越小越棱角分明（低多边形味道），20~24 是"有面感但不粗糙"的区间 */
    segments: 18,
    /** 高度分段：只影响轮廓的平滑度，别调太高，高了就变成光滑圆锥，失去低多边形质感 */
    rings: 28,
    /** 枝轮起伏的数量：让轮廓有"枝叶一层层长出来"的暗示，但不形成台阶 */
    whorls: 15,
    /** 表面扰动幅度：0.06 很克制，0.14 就开始像毛球了 */
    roughness: 0.16,
    trunkHeight: 0.9,
    trunkRadius: 0.2,
    seed: 20261225, // 随机种子：固定后每次刷新树形一致，调参不吐血
  },

  /** 装饰球 */
  ornaments: {
    count: 96,
    minT: 0.16, // 在单层锥面上的起始位置（0=层底，1=层尖）
    maxT: 0.88,
    radius: 0.1,
    hoverScale: 1.4,
    /** 磁吸涟漪：被悬停的球周围这个半径内的邻居会被带起来 */
    rippleRadius: 0.58,
    rippleAmount: 0.45,
    /** 通电时每颗球弹一下的幅度 */
    lightBounce: 0.28,
    glowIdle: 0.16, // 常亮时 emissiveIntensity
    glowOn: 0.62, // 开灯后
    breatheSpeed: 0.8,
    breatheAmount: 0.08,
  },

  /** 树顶星 */
  star: {
    outerRadius: 0.42,
    innerRadius: 0.18,
    depth: 0.09,
    spinSpeed: 0.35, // rad/s
    haloSize: 0.92,
    pulseSpeed: 2.5,
    pulseAmount: 0.1,
    offsetY: 0.12, // 相对树顶的抬高
  },

  /** 相机与控制器 */
  camera: {
    position: [0, 3.9, 12.6] as [number, number, number],
    target: [0, 3.2, 0] as [number, number, number],
    fov: 40,
    minDistance: 7.5,
    maxDistance: 20,
    // 限位是关键：不允许转到地底或正上方，否则瞬间穿帮
    minPolarAngle: Math.PI * 0.36,
    maxPolarAngle: Math.PI * 0.53,
  },

  controls: {
    dampingFactor: 0.06,
    autoRotateSpeed: 0.55,
    idleDelay: 3000, // 停手多久后恢复自转
  },

  /** 鼠标视差 */
  parallax: {
    treeTilt: 0.022, // 整棵树的倾角（rad）
    cameraOffset: 0.16, // 相机横向偏移
    damping: 3.2, // 越大跟手越快
  },

  /** 雪花 */
  snow: {
    count: 3200,
    area: 26, // 分布半径
    spawnHeight: 15,
    fallSpeed: 1.3,
    driftAmount: 0.6,
    size: 0.06,
  },

  /** 远景星空 */
  skydome: {
    count: 240,
    radius: 42,
    size: 0.09,
  },

  /** 地面 */
  ground: {
    size: 80,
    reflect: false, // 移动端建议 false
  },

  /** 雾：让远处雪地和背景溶掉，制造纵深 */
  fog: {
    near: 12,
    far: 30,
  },

  /** 后处理。threshold 是这套参数里最关键的：调低会让整棵树都进 Bloom，画面直接烧掉 */
  bloom: {
    intensity: 0.55,
    threshold: 0.78,
    smoothing: 0.18,
  },

  /** 入场动画 */
  intro: {
    duration: 2.2,
    fromDistance: 13.5,
    fromY: 1.2,
    fromScale: 0.88,
  },
}
