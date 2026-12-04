import { SCENE } from '../config/scene'
import type { Theme } from '../config/themes'
import { mulberry32, randRange } from './random'
import { treeRadiusAt } from './treeShape'

/**
 * 树上的"附着物"（装饰球）的分布。
 * 半径统一从 treeShape 取，所以球一定贴着树的实际表面，不会浮空也不会陷进去。
 *
 * 分组不再写死在代码里，而是由主题给出：每组的颜色、占比、形状都不同。
 * 这样加一套"金白主题"不需要动这个文件，只要在 themes.ts 里改配置。
 */

export interface OrnamentPlacement {
  position: [number, number, number]
  /** 对应 theme.ornaments.groups 的下标 */
  group: number
  scale: number
}

export function getTreeTopY() {
  return SCENE.tree.height
}

/** 把各组的比例换算成具体条数，余数补给第一组，保证总和刚好等于 count */
function resolveGroupCounts(ratios: number[], count: number) {
  const sum = ratios.reduce((a, b) => a + b, 0)
  const counts = ratios.map((ratio) => Math.round((ratio / sum) * count))
  const diff = count - counts.reduce((a, b) => a + b, 0)
  counts[0] += diff
  return counts
}

export function buildOrnaments(theme: Theme): OrnamentPlacement[] {
  const rng = mulberry32(SCENE.tree.seed + 7)
  const { height } = SCENE.tree
  const { count, minT, maxT } = SCENE.ornaments
  const out: OrnamentPlacement[] = []

  const groupCounts = resolveGroupCounts(
    theme.ornaments.groups.map((group) => group.ratio),
    count,
  )
  // 展开成逐条的分组序列后打散，否则所有金球会挤在树的上半部
  const groupBag: number[] = []
  groupCounts.forEach((amount, group) => {
    for (let i = 0; i < amount; i++) groupBag.push(group)
  })
  for (let i = groupBag.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[groupBag[i], groupBag[j]] = [groupBag[j], groupBag[i]]
  }

  for (let i = 0; i < count; i++) {
    const t = randRange(rng, minT, maxT)
    const angle = rng() * Math.PI * 2

    // 1.0 ~ 1.08：球要挂在针叶外面。给了针叶层之后如果还按原来的 0.95，
    // 球会被几千片叶子埋掉，只剩几个白点露在外面
    const radius = treeRadiusAt(t, angle) * randRange(rng, 1.08, 1.16)
    const y = t * height

    out.push({
      position: [Math.cos(angle) * radius, y, Math.sin(angle) * radius],
      group: groupBag[i] ?? 0,
      scale: randRange(rng, 0.82, 1.24),
    })
  }

  return out
}
