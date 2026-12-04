import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  ExtrudeGeometry,
  MathUtils,
  Shape,
  SRGBColorSpace,
} from 'three'
import type { Mesh, MeshBasicMaterial, Sprite, SpriteMaterial } from 'three'
import { SCENE } from '../../config/scene'
import { getTreeTopY } from '../../lib/treeLayout'
import { lightState } from '../../lib/sharedState'
import { useTheme } from '../../theme/themeContext'

/** 五角星截面 + 挤出，得到一个有厚度的小立体星 */
function createStarGeometry() {
  const { outerRadius, innerRadius, depth } = SCENE.star
  const shape = new Shape()
  const points = 5

  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 === 0 ? outerRadius : innerRadius
    const angle = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2
    const x = Math.cos(angle) * radius
    const y = Math.sin(angle) * radius
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()

  return new ExtrudeGeometry(shape, { depth, bevelEnabled: false })
}

/**
 * 光晕贴图用 canvas 现画，不引外部图片。
 * 好处：零网络请求、可随时改渐变色；坏处：忘了 dispose 会漏内存（见下面 cleanup）。
 */
function createHaloTexture(size = 128) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  const half = size / 2
  const gradient = ctx.createRadialGradient(half, half, 0, half, half, half)
  gradient.addColorStop(0, 'rgba(255, 246, 220, 1)')
  gradient.addColorStop(0.18, 'rgba(255, 198, 124, 0.72)')
  gradient.addColorStop(0.45, 'rgba(255, 150, 70, 0.2)')
  gradient.addColorStop(1, 'rgba(255, 120, 40, 0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

const STAR_DIM = new Color('#a89572')

export function StarTopper({ reducedMotion }: { reducedMotion: boolean }) {
  const { theme } = useTheme()
  const meshRef = useRef<Mesh>(null)
  const haloRef = useRef<Sprite>(null)

  const geometry = useMemo(() => createStarGeometry(), [])
  const haloTexture = useMemo(() => createHaloTexture(), [])
  const baseY = useMemo(() => getTreeTopY() + SCENE.star.offsetY, [])
  // 主题切换时星星整体换色，颜色对象跟着主题走
  const starLit = useMemo(() => new Color(theme.star), [theme.star])

  useEffect(() => {
    return () => {
      geometry.dispose()
      haloTexture?.dispose()
    }
  }, [geometry, haloTexture])

  useFrame((state, delta) => {
    const level = lightState.level

    const mesh = meshRef.current
    if (mesh) {
      // 不做整圈自转：挤出星体转到侧面对镜头时会退化成一根竖条，
      // 每隔几秒就"消失"一次。改成左右小幅摆动，永远保持五角星可读
      if (!reducedMotion) {
        mesh.rotation.y = Math.sin(state.clock.elapsedTime * 0.45) * 0.42
      }
      const material = mesh.material as MeshBasicMaterial
      material.color.lerpColors(STAR_DIM, starLit, level)
    }

    const halo = haloRef.current
    if (!halo) return

    const pulse = reducedMotion
      ? 0
      : Math.sin(state.clock.elapsedTime * SCENE.star.pulseSpeed) * SCENE.star.pulseAmount
    const target = SCENE.star.haloSize * (1 + pulse) * MathUtils.lerp(0.86, 1.12, level)
    halo.scale.setScalar(MathUtils.damp(halo.scale.x, target, 3, delta))

    const spriteMaterial = halo.material as SpriteMaterial
    spriteMaterial.opacity = MathUtils.damp(
      spriteMaterial.opacity,
      MathUtils.lerp(0.3, 0.78, level),
      4,
      delta,
    )
  })

  return (
    <group position={[0, baseY, 0]}>
      <mesh ref={meshRef} geometry={geometry}>
        <meshBasicMaterial color={theme.star} toneMapped={false} />
      </mesh>

      <sprite ref={haloRef} scale={SCENE.star.haloSize}>
        <spriteMaterial
          map={haloTexture ?? undefined}
          color={theme.star}
          transparent
          opacity={0.95}
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </sprite>
    </group>
  )
}
