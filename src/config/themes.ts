/**
 * 主题定义。两套风格共用同一套几何生成逻辑，只有这里的数值和颜色不同。
 *
 * 为什么把颜色从组件里彻底抽出来：
 * 原来的 activeTheme 是模块级常量，改主题要改代码、重启。现在主题是运行时状态，
 * 组件通过 useTheme() 读，切换时只重建几何，不刷新页面。
 *
 * 命名约定：所有颜色都是 hex 字符串，所有尺寸都是世界单位（1 单位 ≈ 0.5 米）。
 */

export type ThemeId = 'classic' | 'champagne'

/** 装饰球分组：同一组共用一个 InstancedMesh 和一份材质 */
export interface OrnamentGroupDef {
  color: string
  /** 占总数的比例，各组之和不必等于 1，会归一化 */
  ratio: number
  /** sphere = 圆球，faceted = 多面体（像切面玻璃球） */
  shape: 'sphere' | 'faceted'
}

export interface Theme {
  id: ThemeId
  label: string
  /** 切换按钮上的短描述 */
  note: string
  /** 页面底色，和 3D 背景保持一致，避免加载时闪一下 */
  pageBg: string

  sky: {
    top: string
    bottom: string
    fog: string
    fogNear: number
    fogFar: number
    stars: string
    starOpacity: number
  }

  ground: string

  lights: {
    ambient: { color: string; intensity: number }
    hemi: { sky: string; ground: string; intensity: number }
    key: { color: string; intensity: number; position: [number, number, number] }
    rim: { color: string; intensity: number; position: [number, number, number] }
    /** 正面低位补光：主光从高处打下来，树的下半截永远是暗的，靠这盏灯救 */
    fill: { color: string; intensity: number; position: [number, number, number] }
    /** 环境贴图强度。金属装饰球没有环境反射就是一团黑，这个值决定它们能不能"亮起来" */
    envIntensity: number
  }

  trunk: string

  foliage: {
    bottom: string
    mid: string
    top: string
    emissive: string
    emissiveIntensity: number
  }

  /**
   * 针叶。两组颜色按 mix 比例分配，各用一个 InstancedMesh。
   * 第一组是主体叶色，第二组是提亮色（经典绿里当受光叶片，香槟主题里当雪霜）。
   */
  needles: {
    colors: [string, string]
    /** 第二组占比 0~1 */
    mix: number
    /** 叶片自发光，让针叶在背光面也有底噪，不会黑成一片 */
    emissive: string
    emissiveIntensity: number
  }

  ornaments: {
    groups: OrnamentGroupDef[]
    metalness: number
    roughness: number
    /** 常亮 / 全亮的自发光强度 */
    glowIdle: number
    glowOn: number
  }

  garland: {
    /** 螺旋缎带颜色 */
    ribbon: string
    /** 蝴蝶结颜色，通常比缎带浅一档，否则打结处糊成一团 */
    bow: string
    ribbonMetalness: number
    ribbonRoughness: number
    turns: number
    bows: number
  }

  lantern: {
    count: number
    /** 灯罩（发光体）颜色 */
    glass: string
    /** 金属骨架 / 提环颜色 */
    metal: string
  }

  star: string

  bulb: {
    color: string
    count: number
    /** 灯串绕树圈数 */
    turns: number
  }

  /** 树心点光源 */
  coreLight: { color: string; idle: number; lit: number }

  bloom: { intensity: number; threshold: number; smoothing: number }
}

/**
 * 经典绿：深蓝夜空 + 饱和绿树 + 红金球。
 * 保留最初的夜间氛围，改动只在"叶子要有细节"和"加装饰"。
 */
export const classicTheme: Theme = {
  id: 'classic',
  label: '经典圣诞',
  note: '墨绿冷杉 · 红金球 · 深蓝夜空',
  pageBg: '#050a18',

  sky: {
    top: '#050a18',
    bottom: '#0b1226',
    fog: '#070d1c',
    fogNear: 12,
    fogFar: 30,
    stars: '#b9c9ee',
    starOpacity: 0.75,
  },

  ground: '#e6eefb',

  lights: {
    ambient: { color: '#9fb2d0', intensity: 0.24 },
    hemi: { sky: '#8aa8d8', ground: '#f0f5ff', intensity: 0.28 },
    key: { color: '#fff6ea', intensity: 1.95, position: [6, 10, 7] },
    rim: { color: '#8fb4ff', intensity: 0.95, position: [-7, 5, -7] },
    fill: { color: '#cfe0ff', intensity: 0.5, position: [1.5, 1.4, 9] },
    envIntensity: 0.18,
  },

  trunk: '#3a2418',

  foliage: {
    bottom: '#1a6b48',
    mid: '#33a06a',
    top: '#55c894',
    emissive: '#123b28',
    emissiveIntensity: 0.14,
  },

  needles: {
    colors: ['#2f9663', '#63c894'],
    mix: 0.38,
    emissive: '#0d3a26',
    emissiveIntensity: 0.12,
  },

  ornaments: {
    groups: [
      { color: '#ffc861', ratio: 0.4, shape: 'sphere' },
      { color: '#e04a3f', ratio: 0.38, shape: 'sphere' },
      { color: '#eef4ff', ratio: 0.22, shape: 'sphere' },
    ],
    metalness: 0.32,
    roughness: 0.3,
    glowIdle: 0.16,
    glowOn: 0.62,
  },

  garland: {
    ribbon: '#d8a444',
    bow: '#e8452f',
    ribbonMetalness: 0.45,
    ribbonRoughness: 0.38,
    turns: 3.6,
    bows: 9,
  },

  lantern: {
    count: 7,
    glass: '#ffb457',
    metal: '#9a7434',
  },

  star: '#ffe6a3',

  bulb: { color: '#ffb457', count: 440, turns: 7.5 },

  coreLight: { color: '#ff8f3a', idle: 0.45, lit: 2.6 },

  bloom: { intensity: 0.55, threshold: 0.78, smoothing: 0.18 },
}

/**
 * 香槟金白：参考图里那种"雪霜冷杉 + 香槟缎带 + 金银球"。
 * 三个关键差异：
 * 1. 叶色降饱和（带霜的冷杉不会很绿），针叶第二组色直接用雪白，占比拉到 0.62；
 * 2. 球用金银双色 + 多面体切面，金属度拉高，靠环境贴图反射；
 * 3. 背景从深蓝换暖棕，因为这种树几乎只在室内暖光下出现。
 */
export const champagneTheme: Theme = {
  id: 'champagne',
  label: '香槟金白',
  note: '雪霜冷杉 · 金银球 · 香槟缎带',
  pageBg: '#1d1208',

  sky: {
    top: '#160e06',
    bottom: '#241608',
    fog: '#1e1308',
    fogNear: 19,
    fogFar: 38,
    stars: '#ffe6bd',
    starOpacity: 0.35,
  },

  ground: '#cdb79b',

  lights: {
    ambient: { color: '#d8c3a8', intensity: 0.34 },
    hemi: { sky: '#ffd9a8', ground: '#fff3e2', intensity: 0.4 },
    key: { color: '#fff0da', intensity: 1.75, position: [6, 10, 7] },
    rim: { color: '#ffbe83', intensity: 1.05, position: [-7, 5, -7] },
    fill: { color: '#ffe2bd', intensity: 0.55, position: [1.5, 1.4, 9] },
    envIntensity: 0.42,
  },

  trunk: '#4a3423',

  foliage: {
    bottom: '#3c5347',
    mid: '#587163',
    top: '#86a189',
    emissive: '#1b2c22',
    emissiveIntensity: 0.12,
  },

  needles: {
    colors: ['#729179', '#f7f9f0'],
    mix: 0.5,
    emissive: '#26352b',
    emissiveIntensity: 0.1,
  },

  ornaments: {
    groups: [
      { color: '#f0c987', ratio: 0.3, shape: 'sphere' },
      { color: '#e8ecef', ratio: 0.28, shape: 'sphere' },
      { color: '#d9b071', ratio: 0.22, shape: 'faceted' },
      { color: '#f4efe6', ratio: 0.2, shape: 'faceted' },
    ],
    metalness: 0.82,
    roughness: 0.16,
    glowIdle: 0.06,
    glowOn: 0.22,
  },

  garland: {
    ribbon: '#e6d2a4',
    bow: '#f3e6c8',
    ribbonMetalness: 0.6,
    ribbonRoughness: 0.3,
    turns: 4.2,
    bows: 11,
  },

  lantern: {
    count: 9,
    glass: '#ffcb82',
    metal: '#b08b4a',
  },

  star: '#ffedc4',

  bulb: { color: '#ffd08a', count: 760, turns: 9.5 },

  coreLight: { color: '#ffb066', idle: 0.55, lit: 3.1 },

  bloom: { intensity: 0.72, threshold: 0.74, smoothing: 0.22 },
}

export const THEMES: Record<ThemeId, Theme> = {
  classic: classicTheme,
  champagne: champagneTheme,
}

export const THEME_ORDER: ThemeId[] = ['classic', 'champagne']
