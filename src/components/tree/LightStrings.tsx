import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, Color, MathUtils } from 'three'
import type { ShaderMaterial } from 'three'
import { SCENE } from '../../config/scene'
import { mulberry32, randRange } from '../../lib/random'
import { treeRadiusAt } from '../../lib/treeShape'
import { lightState } from '../../lib/sharedState'
import { useTheme } from '../../theme/themeContext'

/**
 * 灯串：沿树表面的螺旋线布点，用自定义 shader 做逐点错相闪烁。
 *
 * 两个关键 attribute：
 * - aPhase：每颗灯随机相位。sin(uTime * speed + aPhase) 得到"波浪式流动"的闪烁；
 *   所有点共用相位的话，整条灯串会像霓虹灯牌一样同时亮灭，那是最典型的廉价感。
 * - aNorm：归一化高度。配合 uReveal 让"电流"从树底窜到树顶，
 *   开灯不再是一次性全亮，而是真的在通电。
 */
const VERTEX_SHADER = /* glsl */ `
  attribute float aPhase;
  attribute float aSize;
  attribute float aNorm;

  uniform float uTime;
  uniform float uSpeed;
  uniform float uReveal;

  varying float vFlicker;
  varying float vOn;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);

    vFlicker = 0.58 + 0.42 * sin(uTime * uSpeed + aPhase);

    // 电流推进：uReveal 从 0 涨到 1，灯按高度依次点亮
    vOn = smoothstep(aNorm - 0.06, aNorm + 0.03, uReveal);

    // 距离衰减：近处的灯泡更大，纵深立刻就出来了
    gl_PointSize = aSize * (42.0 / -mvPosition.z) * mix(0.55, 1.0, vOn);
    gl_Position = projectionMatrix * mvPosition;
  }
`

const FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;

  varying float vFlicker;
  varying float vOn;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float dist = length(uv);
    if (dist > 0.5) discard;

    // 中心过曝、边缘散开，配合 Bloom 就是灯泡氲开的感觉
    float glow = pow(1.0 - dist * 2.0, 2.0);
    float brightness = mix(0.12, 1.0, vOn) * vFlicker * uIntensity;
    gl_FragColor = vec4(uColor * brightness, glow * brightness);
  }
`

function buildLightGeometry(count: number, turns: number) {
  const { height, seed } = SCENE.tree
  const rng = mulberry32(seed + 31)

  const positions = new Float32Array(count * 3)
  const phases = new Float32Array(count)
  const sizes = new Float32Array(count)
  const norms = new Float32Array(count)

  for (let i = 0; i < count; i++) {
    const progress = i / (count - 1)
    // 上下各留一点，灯串不要贴着地面，也不要顶到星星
    const t = 0.05 + progress * 0.9
    const angle = progress * turns * Math.PI * 2 + randRange(rng, -0.05, 0.05)

    // 半径直接读树的实际表面：螺旋才会"缠"在树上，而不是浮在一个想象的锥面上。
    // 1.09 的系数是为了越过针叶层 —— 灯是绕在叶子外面的，埋在叶子里就看不见了
    const radius = treeRadiusAt(t, angle) * 1.09

    positions[i * 3] = Math.cos(angle) * radius
    positions[i * 3 + 1] = t * height
    positions[i * 3 + 2] = Math.sin(angle) * radius

    phases[i] = rng() * Math.PI * 2
    sizes[i] = randRange(rng, 3.2, 6.0)
    norms[i] = progress
  }

  return { positions, phases, sizes, norms }
}

export function LightStrings({ reducedMotion }: { reducedMotion: boolean }) {
  const { theme } = useTheme()
  const matRef = useRef<ShaderMaterial>(null)

  const { positions, phases, sizes, norms } = useMemo(
    () => buildLightGeometry(theme.bulb.count, theme.bulb.turns),
    [theme],
  )

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSpeed: { value: 2.1 },
      uIntensity: { value: 0.9 },
      uReveal: { value: 1 },
      uColor: { value: new Color(theme.bulb.color) },
    }),
    [theme],
  )

  useFrame((state, delta) => {
    const material = matRef.current
    if (!material) return

    material.uniforms.uTime.value = reducedMotion ? 0 : state.clock.elapsedTime
    material.uniforms.uReveal.value = lightState.level
    material.uniforms.uIntensity.value = MathUtils.damp(
      material.uniforms.uIntensity.value,
      MathUtils.lerp(0.35, 0.95, lightState.level),
      4,
      delta,
    )
  })

  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aPhase" args={[phases, 1]} />
        <bufferAttribute attach="attributes-aSize" args={[sizes, 1]} />
        <bufferAttribute attach="attributes-aNorm" args={[norms, 1]} />
      </bufferGeometry>
      <shaderMaterial
        ref={matRef}
        vertexShader={VERTEX_SHADER}
        fragmentShader={FRAGMENT_SHADER}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </points>
  )
}
