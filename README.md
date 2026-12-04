# 3D 圣诞树

一棵可以用鼠标转的风格化圣诞树。React + Three.js，全程序化建模，零模型文件、零贴图资源。
支持两套主题（经典绿 / 香槟金白），运行时切换，选择记在 localStorage。

## 技术栈

| 层 | 版本 |
|---|---|
| 构建 | Vite 8（Rolldown）+ `@vitejs/plugin-react` 6（Oxc） |
| 框架 | React 19 + TypeScript 7 |
| 3D | three 0.187 + `@react-three/fiber` 9 + `@react-three/drei` 10 |
| 后处理 | `@react-three/postprocessing` 3（Bloom + Vignette） |
| 动画 | gsap（只用于开关灯时间轴） |

Node 需要 **20.19+ 或 22.12+**（Vite 8 是 ESM-only 包）。

## 命令

```bash
pnpm install
pnpm dev        # 开发，默认 http://localhost:5273
pnpm build      # tsc -b + vite build
pnpm preview    # 预览构建产物
pnpm lint       # oxlint
```

## 图标

`public/favicon.svg` 就是母版：手写的自包含 SVG（无外部字体、无位图），改形状和配色直接改它。

| 文件 | 用途 |
|---|---|
| `favicon.svg` | 浏览器标签页。SVG 优先，任意尺寸缩放都不虚 |
| `favicon-32.png` | 不支持 SVG favicon 的老浏览器兜底 |
| `apple-touch-icon.png` | iOS「添加到主屏」，180×180 满幅不透明（圆角由系统裁，自己画圆角会被二次裁切） |
| `icon-192.png` / `icon-512.png` | PWA manifest 图标，同样满幅 |
| `site.webmanifest` | PWA 元信息 |

设计上和场景同源：深蓝夜空底、锥形针叶树、顶部金星带光晕、树身三色装饰球、底部一片雪。几个尺寸上的取舍：

- **边缘不做深锯齿**。15 层、幅度 0.32 的细碎起伏，在 512 下是轻微毛边，在 16px 下会被平均成干净锥形。早先试过 9 层幅度 0.72，大尺寸下直接退化成台阶——和场景里"层叠锥体像叠蛋糕"是同一个毛病。
- **雪地画在树之后**。它是唯一能盖住树底平直切口的东西，画在树之前就会露出一条硬边。
- **装饰球只留三颗**，且贴在锥面外缘（球是挂在枝条末端的）。再多就成噪点。

PNG 是 SVG 的栅格化结果，改了 SVG 需要重新导出。

## 目录结构

```
src/
├─ config/
│  ├─ scene.ts          # ★ 几何与运动参数：树形、球、相机、雾、星、雪
│  └─ themes.ts         # ★ 两套主题：颜色 + 光照 + 装饰配比
├─ theme/
│  ├─ themeContext.ts   # 主题 Context 与 useTheme()
│  └─ ThemeProvider.tsx # 运行时切换 + localStorage 持久化
├─ lib/
│  ├─ random.ts         # 固定种子随机数（保证每次刷新树形一致）
│  ├─ treeShape.ts      # ★ 树形数学：轮廓曲线 + 表面扰动 + 网格生成
│  ├─ needleField.ts    # ★ 针叶分布与单片叶几何
│  ├─ garland.ts        # ★ 螺旋缎带 + 蝴蝶结几何
│  ├─ treeLayout.ts     # 装饰球分布（按主题分组）
│  └─ sharedState.ts    # 跨组件瞬时状态（通电进度 / 鼠标坐标 / 粒子队列）
├─ hooks/               # usePointerParallax / useIdleAutoRotate / useReducedMotion
├─ components/
│  ├─ tree/             # Foliage / Needles / Garland / Lanterns / Ornaments
│  │                    # / LightStrings / StarTopper / Trunk / Tree
│  ├─ environment/      # Ground / SnowMound / Snow / Sky / PointerTracker
│  ├─ fx/               # SparkBurst（粒子爆发）
│  └─ ui/               # ThemeSwitch / Loader / HintBar
├─ scenes/ChristmasScene.tsx  # 场景总装、光照、环境贴图、控制器、后处理
└─ styles/global.css
```

## 调参入口

- **`src/config/themes.ts`** — 换配色、换光照、换装饰配比。加第三套主题就是往这里加一个对象，再在 `THEME_ORDER` 里登记。
- **`src/config/scene.ts`** — 树形尺寸、球的数量、相机、雾、星、雪。
- **`src/lib/treeShape.ts`** — 树轮廓与表面噪声。
- **`src/lib/needleField.ts`** — 针叶的 `DENSITY`（密度）与叶片长宽比，这两个值直接决定"像不像真树"。
- **主题里的 `needles.mix`** — 第二组叶色（雪霜）的占比，香槟主题靠它做出挂霜效果。

调参时注意 `tree.seed`：它固定了树形、球和叶子的位置，改参数才不会"每刷新一次就变一棵树"。

## 两套主题

| | 经典圣诞 | 香槟金白 |
|---|---|---|
| 叶色 | 饱和三段绿 + 亮绿受光叶 | 降饱和灰绿 + 50% 雪白针叶 |
| 装饰球 | 金 / 红 / 白 三色圆球 | 金 / 银 圆球 + 两色切面玻璃球 |
| 缎带 | 金色缎带 + 红色蝴蝶结 | 香槟缎带 + 米白蝴蝶结 |
| 背景 | 深蓝夜空 + 亮雪地 | 暖褐室内光 + 米色雪地 |
| Bloom | 0.55 / 阈值 0.78 | 0.72 / 阈值 0.74 |

切换时整棵树会重新挂载（`key={themeId}`），因为顶点色、针叶分组、球的材质全都依赖主题。开灯状态存在模块级的 `lightState` 里，重挂载不会丢。

## 已实现

### 树
- **单块连续网格的有机锥形**：轮廓 `(1-t)^1.22`，表面叠三层噪声（低频漂移 / 角度毛糙 / 枝层锯齿）
- **针叶层**：约 1.3 万个实例、每片叶子十字双片，2 个 draw call（按颜色分两组）。这是"像真树"的主要来源 —— 剪影的毛糙来自叶尖，不是来自锥面噪声
- **枝层明暗节奏**：顶点色按枝轮相位做亮暗调制，人眼靠这个读出"一层层枝条"
- 顶点色三段渐变，随转动有明确的受光面 / 背光面

### 装饰
- **螺旋缎带**：沿树表面缠绕 3.6~4.2 圈，带宽方向绕切线微扭，靠明暗起伏表现"布"
- **蝴蝶结**：两个 `TubeGeometry` 环 + 中心结 + 两条有厚度的飘带，合并成一个几何体后实例化，9~11 个只花 1 个 draw call
- **灯笼**：`LatheGeometry` 旋转成型灯罩 + 六根金属笼骨 + 提环 + 吊绳，挂在枝条末端，烛火按质数频率闪烁
- **装饰球**：按主题分组，球 / 切面玻璃球两种形状，各组独立材质独立发光

### 交互
- 装饰球**磁吸涟漪**：悬停的那颗放大，0.58 半径内的邻居被带起来
- 装饰球 / 树身点击 → **粒子爆发**（固定池 360 粒，环形游标，运行期零 GC）
- **通电效果**：点击树身，灯光从树底逐层窜到树顶，Bloom 同步扩散；开灯冲过 1.12 再回落
- **雪花被鼠标推开**、鼠标视差、空闲 3 秒自动旋转、跟随光标的柔光
- `prefers-reduced-motion` 全链路适配

### 环境
- 雪花 3200 点，位移全在 vertex shader
- 灯串 440 / 760 点，逐点错相闪烁 + 电流推进
- 树底雪堆：盖住锥体与地面的生硬交界（没有它，树像是插在雪里的一块板）
- `RoomEnvironment` + PMREM 生成的程序化环境贴图：香槟主题的金属球靠它才有反射
- 相机入场推进（用户一交互立刻中断）

## 待做

1. **PerformanceMonitor 降级链**：`onDecline` 时依次关 Bloom → 减针叶/雪 → 降 dpr。
2. **URL 参数贺卡**：`?to=xxx&msg=xxx` 注入祝福语。
3. **截图分享**：`gl.domElement.toDataURL()` 导出 PNG。
4. **枝条微弯**：针叶目前是直叶，加一点弧度会更像真枝。
5. **移动端裁量**：针叶实例数在窄屏减半（`DENSITY * 0.55`）。

## 性能预算

- draw call < 40（当前约 20）
- 三角面 < 30 万（当前约 18 万，针叶占 15.7 万）
- 桌面 1080p ≥ 58fps，移动端 ≥ 30fps
- 构建产物 gzip ≈ 397KB（three + postprocessing 占大头）

## 踩过的坑（改之前先看）

1. **单片薄叶会"消失"**：叶片侧对镜头时投影面积为 0，随机翻滚后总有约一半接近这个角度，画面会出现成片空洞。必须做十字交叉。
2. **灯笼不能垂直下垂**：树越往下越宽，垂直下垂的灯笼会正好落进下一层树冠里，整批都看不见。要挂在枝条末端并向外探。
3. **低多边形锥体底部会切出一条硬边**：必须用雪堆盖住，否则一眼看出是插进去的模型。
4. **挤出星体整圈自转会退化成一根竖条**：转到侧面对镜头时"消失"。改成小幅摆动。
5. **金属度高的球没有环境贴图就是黑球**，`scene.environment` 要显式设置（`RoomEnvironment` 不需要外部 HDR）。
