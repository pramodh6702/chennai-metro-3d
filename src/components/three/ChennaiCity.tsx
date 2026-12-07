import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { CityData } from '../../types'
import { useStore } from '../../store/useStore'
import { environment, lerp } from './env'
import {
  buildPolyIndex,
  mulberry32,
  pointInPolys,
  polygonsGeometry,
  ribbonGeometry,
  seaGeometry,
} from './cityGeometry'
import { project } from '../../lib/geo'
import { makeLabelSprite } from './labels'

interface Placement {
  x: number
  z: number
  w: number
  d: number
  h: number
  rot: number
  shade: number
}

const MAX_BUILDINGS = { low: 8000, medium: 17000, high: 26000 }

function generateCity(city: CityData, quality: 'low' | 'medium' | 'high') {
  const rand = mulberry32(20261207)
  const max = MAX_BUILDINGS[quality]
  const water = buildPolyIndex(city.water)
  const parks = buildPolyIndex(city.parks)
  const blocked = (x: number, z: number) => pointInPolys(x, z, water) || pointInPolys(x, z, parks)
  const buildings: Placement[] = []
  const occupied = new Set<string>()
  const cell = 34
  const mark = (x: number, z: number, r: number) => {
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++) occupied.add(`${Math.round(x / cell) + i}:${Math.round(z / cell) + j}`)
  }
  const isFree = (x: number, z: number) => !occupied.has(`${Math.round(x / cell)}:${Math.round(z / cell)}`)

  const roadBuildings = (ways: [number, number][][], step: number, roadHalf: number, scale: number) => {
    for (const way of ways) {
      if (buildings.length >= max) return
      const pts = way.map(([lat, lon]) => project(lat, lon))
      let carry = 0
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i]
        const b = pts[i + 1]
        const dx = b.x - a.x
        const dz = b.z - a.z
        const len = Math.hypot(dx, dz)
        if (len < 1) continue
        const nx = -dz / len
        const nz = dx / len
        let t = carry
        while (t < len) {
          if (buildings.length >= max) return
          const f = t / len
          const x = a.x + dx * f
          const z = a.z + dz * f
          for (const side of [-1, 1]) {
            if (rand() < 0.3) continue
            if (buildings.length >= max) return
            const off = roadHalf + 12 + rand() * 34
            const bx = x + nx * off * side
            const bz = z + nz * off * side
            if (blocked(bx, bz) || !isFree(bx, bz)) continue
            const dist = Math.hypot(bx, bz)
            const core = Math.exp(-dist / 4200)
            const h = (5 + rand() * 16) * scale * (1 + core * 2.6)
            const w = 6 + rand() * 12
            const d = 6 + rand() * 12
            buildings.push({ x: bx, z: bz, w, d, h: Math.min(h, 78), rot: Math.atan2(nx, nz) + (rand() - 0.5) * 0.25, shade: rand() })
            mark(bx, bz, 1)
          }
          t += step
        }
        carry = t - len
      }
    }
  }

  roadBuildings(city.majorRoads, quality === 'high' ? 48 : quality === 'medium' ? 60 : 80, 9, 1.25)
  roadBuildings(city.secondaryRoads, quality === 'high' ? 75 : quality === 'medium' ? 95 : 130, 5, 0.85)

  // block fill in the urban core
  const gridStep = quality === 'high' ? 95 : quality === 'medium' ? 120 : 160
  for (let x = -9000; x <= 9000; x += gridStep) {
    for (let z = -9000; z <= 9000; z += gridStep) {
      if (buildings.length >= max) break
      const jx = x + (rand() - 0.5) * gridStep * 0.6
      const jz = z + (rand() - 0.5) * gridStep * 0.6
      const dist = Math.hypot(jx, jz)
      if (dist > 8500) continue
      if (rand() > 0.4 + 0.35 * Math.exp(-dist / 5000)) continue
      if (blocked(jx, jz) || !isFree(jx, jz)) continue
      const core = Math.exp(-dist / 3800)
      const h = (4 + rand() * 12) * (1 + core * 2.2)
      buildings.push({
        x: jx, z: jz,
        w: 6 + rand() * 14, d: 6 + rand() * 14,
        h: Math.min(h, 60),
        rot: rand() * Math.PI,
        shade: rand(),
      })
      mark(jx, jz, 1)
    }
  }

  // trees along major roads
  const trees: { x: number; z: number; s: number }[] = []
  const treeRand = mulberry32(991)
  for (const way of city.majorRoads) {
    if (trees.length > 4200) break
    const pts = way.map(([lat, lon]) => project(lat, lon))
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1]
      const len = Math.hypot(b.x - a.x, b.z - a.z)
      for (let t = 0; t < len; t += 150) {
        if (trees.length > 4200) break
        const f = t / len
        const side = treeRand() > 0.5 ? 1 : -1
        const x = a.x + (b.x - a.x) * f + side * (12 + treeRand() * 6)
        const z = a.z + (b.z - a.z) * f + side * (12 + treeRand() * 6)
        if (blocked(x, z)) continue
        trees.push({ x, z, s: 0.7 + treeRand() * 0.8 })
      }
    }
  }
  // trees inside parks
  for (const way of city.parks) {
    if (trees.length > 5200) break
    const pts = way.map(([lat, lon]) => project(lat, lon))
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity
    for (const p of pts) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x)
      minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z)
    }
    if (maxX - minX > 3000 || maxZ - minZ > 3000) continue
    const n = Math.min(40, Math.floor(((maxX - minX) * (maxZ - minZ)) / 900))
    for (let i = 0; i < n; i++) {
      const x = minX + treeRand() * (maxX - minX)
      const z = minZ + treeRand() * (maxZ - minZ)
      if (!pointInPolys(x, z, [ { bbox: [minX, minZ, maxX, maxZ], pts } ])) continue
      trees.push({ x, z, s: 0.7 + treeRand() * 0.9 })
    }
  }

  // streetlights along major roads
  const lamps: { x: number; z: number; rot: number }[] = []
  for (const way of city.majorRoads) {
    if (lamps.length > 2400) break
    const pts = way.map(([lat, lon]) => project(lat, lon))
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1]
      const len = Math.hypot(b.x - a.x, b.z - a.z)
      for (let t = 0; t < len; t += 120) {
        if (lamps.length > 2400) break
        const f = t / len
        const x = a.x + (b.x - a.x) * f
        const z = a.z + (b.z - a.z) * f
        lamps.push({ x, z, rot: Math.atan2(b.x - a.x, b.z - a.z) })
      }
    }
  }

  return { buildings, trees, lamps }
}

function windowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, 64, 128)
  let seed = 3
  const rnd = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  for (let y = 6; y < 122; y += 12) {
    for (let x = 5; x < 58; x += 11) {
      if (rnd() > 0.55) {
        const warm = rnd()
        ctx.fillStyle = warm > 0.7 ? '#fff1c4' : warm > 0.3 ? '#ffca7a' : '#8fb6ff'
        ctx.fillRect(x, y, 5, 6)
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function Landmarks({ city }: { city: CityData }) {
  const items = useMemo(() => {
    return city.landmarks.map((l) => {
      const { x, z } = project(l.lat, l.lon)
      const label = makeLabelSprite(l.name, { color: '#dbe7ff', bg: 'rgba(9,15,26,0.72)', size: 30 })
      return { ...l, x, z, label }
    })
  }, [city])
  return (
    <group>
      {items.map((l, i) => (
        <group key={i} position={[l.x, 0, l.z]}>
          {l.kind === 'temple' && (
            <group>
              <mesh position={[0, 4, 0]}><boxGeometry args={[26, 8, 20]} /><meshStandardMaterial color="#b98b5e" roughness={0.8} /></mesh>
              <mesh position={[0, 18, -2]}><boxGeometry args={[13, 20, 11]} /><meshStandardMaterial color="#d8a76c" roughness={0.75} /></mesh>
              <mesh position={[0, 31, -2]}><coneGeometry args={[6, 8, 4]} /><meshStandardMaterial color="#e6c08a" roughness={0.7} /></mesh>
            </group>
          )}
          {l.kind === 'stadium' && (
            <group>
              <mesh position={[0, 6, 0]}><cylinderGeometry args={[58, 66, 12, 24, 1, true]} /><meshStandardMaterial color="#8d99a8" side={THREE.DoubleSide} roughness={0.9} /></mesh>
              <mesh position={[0, 1, 0]}><cylinderGeometry args={[46, 46, 2, 24]} /><meshStandardMaterial color="#3d7a45" roughness={1} /></mesh>
            </group>
          )}
          {l.kind === 'tower' && (
            <group>
              <mesh position={[0, 42, 0]}><boxGeometry args={[14, 84, 14]} /><meshStandardMaterial color="#93a2b3" roughness={0.6} metalness={0.1} /></mesh>
              <mesh position={[0, 92, 0]}><cylinderGeometry args={[0.6, 0.6, 26, 6]} /><meshStandardMaterial color="#b7c3d2" /></mesh>
            </group>
          )}
          {l.kind === 'lighthouse' && (
            <group>
              <mesh position={[0, 20, 0]}><cylinderGeometry args={[3.5, 6.5, 40, 12]} /><meshStandardMaterial color="#e8ecf2" roughness={0.7} /></mesh>
              <mesh position={[0, 43, 0]}><cylinderGeometry args={[3, 3, 6, 12]} /><meshStandardMaterial color="#1b2636" /></mesh>
              <mesh position={[0, 47, 0]}><sphereGeometry args={[2.2, 12, 12]} /><meshStandardMaterial color="#ffd27a" emissive="#ffb444" emissiveIntensity={1.4} /></mesh>
            </group>
          )}
          {(l.kind === 'heritage' || l.kind === 'museum' || l.kind === 'fort') && (
            <group>
              <mesh position={[0, 8, 0]}><boxGeometry args={[30, 16, 22]} /><meshStandardMaterial color="#a8846a" roughness={0.85} /></mesh>
              <mesh position={[0, 18, 0]}><boxGeometry args={[10, 6, 10]} /><meshStandardMaterial color="#c2a07f" roughness={0.8} /></mesh>
              {l.kind === 'museum' && (
                <mesh position={[0, 21, 0]}><sphereGeometry args={[6, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#b9a184" /></mesh>
              )}
            </group>
          )}
          {l.kind === 'church' && (
            <group>
              <mesh position={[0, 7, 0]}><boxGeometry args={[20, 14, 16]} /><meshStandardMaterial color="#e6e2d8" roughness={0.85} /></mesh>
              <mesh position={[0, 22, 0]}><coneGeometry args={[5, 14, 4]} /><meshStandardMaterial color="#d9d2c2" /></mesh>
            </group>
          )}
          {l.kind === 'bridge' && (
            <group>
              {[-40, -20, 0, 20, 40].map((bx) => (
                <mesh key={bx} position={[bx, 4, 0]}><boxGeometry args={[6, 8, 26]} /><meshStandardMaterial color="#8f9aa8" /></mesh>
              ))}
              <mesh position={[0, 9, 0]}><boxGeometry args={[100, 2.4, 18]} /><meshStandardMaterial color="#aab6c6" /></mesh>
            </group>
          )}
          {l.kind === 'park' && (
            <mesh position={[0, 0.4, 0]}><boxGeometry args={[300, 1.2, 220]} /><meshStandardMaterial color="#2f5e38" /></mesh>
          )}
          {l.kind === 'beach' && (
            <mesh position={[0, 0.3, 0]}><boxGeometry args={[60, 0.8, 900]} /><meshStandardMaterial color="#c9b98f" roughness={1} /></mesh>
          )}
          {l.kind === 'monument' && (
            <group>
              <mesh position={[0, 2, 0]}><boxGeometry args={[18, 4, 18]} /><meshStandardMaterial color="#a08a6e" /></mesh>
              <mesh position={[0, 16, 0]}><coneGeometry args={[5, 26, 4]} /><meshStandardMaterial color="#bda88a" /></mesh>
            </group>
          )}
          <primitive object={l.label} position={[0, l.kind === 'park' ? 40 : l.kind === 'tower' ? 115 : 60, 0]} />
        </group>
      ))}
    </group>
  )
}

const DAY_GROUND = new THREE.Color('#7d8b96')
const NIGHT_GROUND = new THREE.Color('#070d16')
const DAY_ROAD = new THREE.Color('#8b95a3')
const NIGHT_ROAD = new THREE.Color('#0e1624')
const DAY_ROAD2 = new THREE.Color('#79828f')
const NIGHT_ROAD2 = new THREE.Color('#0a111d')
const DAY_WATER = new THREE.Color('#4c7d90')
const NIGHT_WATER = new THREE.Color('#081827')
const DAY_PARK = new THREE.Color('#3f6a45')
const NIGHT_PARK = new THREE.Color('#08140f')
const DAY_BUILDING = new THREE.Color('#ffffff')
const NIGHT_BUILDING = new THREE.Color('#2c3d5c')
const DAY_LAMP = new THREE.Color('#3b4657')
const NIGHT_LAMP = new THREE.Color('#ffc06a')
const DAY_TREE = new THREE.Color('#2f5c3c')
const NIGHT_TREE = new THREE.Color('#0a1a13')

export default function ChennaiCity({ city }: { city: CityData }) {
  const quality = useStore((s) => s.quality)
  const xray = useStore((s) => s.xray)
  const shadows = quality !== 'low'

  const geometry = useMemo(() => {
    return {
      majorRoads: ribbonGeometry(city.majorRoads, 15, 0.12),
      secondaryRoads: ribbonGeometry(city.secondaryRoads, 8, 0.1),
      water: polygonsGeometry(city.water, 0.06),
      parks: polygonsGeometry(city.parks, 0.08),
      sea: seaGeometry(city.coastline.flat(), 0.02),
    }
  }, [city])

  const generated = useMemo(() => generateCity(city, quality), [city, quality])

  const buildingMesh = useRef<THREE.InstancedMesh>(null)
  const treeMesh = useRef<THREE.InstancedMesh>(null)
  const trunkMesh = useRef<THREE.InstancedMesh>(null)
  const lampMesh = useRef<THREE.InstancedMesh>(null)
  const lampHeadMesh = useRef<THREE.InstancedMesh>(null)
  const groundMat = useRef<THREE.MeshStandardMaterial>(null)
  const roadMat = useRef<THREE.MeshStandardMaterial>(null)
  const road2Mat = useRef<THREE.MeshStandardMaterial>(null)
  const waterMat = useRef<THREE.MeshStandardMaterial>(null)
  const parkMat = useRef<THREE.MeshStandardMaterial>(null)
  const buildingMat = useRef<THREE.MeshStandardMaterial>(null)
  const lampHeadMat = useRef<THREE.MeshBasicMaterial>(null)
  const treeMat = useRef<THREE.MeshStandardMaterial>(null)
  const lamp = useRef<THREE.Group>(null)

  const windowTex = useMemo(() => windowTexture(), [])

  useEffect(() => {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const pos = new THREE.Vector3()
    const scale = new THREE.Vector3()
    const color = new THREE.Color()
    if (buildingMesh.current) {
      generated.buildings.forEach((b, i) => {
        pos.set(b.x, 0, b.z)
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.rot)
        scale.set(b.w, b.h, b.d)
        m.compose(pos, q, scale)
        buildingMesh.current!.setMatrixAt(i, m)
        const tone = 0.42 + b.shade * 0.22
        color.setRGB(tone * 0.92, tone * 0.96, tone * 1.04)
        buildingMesh.current!.setColorAt(i, color)
      })
      buildingMesh.current.count = generated.buildings.length
      buildingMesh.current.instanceMatrix.needsUpdate = true
      if (buildingMesh.current.instanceColor) buildingMesh.current.instanceColor.needsUpdate = true
    }
    if (treeMesh.current) {
      generated.trees.forEach((t, i) => {
        pos.set(t.x, 5 * t.s, t.z)
        q.identity()
        scale.set(t.s, t.s, t.s)
        m.compose(pos, q, scale)
        treeMesh.current!.setMatrixAt(i, m)
      })
      treeMesh.current.count = generated.trees.length
      treeMesh.current.instanceMatrix.needsUpdate = true
    }
    if (trunkMesh.current) {
      generated.trees.forEach((t, i) => {
        pos.set(t.x, 1.4 * t.s, t.z)
        q.identity()
        scale.set(t.s, t.s, t.s)
        m.compose(pos, q, scale)
        trunkMesh.current!.setMatrixAt(i, m)
      })
      trunkMesh.current.count = generated.trees.length
      trunkMesh.current.instanceMatrix.needsUpdate = true
    }
    if (lampMesh.current) {
      generated.lamps.forEach((l, i) => {
        pos.set(l.x, shadows ? 0 : 0, l.z)
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), l.rot)
        scale.set(1, 1, 1)
        m.compose(pos, q, scale)
        lampMesh.current!.setMatrixAt(i, m)
      })
      lampMesh.current.count = generated.lamps.length
      lampMesh.current.instanceMatrix.needsUpdate = true
    }
    if (lampHeadMesh.current) {
      generated.lamps.forEach((l, i) => {
        pos.set(l.x, 7.4, l.z)
        q.identity()
        scale.set(1, 1, 1)
        m.compose(pos, q, scale)
        lampHeadMesh.current!.setMatrixAt(i, m)
      })
      lampHeadMesh.current.count = generated.lamps.length
      lampHeadMesh.current.instanceMatrix.needsUpdate = true
    }
  }, [generated, shadows])

  useFrame(() => {
    const n = environment.night
    if (groundMat.current) {
      groundMat.current.color.lerpColors(DAY_GROUND, NIGHT_GROUND, n)
      groundMat.current.opacity = xray ? 0.16 : 1
    }
    if (roadMat.current) roadMat.current.color.lerpColors(DAY_ROAD, NIGHT_ROAD, n)
    if (road2Mat.current) road2Mat.current.color.lerpColors(DAY_ROAD2, NIGHT_ROAD2, n)
    if (waterMat.current) {
      waterMat.current.color.lerpColors(DAY_WATER, NIGHT_WATER, n)
      waterMat.current.opacity = lerp(0.85, 0.95, n)
    }
    if (parkMat.current) parkMat.current.color.lerpColors(DAY_PARK, NIGHT_PARK, n)
    if (buildingMat.current) {
      buildingMat.current.color.lerpColors(DAY_BUILDING, NIGHT_BUILDING, n)
      buildingMat.current.emissiveIntensity = n * 1.5
    }
    if (lampHeadMat.current) lampHeadMat.current.color.lerpColors(DAY_LAMP, NIGHT_LAMP, n)
    if (treeMat.current) treeMat.current.color.lerpColors(DAY_TREE, NIGHT_TREE, n)
  })

  useEffect(() => {
    if (!groundMat.current) return
    groundMat.current.transparent = xray
    groundMat.current.depthWrite = !xray
    groundMat.current.needsUpdate = true
  }, [xray])

  return (
    <group>
      {/* ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow={shadows}>
        <planeGeometry args={[60000, 60000, 1, 1]} />
        <meshStandardMaterial ref={groundMat} color="#7d8b96" roughness={1} metalness={0} />
      </mesh>

      {/* sea */}
      <mesh geometry={geometry.sea} position={[0, 0.02, 0]}>
        <meshStandardMaterial color="#0a1c2e" roughness={0.35} metalness={0.25} transparent opacity={0.95} />
      </mesh>

      {/* water bodies */}
      <mesh geometry={geometry.water}>
        <meshStandardMaterial ref={waterMat} color="#4c7d90" roughness={0.3} metalness={0.2} transparent opacity={0.88} />
      </mesh>

      {/* parks */}
      <mesh geometry={geometry.parks}>
        <meshStandardMaterial ref={parkMat} color="#3f6a45" roughness={1} />
      </mesh>

      {/* roads */}
      <mesh geometry={geometry.majorRoads}>
        <meshStandardMaterial ref={roadMat} color="#8b95a3" roughness={0.95} />
      </mesh>
      <mesh geometry={geometry.secondaryRoads}>
        <meshStandardMaterial ref={road2Mat} color="#79828f" roughness={0.95} />
      </mesh>

      {/* buildings */}
      <instancedMesh ref={buildingMesh} args={[undefined, undefined, MAX_BUILDINGS[quality]]} castShadow={shadows} receiveShadow={false} frustumCulled>
        <boxGeometry args={[1, 1, 1]} onUpdate={(g) => g.translate(0, 0.5, 0)} />
        <meshStandardMaterial
          ref={buildingMat}
          color="#ffffff"
          roughness={0.85}
          metalness={0.05}
          emissive="#ffca7a"
          emissiveMap={windowTex}
          emissiveIntensity={0}
        />
      </instancedMesh>

      {/* trees */}
      <instancedMesh ref={treeMesh} args={[undefined, undefined, 5200]}>
        <coneGeometry args={[3.4, 8, 6]} />
        <meshStandardMaterial ref={treeMat} color="#2f5c3c" roughness={1} />
      </instancedMesh>
      <instancedMesh ref={trunkMesh} args={[undefined, undefined, 5200]}>
        <cylinderGeometry args={[0.4, 0.55, 2.8, 5]} />
        <meshStandardMaterial color="#4a3b2a" roughness={1} />
      </instancedMesh>

      {/* streetlights */}
      <instancedMesh ref={lampMesh} args={[undefined, undefined, 2400]}>
        <cylinderGeometry args={[0.18, 0.28, 7.5, 5]} />
        <meshStandardMaterial color="#3a4453" roughness={0.7} metalness={0.4} />
      </instancedMesh>
      <instancedMesh ref={lampHeadMesh} args={[undefined, undefined, 2400]}>
        <sphereGeometry args={[0.65, 8, 8]} />
        <meshBasicMaterial ref={lampHeadMat} color="#3b4657" />
      </instancedMesh>

      <Landmarks city={city} />
      <group ref={lamp} />
    </group>
  )
}
