import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { useStore } from '../../store/useStore'
import { lineById } from '../../data/network'
import { makeLabelSprite } from './labels'

function useAccent() {
  const lineId = useStore((s) => s.selectedLineId)
  const line = lineId !== 'all' ? lineById.get(lineId) : lineById.get('blue')
  return line?.color ?? '#3281c4'
}

function Person({
  position,
  seated,
  color,
  phase,
  facing = 0,
}: {
  position: [number, number, number]
  seated: boolean
  color: string
  phase: number
  facing?: number
}) {
  const g = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (!g.current) return
    const t = clock.elapsedTime + phase
    g.current.rotation.z = Math.sin(t * 0.7) * 0.012
    g.current.position.y = position[1] + Math.sin(t * 1.4) * 0.008
  })
  const skin = useMemo(() => new THREE.MeshStandardMaterial({ color: '#b98a68', roughness: 0.85 }), [])
  const cloth = useMemo(() => new THREE.MeshStandardMaterial({ color, roughness: 0.9 }), [color])
  const trouser = useMemo(() => new THREE.MeshStandardMaterial({ color: '#27324a', roughness: 0.95 }), [])
  return (
    <group ref={g} position={position} rotation={[0, facing, 0]}>
      {/* legs / seated pose */}
      {seated ? (
        <>
          <mesh position={[0, 0.42, 0.12]} material={trouser}>
            <boxGeometry args={[0.3, 0.14, 0.5]} />
          </mesh>
          <mesh position={[0, 0.22, 0.34]} material={trouser}>
            <boxGeometry args={[0.28, 0.4, 0.14]} />
          </mesh>
          <mesh position={[0, 0.66, 0]} material={cloth}>
            <capsuleGeometry args={[0.17, 0.32, 4, 8]} />
          </mesh>
        </>
      ) : (
        <>
          <mesh position={[-0.09, 0.36, 0]} material={trouser}>
            <boxGeometry args={[0.12, 0.72, 0.13]} />
          </mesh>
          <mesh position={[0.09, 0.36, 0]} material={trouser}>
            <boxGeometry args={[0.12, 0.72, 0.13]} />
          </mesh>
          <mesh position={[0, 1.02, 0]} material={cloth}>
            <capsuleGeometry args={[0.18, 0.36, 4, 8]} />
          </mesh>
          <mesh position={[0.22, 1.42, 0]} rotation={[0, 0, -0.5]} material={cloth}>
            <capsuleGeometry args={[0.055, 0.5, 3, 6]} />
          </mesh>
        </>
      )}
      <mesh position={[0, seated ? 1.0 : 1.44, 0]} material={skin}>
        <sphereGeometry args={[0.115, 10, 10]} />
      </mesh>
      <mesh position={[0, seated ? 1.09 : 1.53, -0.01]}>
        <sphereGeometry args={[0.118, 10, 10, 0, Math.PI * 2, 0, Math.PI / 2.4]} />
        <meshStandardMaterial color="#1d2433" roughness={0.9} />
      </mesh>
    </group>
  )
}

function HandStrap({ x, z, phase }: { x: number; z: number; phase: number }) {
  const g = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (g.current) g.current.rotation.x = Math.sin(clock.elapsedTime * 1.1 + phase) * 0.06
  })
  return (
    <group position={[x, 2.16, z]}>
      <mesh>
        <cylinderGeometry args={[0.008, 0.008, 0.16, 4]} />
        <meshStandardMaterial color="#c8d2de" />
      </mesh>
      <group ref={g}>
        <mesh position={[0, -0.17, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.07, 0.011, 5, 12]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.4} />
        </mesh>
      </group>
    </group>
  )
}

function MotionStreaks({ side }: { side: number }) {
  const group = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (!group.current) return
    for (const c of group.current.children) {
      c.position.z -= dt * 16
      if (c.position.z < -10) c.position.z += 20
    }
  })
  return (
    <group ref={group} position={[side * 3.0, 1.6, 0]}>
      {Array.from({ length: 9 }).map((_, i) => (
        <mesh key={i} position={[0, (i % 3) * 0.35 - 0.3, -9 + i * 2.2]}>
          <boxGeometry args={[0.06, 0.05, 1.6]} />
          <meshBasicMaterial color={i % 2 ? '#ffcf8a' : '#9fd0ff'} transparent opacity={0.55} />
        </mesh>
      ))}
    </group>
  )
}

export default function TrainInterior() {
  const accent = useAccent()
  const detail = useStore((s) => s.quality)
  const night = useStore((s) => s.timeMode) === 'night'
  const carLength = 19
  const halfW = 1.42

  const seatMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2f5f9e', roughness: 0.7 }), [])
  const floorMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2a3140', roughness: 0.9 }), [])
  const wallMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#cfd6e0', roughness: 0.6 }), [])
  const metalMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#aab4c2', roughness: 0.35, metalness: 0.7 }), [])
  const glassMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#0a1524', roughness: 0.1, metalness: 0.7, transparent: true, opacity: 0.82 }), [])
  const lightMat = useMemo(() => new THREE.MeshBasicMaterial({ color: night ? '#dfe8ff' : '#ffffff' }), [night])

  const people = useMemo(() => {
    const rnd = (() => {
      let s = 11
      return () => {
        s = (s * 16807) % 2147483647
        return s / 2147483647
      }
    })()
    const colors = ['#c65f4f', '#4f7dc6', '#c6a24f', '#5fa58b', '#8a6bc6', '#c67f9e', '#6f8a9e']
    const list: { pos: [number, number, number]; seated: boolean; color: string; phase: number; facing: number }[] = []
    const n = detail === 'low' ? 7 : detail === 'medium' ? 11 : 15
    for (let i = 0; i < n; i++) {
      const seated = i % 3 !== 0
      const side = i % 2 === 0 ? -1 : 1
      const z = -7.6 + (i / n) * 15
      if (seated) {
        list.push({ pos: [side * 1.16, 0.52, z], seated: true, color: colors[i % colors.length], phase: rnd() * 6, facing: side === 1 ? -Math.PI / 2 : Math.PI / 2 })
      } else {
        list.push({ pos: [side * (0.45 + rnd() * 0.25), 0, z + rnd()], seated: false, color: colors[i % colors.length], phase: rnd() * 6, facing: rnd() > 0.5 ? 0 : Math.PI })
      }
    }
    return list
  }, [detail])

  const strapZs = useMemo(() => Array.from({ length: 14 }, (_, i) => -8 + i * 1.25), [])
  const label = useMemo(() => makeLabelSprite('NEXT STATION · CHENNAI CENTRAL', { color: '#eaf2ff', bg: 'rgba(8,16,30,0.9)', size: 12 }), [])

  return (
    <group>
      <ambientLight intensity={night ? 0.5 : 0.9} />
      <pointLight position={[0, 2.5, 0]} intensity={night ? 3.2 : 2} color="#e8f1ff" distance={9} />
      <pointLight position={[-2.2, 2, -5]} intensity={1.4} color={accent} distance={8} />
      <pointLight position={[2.2, 2, 5]} intensity={1.4} color={accent} distance={8} />

      {/* floor + ceiling */}
      <mesh position={[0, -0.05, 0]} material={floorMat}>
        <boxGeometry args={[halfW * 2 + 0.2, 0.1, carLength]} />
      </mesh>
      <mesh position={[0, 2.42, 0]} material={wallMat}>
        <boxGeometry args={[halfW * 2 + 0.2, 0.1, carLength]} />
      </mesh>
      {/* light strips */}
      {[-0.7, 0.7].map((x) => (
        <mesh key={x} position={[x, 2.35, 0]} material={lightMat}>
          <boxGeometry args={[0.22, 0.03, carLength - 2]} />
        </mesh>
      ))}

      {/* side walls: lower panel, window band, upper panel, pillars */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * halfW, 0, 0]}>
          <mesh position={[0, 0.55, 0]} material={wallMat}>
            <boxGeometry args={[0.06, 1.1, carLength]} />
          </mesh>
          <mesh position={[0, 2.1, 0]} material={wallMat}>
            <boxGeometry args={[0.06, 0.55, carLength]} />
          </mesh>
          {/* windows between pillars */}
          {[-7.5, -4.5, -1.5, 1.5, 4.5, 7.5].map((z) => (
            <mesh key={z} position={[0, 1.62, z]} material={glassMat}>
              <boxGeometry args={[0.04, 0.95, 2.3]} />
            </mesh>
          ))}
          {/* pillars + door frames */}
          {[-9.2, -6, -3, 0, 3, 6, 9.2].map((z) => (
            <mesh key={z} position={[0, 1.55, z]} material={metalMat}>
              <boxGeometry args={[0.08, 1.9, 0.14]} />
            </mesh>
          ))}
          {/* doors */}
          {[-6.2, 6.2].map((z) => (
            <group key={z} position={[0, 1.2, z]}>
              <mesh>
                <boxGeometry args={[0.05, 2.2, 1.5]} />
                <meshStandardMaterial color="#8f9bac" roughness={0.4} metalness={0.4} />
              </mesh>
              <mesh position={[side * 0.045, 0, 0]}>
                <boxGeometry args={[0.01, 0.9, 1.1]} />
                <meshStandardMaterial color="#0a1524" roughness={0.2} metalness={0.6} />
              </mesh>
              <mesh position={[side * 0.05, 1.22, 0]}>
                <sphereGeometry args={[0.05, 6, 6]} />
                <meshBasicMaterial color="#7cf29c" />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* longitudinal seats */}
      {[-1, 1].map((side) =>
        [-5.4, -1.2, 3, 6.9].map((z) => (
          <group key={`${side}-${z}`} position={[side * 1.13, 0, z]}>
            <mesh position={[0, 0.42, 0]} material={seatMat}>
              <boxGeometry args={[0.46, 0.1, 1.7]} />
            </mesh>
            <mesh position={[side * 0.18, 0.62, 0]} material={seatMat}>
              <boxGeometry args={[0.1, 0.42, 1.7]} />
            </mesh>
            <mesh position={[0, 0.2, 0]} material={metalMat}>
              <boxGeometry args={[0.3, 0.34, 0.16]} />
            </mesh>
          </group>
        )),
      )}

      {/* poles */}
      {[-7, -2.4, 2.4, 7].map((z) =>
        [-0.62, 0.62].map((x) => (
          <mesh key={`${x}-${z}`} position={[x, 1.2, z]} material={metalMat}>
            <cylinderGeometry args={[0.028, 0.028, 2.4, 8]} />
          </mesh>
        )),
      )}

      {/* ceiling handrails + straps */}
      {[-0.62, 0.62].map((x) => (
        <mesh key={x} position={[x, 2.22, 0]} rotation={[Math.PI / 2, 0, 0]} material={metalMat}>
          <cylinderGeometry args={[0.02, 0.02, carLength - 2, 6]} />
        </mesh>
      ))}
      {strapZs.map((z, i) => (
        <HandStrap key={z} x={-0.62} z={z} phase={i * 0.7} />
      ))}
      {strapZs.map((z, i) => (
        <HandStrap key={`r${z}`} x={0.62} z={z} phase={i * 0.9 + 2} />
      ))}

      {/* end walls */}
      {[-1, 1].map((side) => (
        <group key={side} position={[0, 0, side * (carLength / 2 - 0.8)]}>
          <mesh position={[0, 1.2, 0]} material={wallMat}>
            <boxGeometry args={[halfW * 2, 2.4, 0.08]} />
          </mesh>
          <mesh position={[0, 1.05, side * -0.05]}>
            <boxGeometry args={[0.9, 1.9, 0.05]} />
            <meshStandardMaterial color="#0c1626" roughness={0.3} metalness={0.5} />
          </mesh>
        </group>
      ))}

      {/* route display */}
      <primitive object={label} position={[0, 2.14, -8.7]} scale={[2.6, 0.62, 1]} />

      {/* passengers */}
      {people.map((p, i) => (
        <Person key={i} position={p.pos} seated={p.seated} color={p.color} phase={p.phase} facing={p.facing} />
      ))}

      {/* outside motion streaks visible through windows */}
      <MotionStreaks side={-1} />
      <MotionStreaks side={1} />

      <OrbitControls
        enablePan={false}
        enableDamping
        dampingFactor={0.07}
        minDistance={0.8}
        maxDistance={5.4}
        target={[0, 1.35, 0]}
        maxPolarAngle={Math.PI * 0.62}
        minPolarAngle={Math.PI * 0.3}
      />
    </group>
  )
}
