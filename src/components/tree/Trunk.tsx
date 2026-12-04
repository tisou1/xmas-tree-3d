import { SCENE } from '../../config/scene'
import { useTheme } from '../../theme/themeContext'

/** 树干：只露出最下面一截，藏在树冠里，做得糙一点也无所谓 */
export function Trunk() {
  const { theme } = useTheme()
  const { trunkHeight, trunkRadius } = SCENE.tree

  return (
    <mesh position={[0, trunkHeight / 2, 0]} castShadow={false}>
      <cylinderGeometry args={[trunkRadius * 0.8, trunkRadius, trunkHeight, 8]} />
      <meshStandardMaterial color={theme.trunk} roughness={0.95} metalness={0} />
    </mesh>
  )
}
