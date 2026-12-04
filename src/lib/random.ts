/**
 * 固定种子的伪随机数。
 * 三维场景里为什么要这个：装饰球、雪花、层旋转角如果每帧/每次刷新都随机，
 * 调参时会疯掉——你永远无法确认"刚才那个位置"到底好不好看。
 * 固定种子 = 每次刷新得到同一棵树，改参数才有可比性。
 */

export function mulberry32(seed: number) {
  let a = seed >>> 0
  return function random() {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 在 [min, max) 区间取值 */
export function randRange(rng: () => number, min: number, max: number) {
  return min + rng() * (max - min)
}
