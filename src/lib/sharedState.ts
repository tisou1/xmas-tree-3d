/**
 * 跨组件共享的瞬时状态。
 *
 * 为什么不用 React state：这些值每帧都在变（开灯进度、鼠标世界坐标、粒子请求），
 * 走 state 就是 60 次/秒的 re-render，性能直接吃光。
 * 用普通对象 + useFrame 里读取，是三维项目的常规做法。
 */

/**
 * 开灯进度 0~1。
 * 由 gsap 时间轴驱动，装饰球 / 灯串 / 树心灯 / 树顶星 / Bloom 全部读同一个值，
 * 这样"通电"这件事在所有元素上是同步的，不会各亮各的。
 */
export const lightState = {
  level: 1,
}

/** 鼠标在地面投影位置（xz），雪花风场把雪推开用 */
export const pointerWorld = {
  x: 0,
  z: 0,
  active: false,
}

/** 一次粒子爆发请求 */
export interface BurstRequest {
  x: number
  y: number
  z: number
  color: string
  /** 强度系数，点击装饰球用小值，点击树身用大值 */
  power?: number
}

/**
 * 爆发请求队列。Ornaments / Tree 往里面 push，SparkBurst 每帧消费并清空。
 * 用队列而不是直接调用，是为了让"触发方"完全不关心粒子系统是否存在。
 */
export const burstQueue: BurstRequest[] = []

export function requestBurst(x: number, y: number, z: number, color: string, power = 1) {
  burstQueue.push({ x, y, z, color, power })
}
