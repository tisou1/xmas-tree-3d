import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  MathUtils,
  Sphere,
  Vector2,
  Vector3,
} from 'three'
import type { ShaderMaterial } from 'three'
import { SCENE } from '../../config/scene'
import { mulberry32, randRange } from '../../lib/random'
import { pointerWorld } from '../../lib/sharedState'

/**
 * 雪花 · GPU 版。
 *
 * 全部位移在 vertex shader 里算：下落用 mod 做无缝循环，漂移用 sin/cos，
 * CPU 每帧只更新两个 uniform（时间、鼠标位置）。1 万个点也不掉帧。
 *
 * 顺带做了个交互：光标在地面上的投影附近，雪会被推开。
 * 这个效果几乎零成本（一行 smoothstep），但"鼠标能碰到雪"的感知很强。
 */
const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uHeight;
  uniform float uFallSpeed;
  uniform vec2 uWind;
  uniform float uWindStrength;

  attribute float aSpeed;
  attribute float aPhase;
  attribute float aSize;

  varying float vAlpha;

  void main() {
    vec3 p = position;

    // 下落：mod 保证落到底立刻回到顶，无需 CPU 回收
    p.y = mod(p.y - uTime * uFallSpeed * aSpeed, uHeight);

    // 横向漂移，两轴不同频率避免所有雪花同步摆动
    p.x += sin(uTime * 0.7 + aPhase) * 0.5;
    p.z += cos(uTime * 0.55 + aPhase * 1.3) * 0.5;

    // 鼠标风场：越靠近光标推得越远，同时被向上带一点
    vec2 delta = p.xz - uWind;
    float dist = length(delta);
    float push = smoothstep(2.6, 0.0, dist) * uWindStrength;
    p.xz += normalize(delta + 0.0001) * push * 1.8;
    p.y += push * 0.7;

    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = aSize * (46.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;

    // 远处淡出，免得雪在区域边界硬切出一条线
    vAlpha = clamp(1.0 - (-mvPosition.z - 3.0) / 34.0, 0.08, 1.0);
  }
`

const FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float dist = length(uv);
    if (dist > 0.5) discard;

    float soft = smoothstep(0.5, 0.12, dist);
    gl_FragColor = vec4(uColor, soft * vAlpha * 0.7);
  }
`

export function Snow({ reducedMotion }: { reducedMotion: boolean }) {
  const materialRef = useRef<ShaderMaterial>(null)
  const count = reducedMotion ? Math.floor(SCENE.snow.count * 0.4) : SCENE.snow.count

  const geometry = useMemo(() => {
    const rng = mulberry32(SCENE.tree.seed + 99)
    const { area, spawnHeight } = SCENE.snow

    const positions = new Float32Array(count * 3)
    const speeds = new Float32Array(count)
    const phases = new Float32Array(count)
    const sizes = new Float32Array(count)

    for (let i = 0; i < count; i++) {
      positions[i * 3] = randRange(rng, -area, area)
      positions[i * 3 + 1] = randRange(rng, 0, spawnHeight)
      positions[i * 3 + 2] = randRange(rng, -area, area)

      speeds[i] = randRange(rng, 0.55, 1.6)
      phases[i] = rng() * Math.PI * 2
      sizes[i] = randRange(rng, 0.75, 1.6)
    }

    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(positions, 3))
    geo.setAttribute('aSpeed', new BufferAttribute(speeds, 1))
    geo.setAttribute('aPhase', new BufferAttribute(phases, 1))
    geo.setAttribute('aSize', new BufferAttribute(sizes, 1))
    geo.boundingSphere = new Sphere(new Vector3(), 200)
    return geo
  }, [count])

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uHeight: { value: SCENE.snow.spawnHeight },
      uFallSpeed: { value: SCENE.snow.fallSpeed },
      uWind: { value: new Vector2() },
      uWindStrength: { value: 0 },
      uColor: { value: new Color('#eaf2ff') },
    }),
    [],
  )

  useFrame((state, delta) => {
    const material = materialRef.current
    if (!material) return

    material.uniforms.uTime.value = reducedMotion ? 0 : state.clock.elapsedTime

    const windTarget = pointerWorld.active && !reducedMotion ? 1 : 0
    material.uniforms.uWindStrength.value = MathUtils.damp(
      material.uniforms.uWindStrength.value,
      windTarget,
      4,
      delta,
    )
    material.uniforms.uWind.value.set(pointerWorld.x, pointerWorld.z)
  })

  return (
    <points geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        ref={materialRef}
        vertexShader={VERTEX_SHADER}
        fragmentShader={FRAGMENT_SHADER}
        uniforms={uniforms}
        transparent
        depthWrite={false}
      />
    </points>
  )
}
