import { SCENE } from '../../config/scene'
import { useTheme } from '../../theme/themeContext'

/**
 * 雪地。别小看它：这块平面承担的是"把树放在一个地方"的任务，
 * 没有地面，树会像悬浮在虚空里，纵深全丢。
 * 配合 fog 用，远处自然溶进背景，边界就消失了。
 */
export function Ground() {
  const { theme } = useTheme()

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
      <planeGeometry args={[SCENE.ground.size, SCENE.ground.size]} />
      <meshStandardMaterial color={theme.ground} roughness={0.94} metalness={0.02} />
    </mesh>
  )
}
