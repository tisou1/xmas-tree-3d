/* oxlint-disable react/immutability --
 * scene.environment 是 three 的全局渲染设置，必须直接赋值（没有 setter），
 * 且必须在 effect 里改，否则拿不到 gl 实例。属于规则无法区分的"外部可变对象"。
 */
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import { MathUtils, PMREMGenerator, Vector3 } from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { BloomEffect } from 'postprocessing'
import gsap from 'gsap'
import { SCENE } from '../config/scene'
import type { Theme } from '../config/themes'
import { Ground } from '../components/environment/Ground'
import { PointerTracker } from '../components/environment/PointerTracker'
import { Sky } from '../components/environment/Sky'
import { Snow } from '../components/environment/Snow'
import { SnowMound } from '../components/environment/SnowMound'
import { SparkBurst } from '../components/fx/SparkBurst'
import { Tree } from '../components/tree/Tree'
import { useIdleAutoRotate } from '../hooks/useIdleAutoRotate'
import { useReducedMotion } from '../hooks/useReducedMotion'
import { lightState } from '../lib/sharedState'
import { useTheme } from '../theme/themeContext'

/**
 * 环境贴图。
 *
 * 为什么必须有：金属度高的装饰球（香槟主题里 0.82）如果场景里没有环境反射，
 * 渲染出来就是黑色的球加一个高光点，金球会变成"黑球"。
 * three 自带的 RoomEnvironment 是一个程序化的室内环境，不需要任何外部 HDR 文件，
 * 过一次 PMREM 就能当 envMap 用 —— 这是零资源成本换金属质感的标准做法。
 *
 * 贴图只生成一次（材质切换主题时不重建），只有强度跟着主题走。
 */
function EnvMap() {
  const { gl, scene } = useThree()
  const { theme } = useTheme()

  useEffect(() => {
    const pmrem = new PMREMGenerator(gl)
    const room = new RoomEnvironment()
    const target = pmrem.fromScene(room, 0.04)
    scene.environment = target.texture

    return () => {
      scene.environment = null
      target.dispose()
      pmrem.dispose()
    }
  }, [gl, scene])

  useEffect(() => {
    scene.environmentIntensity = theme.lights.envIntensity
  }, [scene, theme.lights.envIntensity])

  return null
}

/**
 * 入场：相机从远处推近。
 * 用 useFrame 手写而不是 gsap，是因为这里只需要一条曲线，
 * 引一个动画库反而多一层和 OrbitControls 抢相机控制权的风险。
 * 用户一交互（按下 / 滚轮）立刻结束动画，把控制权还给他。
 */
function IntroCamera({ reducedMotion }: { reducedMotion: boolean }) {
  const { camera, gl } = useThree()
  const finished = useRef(reducedMotion)
  const startedAt = useRef(-1)

  useFrame((state) => {
    if (finished.current) return
    if (startedAt.current < 0) startedAt.current = state.clock.elapsedTime

    const progress = Math.min(
      (state.clock.elapsedTime - startedAt.current) / SCENE.intro.duration,
      1,
    )
    const eased = 1 - Math.pow(1 - progress, 3)

    camera.position.set(
      0,
      SCENE.intro.fromY + (SCENE.camera.position[1] - SCENE.intro.fromY) * eased,
      SCENE.intro.fromDistance + (SCENE.camera.position[2] - SCENE.intro.fromDistance) * eased,
    )

    if (progress >= 1) finished.current = true
  })

  useEffect(() => {
    if (reducedMotion) return
    const element = gl.domElement
    const stop = () => {
      finished.current = true
    }
    element.addEventListener('pointerdown', stop)
    element.addEventListener('wheel', stop, { passive: true })
    return () => {
      element.removeEventListener('pointerdown', stop)
      element.removeEventListener('wheel', stop)
    }
  }, [gl, reducedMotion])

  return null
}

/**
 * Bloom 强度跟着通电进度走。
 * 关键点：它和装饰球、灯串读的是同一个 lightState.level，
 * 所以"灯亮起来"和"泛光扩散开"是同一件事，而不是两个各跑各的动画。
 */
function PostFX({ theme }: { theme: Theme }) {
  const bloomRef = useRef<BloomEffect>(null)

  useFrame(() => {
    const bloom = bloomRef.current
    if (!bloom) return
    bloom.intensity = theme.bloom.intensity * MathUtils.lerp(0.45, 1, lightState.level)
  })

  return (
    <EffectComposer>
      <Bloom
        ref={bloomRef}
        intensity={theme.bloom.intensity}
        luminanceThreshold={theme.bloom.threshold}
        luminanceSmoothing={theme.bloom.smoothing}
        mipmapBlur
      />
      <Vignette offset={0.3} darkness={0.82} eskil={false} />
    </EffectComposer>
  )
}

export function ChristmasScene() {
  const { theme, themeId } = useTheme()
  const reducedMotion = useReducedMotion()
  const litRef = useRef(true)
  const { autoRotate, onStart, onEnd } = useIdleAutoRotate(
    SCENE.controls.idleDelay,
    !reducedMotion,
  )

  const controlsTarget = useMemo(
    () =>
      new Vector3(
        SCENE.camera.target[0],
        SCENE.camera.target[1],
        SCENE.camera.target[2],
      ),
    [],
  )

  /**
   * 开灯 / 关灯。整条动画只驱动一个值 lightState.level，
   * 场景里所有发光元素都订阅它 —— 这是"统一时间轴"和"各组件各写一个 damp"的本质区别：
   * 前者是一个连贯的事件，后者是几个碰巧同时发生的动画。
   */
  const toggleLights = useCallback(() => {
    const next = !litRef.current
    litRef.current = next

    gsap.killTweensOf(lightState)

    if (next) {
      // 先冲到 1.12 再回落：像电压打上去之后稳住，比直接升到 1 有物理感
      gsap
        .timeline()
        .to(lightState, { level: 1.12, duration: 0.72, ease: 'power2.out' })
        .to(lightState, { level: 1, duration: 0.6, ease: 'power2.inOut' })
    } else {
      // 开灯比关灯慢，留一点"余辉"的错觉
      gsap.to(lightState, { level: 0, duration: 1.3, ease: 'power2.inOut' })
    }
  }, [])

  return (
    <>
      <color attach="background" args={[theme.sky.top]} />
      <fog
        attach="fog"
        args={[theme.sky.fog, theme.sky.fogNear, theme.sky.fogFar]}
      />

      {/* 光照只留三个：环境 + 主光 + 背后补轮廓。
          三维场景里灯多 = 画面脏。
          主光尽量接近中性：一旦偏暖，绿树会被染成橄榄黄，怎么调材质都救不回来 */}
      <ambientLight intensity={theme.lights.ambient.intensity} color={theme.lights.ambient.color} />
      {/* 半球光：模拟"天光从上、地面反光从下"，比再加一盏平行光便宜 */}
      <hemisphereLight
        args={[
          theme.lights.hemi.sky,
          theme.lights.hemi.ground,
          theme.lights.hemi.intensity,
        ]}
      />
      <directionalLight
        position={theme.lights.key.position}
        intensity={theme.lights.key.intensity}
        color={theme.lights.key.color}
      />
      <directionalLight
        position={theme.lights.rim.position}
        intensity={theme.lights.rim.intensity}
        color={theme.lights.rim.color}
      />
      {/* 低位正面补光：主光在高处，树的下三分之一全靠它提亮。
          不要改成点光源 —— 点光随距离衰减，树底会亮成一坨而树干不亮 */}
      <directionalLight
        position={theme.lights.fill.position}
        intensity={theme.lights.fill.intensity}
        color={theme.lights.fill.color}
      />

      <EnvMap />
      <Sky />
      <Ground />
      <SnowMound />
      <PointerTracker />
      <Snow reducedMotion={reducedMotion} />

      {/* 换主题时整棵树重新挂载：几何（顶点色、针叶分组、球的材质）都依赖主题，
          key 一变就是干净重建，比在每个组件里写一堆 useEffect 依赖更不容易出错。
          lightState 是模块级状态，重挂载不会丢开灯状态 */}
      <Tree key={themeId} onToggle={toggleLights} reducedMotion={reducedMotion} />
      <SparkBurst />

      <OrbitControls
        makeDefault
        target={controlsTarget}
        enableDamping
        dampingFactor={SCENE.controls.dampingFactor}
        enablePan={false}
        minDistance={SCENE.camera.minDistance}
        maxDistance={SCENE.camera.maxDistance}
        minPolarAngle={SCENE.camera.minPolarAngle}
        maxPolarAngle={SCENE.camera.maxPolarAngle}
        autoRotate={autoRotate}
        autoRotateSpeed={SCENE.controls.autoRotateSpeed}
        onStart={onStart}
        onEnd={onEnd}
      />

      <IntroCamera reducedMotion={reducedMotion} />
      {/* 后处理参数在创建时就固定了，换主题必须重建这条链，所以给 key */}
      <PostFX key={`fx-${themeId}`} theme={theme} />
    </>
  )
}
