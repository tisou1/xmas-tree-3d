import { useEffect, useMemo, useRef } from 'react'
import { Color, DoubleSide, Object3D } from 'three'
import type { InstancedMesh } from 'three'
import { SCENE } from '../../config/scene'
import { buildBowGeometry, buildBows, buildRibbonGeometry } from '../../lib/garland'
import { useTheme } from '../../theme/themeContext'

/**
 * 花环层：一条缠绕整棵树的缎带 + 若干蝴蝶结。
 *
 * 参考图里最抓眼的其实不是球，而是那条从顶到底缠下来的缎带 ——
 * 它打破了锥面的单调，还自带"手作包装"的质感。
 * 缎带不用贴图，靠几何本身做出扭转：每段带宽方向绕切线转一个角度，
 * 明暗就会沿着缎带一路变化，看起来才是布，而不是一根塑料管。
 */
export function Garland() {
  const { theme } = useTheme()
  const meshRef = useRef<InstancedMesh>(null)
  const dummy = useMemo(() => new Object3D(), [])

  const ribbonGeometry = useMemo(
    () => buildRibbonGeometry(theme.garland.turns, 0.235),
    [theme.garland.turns],
  )
  const bowGeometry = useMemo(() => buildBowGeometry(), [])
  const bows = useMemo(
    () => buildBows(theme.garland.bows, SCENE.tree.seed),
    [theme.garland.bows],
  )

  const ribbonColor = useMemo(() => new Color(theme.garland.ribbon), [theme.garland.ribbon])

  useEffect(() => {
    const mesh = meshRef.current
    if (!mesh) return
    bows.forEach((bow, i) => {
      dummy.position.copy(bow.position)
      dummy.quaternion.copy(bow.quaternion)
      dummy.scale.setScalar(bow.scale)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [bows, dummy])

  useEffect(() => {
    return () => {
      ribbonGeometry.dispose()
      bowGeometry.dispose()
    }
  }, [ribbonGeometry, bowGeometry])

  return (
    <group>
      <mesh geometry={ribbonGeometry}>
        <meshStandardMaterial
          color={ribbonColor}
          side={DoubleSide}
          metalness={theme.garland.ribbonMetalness}
          roughness={theme.garland.ribbonRoughness}
          // 缎面靠高光出效果，环境反射强度单独给一点，别让它黑成一根绳
          envMapIntensity={1.4}
        />
      </mesh>

      <instancedMesh ref={meshRef} args={[bowGeometry, undefined, bows.length]}>
        <meshStandardMaterial
          color={theme.garland.bow}
          side={DoubleSide}
          metalness={theme.garland.ribbonMetalness * 0.8}
          roughness={theme.garland.ribbonRoughness * 1.1}
          envMapIntensity={1.3}
        />
      </instancedMesh>
    </group>
  )
}
