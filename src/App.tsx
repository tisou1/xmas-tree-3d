import { Suspense, useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { ChristmasScene } from './scenes/ChristmasScene'
import { HintBar } from './components/ui/HintBar'
import { Loader } from './components/ui/Loader'
import { ThemeSwitch } from './components/ui/ThemeSwitch'
import { SCENE } from './config/scene'
import { ThemeProvider } from './theme/ThemeProvider'

/**
 * 跟随光标的柔光。
 *
 * 为什么用 rAF 追赶而不是直接设 transform：直接跟会"黏"在鼠标上，像贴纸；
 * 用 0.18 的插值追一下就有一点点延迟，像光在空气里扩散，代价几乎为零。
 * 触摸设备直接隐藏（pointer: coarse）。
 */
function CursorGlow() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = ref.current
    if (!element) return

    let frame = 0
    let targetX = -400
    let targetY = -400
    let currentX = -400
    let currentY = -400

    const onMove = (event: PointerEvent) => {
      targetX = event.clientX
      targetY = event.clientY
      if (event.pointerType === 'mouse') {
        element.dataset.active = 'true'
      }
    }

    const loop = () => {
      currentX += (targetX - currentX) * 0.18
      currentY += (targetY - currentY) * 0.18
      element.style.transform = `translate3d(${currentX}px, ${currentY}px, 0) translate(-50%, -50%)`
      frame = requestAnimationFrame(loop)
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    frame = requestAnimationFrame(loop)

    return () => {
      window.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(frame)
    }
  }, [])

  return <div ref={ref} className="cursor-glow" aria-hidden="true" />
}

function App() {
  const [ready, setReady] = useState(false)

  return (
    <ThemeProvider>
      <div className="app">
        <Canvas
          // dpr 上限压到 2：高分屏上这是最省填充率的一刀，画面几乎看不出差别
          dpr={[1, 2]}
          gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
          camera={{
            position: SCENE.camera.position,
            fov: SCENE.camera.fov,
            near: 0.1,
            far: 120,
          }}
          onCreated={() => setReady(true)}
        >
          <Suspense fallback={null}>
            <ChristmasScene />
          </Suspense>
        </Canvas>

        <CursorGlow />
        <ThemeSwitch />
        <HintBar />
        <Loader ready={ready} />
      </div>
    </ThemeProvider>
  )
}

export default App
