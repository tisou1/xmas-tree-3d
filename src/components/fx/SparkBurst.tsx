/* oxlint-disable react/immutability --
 * 粒子池的 Float32Array 每帧都要原地改写，这是粒子系统的工作方式，不是 React 状态。
 * react-compiler 的 immutability 规则针对的是"渲染期修改 props/state"，
 * 这里改的是 three 的 BufferAttribute 后备数组，改完手动标 needsUpdate —— 规则判断不了这层语义。
 */
import { useMemo, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Sphere,
  Vector3,
} from 'three'
import { burstQueue } from '../../lib/sharedState'
import type { BurstRequest } from '../../lib/sharedState'

const MAX_PARTICLES = 360
const PER_BURST = 32

interface ParticlePool {
  positions: Float32Array
  colors: Float32Array
  alphas: Float32Array
  sizes: Float32Array
  velocities: Float32Array
  life: Float32Array
  maxLife: Float32Array
  cursor: number
}

/**
 * 粒子爆发。
 *
 * 设计要点：
 * 1. 固定大小的粒子池 + 环形游标，运行期零 GC —— 每次爆发都 new 一批对象是三维项目的大忌
 * 2. 触发方只往队列里 push，不关心粒子系统在不在（解耦）
 * 3. 生命用 alpha^2 淡出，比线性淡出更"脆"，视觉上像火星熄灭
 */
const VERTEX_SHADER = /* glsl */ `
  attribute float aAlpha;
  attribute float aSize;
  attribute vec3 aColor;

  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);

    vAlpha = aAlpha;
    vColor = aColor;

    // 快熄灭时同时缩小，避免"一个点突然消失"
    gl_PointSize = aSize * (0.35 + aAlpha * 0.85) * (30.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`

const FRAGMENT_SHADER = /* glsl */ `
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float dist = length(uv);
    if (dist > 0.5) discard;

    float glow = pow(1.0 - dist * 2.0, 2.2);
    // 乘 1.35 让颜色略微过曝：乘太多会被 Bloom 烧成一坨白球，反而看不出粒子
    gl_FragColor = vec4(vColor * 1.7, glow * vAlpha);
  }
`

function createPool(): ParticlePool {
  return {
    positions: new Float32Array(MAX_PARTICLES * 3),
    colors: new Float32Array(MAX_PARTICLES * 3),
    alphas: new Float32Array(MAX_PARTICLES),
    sizes: new Float32Array(MAX_PARTICLES),
    velocities: new Float32Array(MAX_PARTICLES * 3),
    life: new Float32Array(MAX_PARTICLES),
    maxLife: new Float32Array(MAX_PARTICLES),
    cursor: 0,
  }
}

export function SparkBurst() {
  const scratchColor = useMemo(() => new Color(), [])

  // useState 的惰性初始化：只创建一次，之后每帧原地改写内容。
  // 不用 useMemo —— useMemo 语义上要求"纯函数结果"，而这里刻意要一个有状态、会被改写的对象；
  // 也不用 useRef —— 在渲染期间读 ref.current 会被 react(refs) 规则拦下。
  const [pool] = useState<ParticlePool>(createPool)

  const [geometry] = useState(() => {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(pool.positions, 3))
    geo.setAttribute('aColor', new BufferAttribute(pool.colors, 3))
    geo.setAttribute('aAlpha', new BufferAttribute(pool.alphas, 1))
    geo.setAttribute('aSize', new BufferAttribute(pool.sizes, 1))
    // 粒子会跑出任意位置，给个巨大的包围球，否则会被视锥剔除掉
    geo.boundingSphere = new Sphere(new Vector3(), 200)
    return geo
  })

  const spawn = (request: BurstRequest) => {
    const color = scratchColor.set(request.color)
    const power = request.power ?? 1
    const count = Math.round(PER_BURST * power)

    for (let n = 0; n < count; n++) {
      const index = pool.cursor
      pool.cursor = (pool.cursor + 1) % MAX_PARTICLES
      const i3 = index * 3

      pool.positions[i3] = request.x + (Math.random() - 0.5) * 0.08
      pool.positions[i3 + 1] = request.y + (Math.random() - 0.5) * 0.08
      pool.positions[i3 + 2] = request.z + (Math.random() - 0.5) * 0.08

      // 球面均匀取方向，再往上偏一点，像被"抛"出去而不是纯爆炸
      const theta = Math.random() * Math.PI * 2
      const cosPhi = Math.random() * 2 - 1
      const sinPhi = Math.sqrt(1 - cosPhi * cosPhi)
      const speed = (1.6 + Math.random() * 2.8) * Math.sqrt(power)

      pool.velocities[i3] = sinPhi * Math.cos(theta) * speed
      pool.velocities[i3 + 1] = Math.abs(cosPhi) * speed * 0.85 + 0.7
      pool.velocities[i3 + 2] = sinPhi * Math.sin(theta) * speed

      pool.colors[i3] = color.r
      pool.colors[i3 + 1] = color.g
      pool.colors[i3 + 2] = color.b

      const life = 0.34 + Math.random() * 0.4
      pool.life[index] = life
      pool.maxLife[index] = life
      pool.sizes[index] = 4.2 + Math.random() * 5.6
      pool.alphas[index] = 1
    }
  }

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.05)

    while (burstQueue.length > 0) {
      const request = burstQueue.shift()
      if (request) spawn(request)
    }

    const { positions, velocities, alphas, life, maxLife } = pool
    const drag = 1 - 1.7 * dt

    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (life[i] <= 0) {
        alphas[i] = 0
        continue
      }

      life[i] -= dt
      const k = Math.max(life[i] / maxLife[i], 0)
      alphas[i] = k * k

      const i3 = i * 3
      velocities[i3 + 1] -= 3.4 * dt

      positions[i3] += velocities[i3] * dt
      positions[i3 + 1] += velocities[i3 + 1] * dt
      positions[i3 + 2] += velocities[i3 + 2] * dt

      velocities[i3] *= drag
      velocities[i3 + 1] *= drag
      velocities[i3 + 2] *= drag
    }

    const attributes = geometry.attributes
    attributes.position.needsUpdate = true
    attributes.aColor.needsUpdate = true
    attributes.aAlpha.needsUpdate = true
    attributes.aSize.needsUpdate = true
  })

  return (
    <points geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        vertexShader={VERTEX_SHADER}
        fragmentShader={FRAGMENT_SHADER}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </points>
  )
}
