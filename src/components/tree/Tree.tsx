import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { ThreeEvent } from '@react-three/fiber'
import { MathUtils } from 'three'
import type { Group, PointLight } from 'three'
import { SCENE } from '../../config/scene'
import { usePointerParallax } from '../../hooks/usePointerParallax'
import { lightState, requestBurst } from '../../lib/sharedState'
import { useTheme } from '../../theme/themeContext'
import { Foliage } from './Foliage'
import { Garland } from './Garland'
import { Lanterns } from './Lanterns'
import { LightStrings } from './LightStrings'
import { Needles } from './Needles'
import { Ornaments } from './Ornaments'
import { StarTopper } from './StarTopper'
import { Trunk } from './Trunk'

interface TreeProps {
  onToggle: () => void
  reducedMotion: boolean
}

/**
 * 树的总装 + 鼠标视差。
 *
 * 视差只作用在这棵树上，不动相机 —— 因为 OrbitControls 每帧都会重算相机位置，
 * 你手写的相机偏移会被它覆盖掉（表现为发抖）。树倾斜没这个问题，而且观感上更"活"。
 *
 * 图层顺序（从内到外）：树干 → 锥面主体 → 针叶 → 灯串 → 缎带/蝴蝶结 → 灯笼 → 装饰球 → 星。
 * 顺序不重要（深度测试会处理），但放在这里是为了让"这棵树由哪几层组成"一眼看清。
 */
export function Tree({ onToggle, reducedMotion }: TreeProps) {
  const { theme } = useTheme()
  const groupRef = useRef<Group>(null)
  const lightRef = useRef<PointLight>(null)
  const pointer = usePointerParallax()

  useEffect(() => {
    // 组件卸载时把光标恢复，否则会卡在 pointer 状态
    return () => {
      document.body.style.cursor = ''
    }
  }, [])

  useFrame((_state, delta) => {
    const group = groupRef.current
    if (group) {
      const amount = reducedMotion ? 0 : SCENE.parallax.treeTilt
      const damping = SCENE.parallax.damping
      group.rotation.z = MathUtils.damp(
        group.rotation.z,
        -pointer.current.x * amount,
        damping,
        delta,
      )
      group.rotation.x = MathUtils.damp(
        group.rotation.x,
        pointer.current.y * amount * 0.6,
        damping,
        delta,
      )
    }

    // 树心灯跟着通电进度一起变亮，它是整棵树"被点亮"的主要光源
    const light = lightRef.current
    if (light) {
      light.intensity = MathUtils.lerp(
        theme.coreLight.idle,
        theme.coreLight.lit,
        lightState.level,
      )
    }
  })

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    // 拖拽结束也会触发 click，用位移阈值过滤掉，否则转一下视角灯就灭了
    if (event.delta > 5) return

    onToggle()

    // 点击树身除了切换灯光，还在点到的位置炸一下。
    // 纯开关切换太"工具"，加一次粒子反馈才像在跟实物互动
    requestBurst(event.point.x, event.point.y, event.point.z, theme.star, 1.6)
  }

  return (
    <group ref={groupRef} onClick={handleClick}>
      <Trunk />
      <Foliage reducedMotion={reducedMotion} />
      <Needles reducedMotion={reducedMotion} />
      <LightStrings reducedMotion={reducedMotion} />
      <Garland />
      <Lanterns />
      <Ornaments reducedMotion={reducedMotion} />
      <StarTopper reducedMotion={reducedMotion} />

      {/* 树心灯：让光从树内部透出来，比给每颗球配点光源便宜一万倍。
          intensity 用的是物理单位（candela），给太大会直接把整棵树烧成白板 */}
      <pointLight
        ref={lightRef}
        position={[0, 2.4, 0]}
        color={theme.coreLight.color}
        intensity={theme.coreLight.lit}
        distance={6}
        decay={2}
      />
    </group>
  )
}
