import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { lineById, lines, stationById, stations } from '../../data/network'
import { useStore } from '../../store/useStore'
import type { LineId, MetroLine, Station, TrackPoint } from '../../types'
import { makeLabelSprite } from './labels'
import { environment, lerp } from './env'

const STATION_Y = { elevated: 13, ground: 2.2, underground: 0.4 } as const

function offsetPoints(points: TrackPoint[], off: number): [number, number, number][] {
  const out: [number, number, number][] = []
  for (let i = 0; i < points.length; i++) {
    const p = points[i]
    const q = points[Math.min(points.length - 1, i + 1)]
    const r = points[Math.max(0, i - 1)]
    const dx = q.x - r.x
    const dz = q.z - r.z
    const len = Math.hypot(dx, dz) || 1
    out.push([p.x + (-dz / len) * off, p.y, p.z + (dx / len) * off])
  }
  return out
}

function deckGeometry(segments: { points: TrackPoint[] }[], width: number, depth: number) {
  const positions: number[] = []
  const half = width / 2
  const addQuad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z)
    positions.push(a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z)
  }
  for (const seg of segments) {
    const pts = seg.points
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]
      const b = pts[i + 1]
      const dx = b.x - a.x
      const dz = b.z - a.z
      const len = Math.hypot(dx, dz)
      if (len < 0.3) continue
      const nx = (-dz / len) * half
      const nz = (dx / len) * half
      const aL = new THREE.Vector3(a.x - nx, a.y, a.z - nz)
      const aR = new THREE.Vector3(a.x + nx, a.y, a.z + nz)
      const bL = new THREE.Vector3(b.x - nx, b.y, b.z - nz)
      const bR = new THREE.Vector3(b.x + nx, b.y, b.z + nz)
      // deck top
      addQuad(aL, aR, bR, bL)
      // side skirts
      addQuad(aL.clone().setY(a.y - depth), aL, bL, bL.clone().setY(b.y - depth))
      addQuad(aR, aR.clone().setY(a.y - depth), bR.clone().setY(b.y - depth), bR)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.computeVertexNormals()
  return geo
}

function MetroTrack({ line, dim }: { line: MetroLine; dim: boolean }) {
  const deck = useMemo(
    () => deckGeometry(line.segments.filter((s) => s.kind === 'elevated'), 6.4, 1.1),
    [line],
  )
  const deckMat = useRef<THREE.MeshStandardMaterial>(null)
  const pillarPositions = useMemo(() => {
    const out: { x: number; z: number; y: number; h: number }[] = []
    for (const seg of line.segments) {
      if (seg.kind !== 'elevated') continue
      let carry = 0
      for (let i = 0; i < seg.points.length - 1; i++) {
        const a = seg.points[i]
        const b = seg.points[i + 1]
        const len = Math.hypot(b.x - a.x, b.z - a.z)
        let t = carry
        while (t < len) {
          const f = t / len
          out.push({ x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, y: 0, h: a.y })
          t += 42
        }
        carry = t - len
      }
    }
    return out
  }, [line])
  const pillarMesh = useRef<THREE.InstancedMesh>(null)
  const pillarMat = useRef<THREE.MeshStandardMaterial>(null)

  useEffect(() => {
    if (!pillarMesh.current) return
    const m = new THREE.Matrix4()
    pillarPositions.forEach((p, i) => {
      m.compose(new THREE.Vector3(p.x, p.h / 2, p.z), new THREE.Quaternion(), new THREE.Vector3(1.6, p.h, 1.6))
      pillarMesh.current!.setMatrixAt(i, m)
    })
    pillarMesh.current.count = pillarPositions.length
    pillarMesh.current.instanceMatrix.needsUpdate = true
  }, [pillarPositions])

  useFrame(() => {
    const n = environment.night
    if (deckMat.current) deckMat.current.color.lerpColors(new THREE.Color('#98a3b1'), new THREE.Color('#1a2436'), n)
    if (pillarMat.current) pillarMat.current.color.lerpColors(new THREE.Color('#7d8794'), new THREE.Color('#131c2b'), n)
  })

  const opacity = dim ? 0.16 : 1

  return (
    <group>
      {line.segments.map((seg, i) => {
        if (seg.points.length < 2) return null
        const pts = seg.points.map((p) => [p.x, p.y, p.z] as [number, number, number])
        if (seg.kind === 'underground') {
          return (
            <Line
              key={i}
              points={pts}
              color={line.color}
              lineWidth={2}
              dashed
              dashSize={14}
              gapSize={10}
              transparent
              opacity={0.75 * opacity}
            />
          )
        }
        return (
          <group key={i}>
            <Line points={offsetPoints(seg.points, 1.35)} color="#3d4a5d" lineWidth={1.1} transparent opacity={opacity} />
            <Line points={offsetPoints(seg.points, -1.35)} color="#3d4a5d" lineWidth={1.1} transparent opacity={opacity} />
            <Line points={pts} color={line.color} lineWidth={1.6} transparent opacity={0.85 * opacity} />
          </group>
        )
      })}
      {line.segments.some((s) => s.kind === 'elevated') && (
        <>
          <mesh geometry={deck}>
            <meshStandardMaterial ref={deckMat} color="#98a3b1" roughness={0.8} metalness={0.1} transparent opacity={0.95 * opacity} />
          </mesh>
          <instancedMesh ref={pillarMesh} args={[undefined, undefined, Math.max(1, pillarPositions.length)]}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial ref={pillarMat} color="#7d8794" roughness={0.85} />
          </instancedMesh>
        </>
      )}
    </group>
  )
}

function stationAccent(station: Station): string {
  const l = lineById.get(station.lines[0])
  return l?.color ?? '#3b82f6'
}

interface InstanceEntry {
  station: Station
  x: number
  z: number
  y: number
  scale: number
}

function StationInstances({ entries, dimmed }: { entries: InstanceEntry[]; dimmed: Set<string> }) {
  const selectStation = useStore((s) => s.selectStation)
  const hovered = useStore((s) => s.hoveredStationId)
  const selected = useStore((s) => s.selectedStationId)
  const bodyRef = useRef<THREE.InstancedMesh>(null)
  const roofRef = useRef<THREE.InstancedMesh>(null)
  const groundRef = useRef<THREE.InstancedMesh>(null)
  const [hover, setHover] = useState<string | null>(null)

  const elevated = useMemo(() => entries.filter((e) => e.station.type === 'elevated'), [entries])
  const underground = useMemo(() => entries.filter((e) => e.station.type === 'underground'), [entries])
  const ground = useMemo(() => entries.filter((e) => e.station.type === 'ground'), [entries])

  const bodyGeo = useMemo(() => {
    const parts: THREE.BufferGeometry[] = []
    for (const z of [-8.5, 8.5]) {
      const slab = new THREE.BoxGeometry(64, 2.4, 5)
      slab.translate(0, 1.2, z)
      parts.push(slab)
    }
    for (const x of [-26, -9, 9, 26]) {
      for (const z of [-8.5, 8.5]) {
        const col = new THREE.BoxGeometry(0.9, 5.2, 0.9)
        col.translate(x, 4.8, z)
        parts.push(col)
      }
    }
    return mergeGeometries(parts)
  }, [])
  const roofGeo = useMemo(() => {
    const roof = new THREE.BoxGeometry(66, 0.7, 21)
    roof.translate(0, 7.6, 0)
    return roof
  }, [])
  const pavilionGeo = useMemo(() => {
    const base = new THREE.BoxGeometry(16, 6, 11)
    base.translate(0, 3, 0)
    const sign = new THREE.BoxGeometry(10, 2.4, 0.4)
    sign.translate(0, 8.6, 0)
    return mergeGeometries([base, sign])
  }, [])

  useEffect(() => {
    const m = new THREE.Matrix4()
    const color = new THREE.Color()
    const setAll = (
      mesh: THREE.InstancedMesh | null,
      list: InstanceEntry[],
      yFn: (e: InstanceEntry) => number,
      colored: boolean,
    ) => {
      if (!mesh) return
      list.forEach((e, i) => {
        m.compose(new THREE.Vector3(e.x, yFn(e), e.z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1))
        mesh.setMatrixAt(i, m)
        if (colored) {
          const c = new THREE.Color(stationAccent(e.station))
          const isDim = dimmed.has(e.station.id)
          if (isDim) c.multiplyScalar(0.25)
          color.copy(c)
          mesh.setColorAt(i, color)
        }
      })
      mesh.count = list.length
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
    setAll(bodyRef.current, elevated, () => 13, false)
    setAll(roofRef.current, elevated, () => 13, true)
    setAll(groundRef.current, [...underground, ...ground], (e) => (e.station.type === 'underground' ? 0 : 2.2), true)
  }, [elevated, underground, ground, dimmed])

  const handlers = (list: InstanceEntry[]) => ({
    onClick: (e: { stopPropagation: () => void; instanceId?: number }) => {
      e.stopPropagation()
      if (e.instanceId === undefined) return
      const st = list[e.instanceId]
      if (st) selectStation(st.station.id)
    },
    onPointerOver: (e: { stopPropagation: () => void; instanceId?: number }) => {
      e.stopPropagation()
      if (e.instanceId === undefined) return
      setHover(list[e.instanceId]?.station.id ?? null)
    },
    onPointerOut: () => setHover(null),
  })

  return (
    <group>
      <instancedMesh ref={bodyRef} args={[undefined, undefined, Math.max(1, elevated.length)]} geometry={bodyGeo} {...handlers(elevated)}>
        <meshStandardMaterial color="#8f99a6" roughness={0.8} />
      </instancedMesh>
      <instancedMesh ref={roofRef} args={[undefined, undefined, Math.max(1, elevated.length)]} geometry={roofGeo} {...handlers(elevated)}>
        <meshStandardMaterial color="#ffffff" roughness={0.6} metalness={0.2} />
      </instancedMesh>
      <instancedMesh ref={groundRef} args={[undefined, undefined, Math.max(1, underground.length + ground.length)]} geometry={pavilionGeo} {...handlers([...underground, ...ground])}>
        <meshStandardMaterial color="#ffffff" roughness={0.7} />
      </instancedMesh>
      {(hover || hovered) && <HoverBeacon stationId={hover || hovered || ''} />}
      {selected && <SelectedBeacon stationId={selected} />}
    </group>
  )
}

function HoverBeacon({ stationId }: { stationId: string }) {
  const s = stationById.get(stationId)
  if (!s) return null
  const y = STATION_Y[s.type]
  return (
    <mesh position={[s.x, y + 14, s.z]}>
      <ringGeometry args={[10, 12.5, 32]} />
      <meshBasicMaterial color="#7dd3fc" transparent opacity={0.85} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
  )
}

function SelectedBeacon({ stationId }: { stationId: string }) {
  const s = stationById.get(stationId)
  const ring = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (!ring.current) return
    const t = clock.elapsedTime
    ring.current.rotation.z = t * 0.6
    const k = 1 + Math.sin(t * 2) * 0.08
    ring.current.scale.setScalar(k)
  })
  if (!s) return null
  const y = STATION_Y[s.type]
  const color = stationAccent(s)
  return (
    <group position={[s.x, y + 12, s.z]}>
      <mesh ref={ring}>
        <ringGeometry args={[13, 15.5, 40]} />
        <meshBasicMaterial color={color} transparent opacity={0.9} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh>
        <ringGeometry args={[7, 8, 40]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.7} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh position={[0, 18, 0]}>
        <cylinderGeometry args={[0.5, 3.4, 36, 16, 1, true]} />
        <meshBasicMaterial color={color} transparent opacity={0.13} side={THREE.DoubleSide} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
    </group>
  )
}

/** Detailed station model for the selected station. */
function StationFocus() {
  const stationId = useStore((s) => s.selectedStationId)
  const station = stationId ? stationById.get(stationId) : null
  const matRef = useRef<THREE.MeshStandardMaterial>(null)
  const canopyRef = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(() => {
    const n = environment.night
    if (matRef.current) matRef.current.color.lerpColors(new THREE.Color('#aab4c2'), new THREE.Color('#243248'), n)
    if (canopyRef.current) canopyRef.current.emissiveIntensity = n * 0.9
  })
  const label = useMemo(() => (station ? makeLabelSprite(station.name, { color: '#ffffff', bg: 'rgba(10,18,32,0.85)', size: 26 }) : null), [station])
  if (!station) return null
  const y = STATION_Y[station.type]
  const color = stationAccent(station)
  const isElevated = station.type === 'elevated'
  return (
    <group position={[station.x, 0, station.z]}>
      <group position={[0, y, 0]}>
        {/* side platforms */}
        {[-8.5, 8.5].map((z) => (
          <group key={z}>
            <mesh position={[0, 0.7, z]} castShadow>
              <boxGeometry args={[86, 1.4, 6]} />
              <meshStandardMaterial ref={z === 8.5 ? matRef : undefined} color="#aab4c2" roughness={0.8} />
            </mesh>
          </group>
        ))}
        {/* track beds */}
        <mesh position={[0, 0.25, 0]}>
          <boxGeometry args={[120, 0.5, 7]} />
          <meshStandardMaterial color="#3b4655" roughness={0.9} />
        </mesh>
        {/* canopy */}
        <mesh position={[0, 12.5, 0]}>
          <boxGeometry args={[92, 0.9, 26]} />
          <meshStandardMaterial ref={canopyRef} color={color} roughness={0.4} metalness={0.3} emissive={color} emissiveIntensity={0} />
        </mesh>
        {[-38, -13, 13, 38].map((x) =>
          [-11, 11].map((z) => (
            <mesh key={`${x}-${z}`} position={[x, 6.5, z]}>
              <boxGeometry args={[0.9, 11, 0.9]} />
              <meshStandardMaterial color="#8b95a3" roughness={0.6} metalness={0.4} />
            </mesh>
          )),
        )}
        {/* platform screen doors */}
        {[-5.1, 5.1].map((z) => (
          <mesh key={z} position={[0, 2.6, z]}>
            <boxGeometry args={[84, 2.6, 0.25]} />
            <meshStandardMaterial color="#9fb0c4" roughness={0.2} metalness={0.6} transparent opacity={0.55} />
          </mesh>
        ))}
        {/* escalator / stairs */}
        <mesh position={[30, 3, 8.5]} rotation={[0, 0, Math.PI / 5]}>
          <boxGeometry args={[18, 1, 3]} />
          <meshStandardMaterial color="#7f8b9b" roughness={0.7} />
        </mesh>
        {/* station sign */}
        {label && <primitive object={label} position={[0, 17, 0]} />}
        {/* lights */}
        {[-30, 0, 30].map((x) => (
          <mesh key={x} position={[x, 11.6, 0]}>
            <boxGeometry args={[6, 0.3, 1.6]} />
            <meshStandardMaterial color="#fff4d8" emissive="#ffe7b0" emissiveIntensity={1.6} />
          </mesh>
        ))}
      </group>
      {station.type === 'underground' && (
        <group position={[0, -16, 0]}>
          <mesh position={[0, -2, 0]}>
            <boxGeometry args={[96, 8, 26]} />
            <meshStandardMaterial color="#1b2638" roughness={0.9} />
          </mesh>
          <mesh position={[0, 2.4, 0]}>
            <boxGeometry args={[90, 1.2, 20]} />
            <meshStandardMaterial color="#9aa7b8" roughness={0.8} />
          </mesh>
          <mesh position={[0, 5.5, 0]}>
            <boxGeometry args={[90, 0.4, 20]} />
            <meshStandardMaterial color="#fff4d8" emissive="#ffe7b0" emissiveIntensity={1.4} />
          </mesh>
        </group>
      )}
      {!isElevated && station.type === 'ground' && null}
    </group>
  )
}

function StationLabels({ visible }: { visible: LineId[] }) {
  const showLabels = useStore((s) => s.showLabels)
  const selectedLineId = useStore((s) => s.selectedLineId)
  const selectedStationId = useStore((s) => s.selectedStationId)
  const hoveredStationId = useStore((s) => s.hoveredStationId)
  const labels = useMemo(() => {
    const out: { id: string; sprite: THREE.Sprite }[] = []
    const pool = stations.filter((s) => {
      const onVisible = s.lines.some((l) => visible.includes(l))
      if (!onVisible) return false
      if (selectedStationId === s.id || hoveredStationId === s.id) return true
      if (selectedLineId !== 'all') return s.lines.includes(selectedLineId)
      return s.interchange
    })
    for (const s of pool.slice(0, 46)) {
      out.push({ id: s.id, sprite: makeLabelSprite(s.name, { color: '#e8f0ff', bg: 'rgba(8,14,26,0.72)', size: 24 }) })
    }
    return out
  }, [visible, selectedLineId, selectedStationId, hoveredStationId])
  if (!showLabels) return null
  return (
    <group>
      {labels.map((l) => {
        const s = stationById.get(l.id)!
        const y = STATION_Y[s.type] + (s.type === 'elevated' ? 26 : 16)
        return <primitive key={l.id} object={l.sprite} position={[s.x, y, s.z]} />
      })}
    </group>
  )
}

function JourneyPath() {
  const journey = useStore((s) => s.journey)
  const points = useMemo(() => {
    if (!journey || journey.stationIds.length < 2) return []
    const out: [number, number, number][] = []
    for (let i = 0; i < journey.stationIds.length - 1; i++) {
      const a = stationById.get(journey.stationIds[i])
      const b = stationById.get(journey.stationIds[i + 1])
      if (!a || !b) continue
      const shared = a.lines.find((l) => b.lines.includes(l))
      const line = shared ? lineById.get(shared) : undefined
      if (line) {
        const ia = line.stations.findIndex((s) => s.id === a.id)
        const ib = line.stations.findIndex((s) => s.id === b.id)
        if (ia >= 0 && ib >= 0) {
          const da = line.stationDistances[ia]
          const db = line.stationDistances[ib]
          const lo = Math.min(da, db)
          const hi = Math.max(da, db)
          let cum = 0
          const slice: TrackPoint[] = []
          for (let p = 0; p < line.path.length; p++) {
            if (p > 0) cum += Math.hypot(line.path[p].x - line.path[p - 1].x, line.path[p].z - line.path[p - 1].z)
            if (cum >= lo && cum <= hi) slice.push(line.path[p])
          }
          const ordered = da < db ? slice : slice.reverse()
          ordered.forEach((p, j) => {
            if (j === 0 && out.length) return
            out.push([p.x, p.y + 1.2, p.z])
          })
          continue
        }
      }
      out.push([a.x, STATION_Y[a.type] + 1.2, a.z], [b.x, STATION_Y[b.type] + 1.2, b.z])
    }
    return out
  }, [journey])
  if (points.length < 2) return null
  return (
    <group>
      <Line points={points} color="#f5c542" lineWidth={4.5} transparent opacity={0.95} />
      <Line points={points.map(([x, y, z]) => [x, y + 0.35, z] as [number, number, number])} color="#ffffff" lineWidth={1.4} transparent opacity={0.8} />
    </group>
  )
}

export default function MetroNetwork() {
  const visibleLines = useStore((s) => s.visibleLines)
  const selectedLineId = useStore((s) => s.selectedLineId)
  const visible = lines.filter((l) => visibleLines[l.id])
  const visibleIds = visible.map((l) => l.id)

  const entries = useMemo<InstanceEntry[]>(() => {
    const seen = new Set<string>()
    const out: InstanceEntry[] = []
    for (const line of visible) {
      for (const s of line.stations) {
        if (seen.has(s.id)) continue
        seen.add(s.id)
        out.push({ station: s, x: s.x, z: s.z, y: STATION_Y[s.type], scale: 1 })
      }
    }
    return out
  }, [visible])

  const dimmed = useMemo(() => {
    const set = new Set<string>()
    if (selectedLineId === 'all') return set
    for (const s of stations) if (!s.lines.includes(selectedLineId)) set.add(s.id)
    return set
  }, [selectedLineId])

  return (
    <group>
      {visible.map((line) => (
        <MetroTrack key={line.id} line={line} dim={selectedLineId !== 'all' && selectedLineId !== line.id} />
      ))}
      <StationInstances entries={entries} dimmed={dimmed} />
      <StationLabels visible={visibleIds} />
      <StationFocus />
      <JourneyPath />
    </group>
  )
}
