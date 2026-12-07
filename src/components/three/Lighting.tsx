import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Sky } from '@react-three/drei'
import * as THREE from 'three'
import { useStore } from '../../store/useStore'
import { environment, lerp } from './env'

function smoothstep(a: number, b: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

const DAY_SKY = new THREE.Color('#b8cfe6')
const DUSK = new THREE.Color('#f0a35e')
const NIGHT = new THREE.Color('#04070d')
const MOON = new THREE.Color('#8fb4ff')
const SUN_WARM = new THREE.Color('#fff3e2')
const HEMI_NIGHT = new THREE.Color('#1a2c4e')
const HEMI_DAY = new THREE.Color('#bcd6f0')
const tmpColor = new THREE.Color()

export default function Lighting() {
  const hour = useStore((s) => s.hourOfDay)
  const sunRef = useRef<THREE.DirectionalLight>(null)
  const ambRef = useRef<THREE.AmbientLight>(null)
  const hemiRef = useRef<THREE.HemisphereLight>(null)
  const starsRef = useRef<THREE.Points>(null)
  // drei's Sky forwards to a mesh whose material is the Preetham sky shader
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const skyRef = useRef<any>(null)
  const displayHour = useRef(hour)
  const { scene } = useThree()

  const starsGeo = useMemo(() => {
    const count = 1400
    const pos = new Float32Array(count * 3)
    let seed = 7
    const rnd = () => {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
    for (let i = 0; i < count; i++) {
      const theta = rnd() * Math.PI * 2
      const phi = Math.acos(rnd() * 0.95)
      const r = 18000
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      pos[i * 3 + 1] = r * Math.cos(phi) + 200
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return g
  }, [])

  const fogColor = useMemo(() => new THREE.Color('#0a1424'), [])
  const sunVec = useMemo(() => new THREE.Vector3(0, 100, -35), [])

  useFrame((_, delta) => {
    // smoothly animate the displayed time of day towards the target hour
    let diff = hour - displayHour.current
    if (diff > 12) diff -= 24
    if (diff < -12) diff += 24
    displayHour.current = (displayHour.current + diff * Math.min(1, delta * 3) + 24) % 24
    const h = displayHour.current

    const theta = ((h - 6) / 12) * Math.PI
    const elev = Math.sin(theta)
    const az = Math.cos(theta)
    sunVec.set(az * 100, elev * 100, -35).normalize()

    const targetNight = 1 - smoothstep(-0.08, 0.32, elev)
    environment.night = lerp(environment.night, targetNight, Math.min(1, delta * 2.2))
    environment.sun = Math.max(0, elev)
    const n = environment.night
    const dusk = Math.max(0, 1 - Math.abs(elev) * 4) * (1 - n * 0.6)

    if (skyRef.current) {
      const mat = skyRef.current.material as THREE.ShaderMaterial
      if (mat.uniforms?.sunPosition) mat.uniforms.sunPosition.value.copy(sunVec).multiplyScalar(1000)
      if (mat.uniforms?.rayleigh) mat.uniforms.rayleigh.value = lerp(1.6, 0.25, n)
    }
    if (sunRef.current) {
      const sun = sunRef.current
      sun.position.set(sunVec.x * 8000, Math.max(sunVec.y * 8000, 300), sunVec.z * 8000)
      sun.intensity = lerp(2.3, 0.22, n)
      sun.color.copy(SUN_WARM).lerp(MOON, n)
      if (dusk > 0.2 && n < 0.7) sun.color.lerp(DUSK, dusk * 0.5)
    }
    if (ambRef.current) ambRef.current.intensity = lerp(0.55, 0.16, n)
    if (hemiRef.current) {
      hemiRef.current.intensity = lerp(0.5, 0.22, n)
      hemiRef.current.color.copy(HEMI_DAY).lerp(HEMI_NIGHT, n)
    }
    tmpColor.copy(DAY_SKY).lerp(NIGHT, n)
    if (dusk > 0.3 && n < 0.6) tmpColor.lerp(DUSK, dusk * 0.35)
    scene.background = tmpColor
    fogColor.copy(tmpColor).lerp(NIGHT, 0.5)
    if (!scene.fog) scene.fog = new THREE.FogExp2(fogColor.getHex(), 0.00005)
    ;(scene.fog as THREE.FogExp2).color.copy(fogColor)
    ;(scene.fog as THREE.FogExp2).density = lerp(0.000045, 0.00008, n)

    if (starsRef.current) {
      const mat = starsRef.current.material as THREE.PointsMaterial
      mat.opacity = n * 0.9
      starsRef.current.visible = n > 0.05
    }
  })

  return (
    <>
      <Sky ref={skyRef} distance={30000} sunPosition={[0, 100, -35]} turbidity={7} rayleigh={1.6} mieCoefficient={0.006} mieDirectionalG={0.85} />
      <points ref={starsRef} geometry={starsGeo} frustumCulled={false}>
        <pointsMaterial color="#cfe2ff" size={2.2} sizeAttenuation transparent opacity={0} depthWrite={false} />
      </points>
      <ambientLight ref={ambRef} intensity={0.55} />
      <hemisphereLight ref={hemiRef} args={['#bcd6f0', '#3c4657', 0.5]} />
      <directionalLight
        ref={sunRef}
        castShadow
        position={[0, 8000, 0]}
        intensity={2.3}
        color="#fff3e2"
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={10}
        shadow-camera-far={26000}
        shadow-camera-left={-6000}
        shadow-camera-right={6000}
        shadow-camera-top={6000}
        shadow-camera-bottom={-6000}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-2000, 800, 2000]} intensity={0.35} color="#7fa6ff" />
    </>
  )
}
