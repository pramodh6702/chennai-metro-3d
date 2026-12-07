import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { simulation } from '../../lib/simulation'
import { useStore } from '../../store/useStore'
import { lines } from '../../data/network'
import type { LineId } from '../../types'
import { environment } from './env'

const COACH_GAP = 20.6

function box(w: number, h: number, d: number, x: number, y: number, z: number) {
  const g = new THREE.BoxGeometry(w, h, d)
  g.translate(x, y, z)
  return g
}

const bodyGeo = (() => {
  const parts: THREE.BufferGeometry[] = []
  for (let c = 0; c < 3; c++) {
    const z = c * COACH_GAP
    parts.push(box(2.9, 3.1, 19, 0, 2.75, z))
    parts.push(box(2.55, 0.45, 18.4, 0, 4.4, z))
    parts.push(box(2.5, 0.6, 18.2, 0, 1.1, z))
    // roof AC
    parts.push(box(1.6, 0.35, 5, 0, 4.75, z - 4))
    parts.push(box(1.6, 0.35, 5, 0, 4.75, z + 4))
    // bogies
    parts.push(box(2.2, 0.7, 3.2, 0, 0.55, z - 6.4))
    parts.push(box(2.2, 0.7, 3.2, 0, 0.55, z + 6.4))
  }
  // lead cab nose
  parts.push(box(2.75, 2.5, 2.6, 0, 2.5, COACH_GAP * 2 + 10.2))
  parts.push(box(2.6, 1.9, 0.8, 0, 2.2, COACH_GAP * 2 + 11.2))
  // tail cab
  parts.push(box(2.75, 2.5, 2.4, 0, 2.5, -10.2))
  return mergeGeometries(parts)
})()

const glassGeo = (() => {
  const parts: THREE.BufferGeometry[] = []
  for (let c = 0; c < 3; c++) {
    const z = c * COACH_GAP
    parts.push(box(0.06, 1.05, 15.4, 1.47, 3.25, z))
    parts.push(box(0.06, 1.05, 15.4, -1.47, 3.25, z))
    // door windows
    for (const dz of [-6, 6]) {
      parts.push(box(0.07, 1.2, 1.2, 1.46, 2.9, z + dz))
      parts.push(box(0.07, 1.2, 1.2, -1.46, 2.9, z + dz))
    }
  }
  // windscreen
  parts.push(box(2.3, 1.15, 0.12, 0, 3.35, COACH_GAP * 2 + 11.45))
  return mergeGeometries(parts)
})()

const stripeGeo = (() => {
  const parts: THREE.BufferGeometry[] = []
  for (let c = 0; c < 3; c++) {
    const z = c * COACH_GAP
    parts.push(box(0.05, 0.3, 19.1, 1.48, 2.0, z))
    parts.push(box(0.05, 0.3, 19.1, -1.48, 2.0, z))
  }
  return mergeGeometries(parts)
})()

const doorGeo = (() => {
  const parts: THREE.BufferGeometry[] = []
  for (let c = 0; c < 3; c++) {
    const z = c * COACH_GAP
    for (const dz of [-6, 6]) {
      parts.push(box(0.05, 2.5, 1.5, 1.49, 2.6, z + dz))
      parts.push(box(0.05, 2.5, 1.5, -1.49, 2.6, z + dz))
    }
  }
  return mergeGeometries(parts)
})()

function MetroTrain({ trainId }: { trainId: string }) {
  const group = useRef<THREE.Group>(null)
  const headlightMat = useRef<THREE.MeshBasicMaterial>(null)
  const lineId = trainId.split('-')[0] as LineId
  const line = lines.find((l) => l.id === lineId)
  const stripeMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: line?.color ?? '#3b82f6', roughness: 0.4, metalness: 0.2, emissive: line?.color ?? '#3b82f6', emissiveIntensity: 0.12 }),
    [line],
  )
  const bodyMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#c9d2de', roughness: 0.45, metalness: 0.35 }), [])

  useFrame(() => {
    const pose = simulation.pose(trainId)
    if (!pose || !group.current) return
    group.current.position.copy(pose.position)
    const f = pose.tangent.clone().setY(0)
    if (f.lengthSq() < 1e-6) f.set(0, 0, 1)
    f.normalize()
    const up = new THREE.Vector3(0, 1, 0)
    const right = new THREE.Vector3().crossVectors(up, f).normalize()
    const m = new THREE.Matrix4().makeBasis(right, up, f)
    group.current.quaternion.setFromRotationMatrix(m)
    if (headlightMat.current) headlightMat.current.color.setScalar(0.3 + environment.night * 0.7)
  })

  return (
    <group ref={group}>
      <group position={[0, 0, -COACH_GAP]}>
        <mesh geometry={bodyGeo} material={bodyMat} />
        <mesh geometry={glassGeo}>
          <meshStandardMaterial color="#0b1524" roughness={0.15} metalness={0.6} emissive="#7fb6ff" emissiveIntensity={0.12} />
        </mesh>
        <mesh geometry={stripeGeo} material={stripeMat} />
        <mesh geometry={doorGeo}>
          <meshStandardMaterial color="#aeb8c6" roughness={0.5} metalness={0.3} />
        </mesh>
        {/* headlights */}
        <group position={[-0.9, 2.3, COACH_GAP * 2 + 11.5]}>
          <mesh>
            <sphereGeometry args={[0.18, 8, 8]} />
            <meshBasicMaterial ref={headlightMat} color="#fff2c9" />
          </mesh>
        </group>
        <group position={[0.9, 2.3, COACH_GAP * 2 + 11.5]}>
          <mesh>
            <sphereGeometry args={[0.18, 8, 8]} />
            <meshBasicMaterial color="#fff2c9" />
          </mesh>
        </group>
      </group>
    </group>
  )
}

export default function MetroTrains() {
  const visibleLines = useStore((s) => s.visibleLines)
  const quality = useStore((s) => s.quality)
  const trains = simulation.trains()
  const perLineCap = quality === 'low' ? 1 : 2
  const counts = new Map<string, number>()
  const shown = trains.filter((t) => {
    if (!visibleLines[t.lineId]) return false
    const c = counts.get(t.lineId) ?? 0
    if (c >= perLineCap) return false
    counts.set(t.lineId, c + 1)
    return true
  })
  return (
    <group>
      {shown.map((t) => (
        <MetroTrain key={t.id} trainId={t.id} />
      ))}
    </group>
  )
}
