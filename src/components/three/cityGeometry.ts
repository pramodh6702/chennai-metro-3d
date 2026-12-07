import * as THREE from 'three'
import { project } from '../../lib/geo'

export type LatLon = [number, number]

export function mulberry32(seed: number) {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Flat road ribbons merged into a single geometry (one draw call per class). */
export function ribbonGeometry(ways: LatLon[][], width: number, y = 0.1): THREE.BufferGeometry {
  const half = width / 2
  const positions: number[] = []
  for (const way of ways) {
    if (way.length < 2) continue
    const pts = way.map(([lat, lon]) => project(lat, lon))
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]
      const b = pts[i + 1]
      const dx = b.x - a.x
      const dz = b.z - a.z
      const len = Math.hypot(dx, dz)
      if (len < 0.5) continue
      const nx = (-dz / len) * half
      const nz = (dx / len) * half
      const ax = a.x - nx, az = a.z - nz
      const bx = a.x + nx, bz = a.z + nz
      const cx = b.x + nx, cz = b.z + nz
      const ex = b.x - nx, ez = b.z - nz
      // two triangles (up-facing: counter-clockwise when seen from +y)
      positions.push(ax, y, az, bx, y, bz, cx, y, cz)
      positions.push(ax, y, az, cx, y, cz, ex, y, ez)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.computeVertexNormals()
  return geo
}

/** Merged flat polygons (water, parks) as a single geometry. */
export function polygonsGeometry(ways: LatLon[][], y = 0.05, maxPoints = 60): THREE.BufferGeometry {
  const positions: number[] = []
  for (const way of ways) {
    if (way.length < 3) continue
    let pts = way
    if (pts.length > maxPoints) {
      const step = Math.ceil(pts.length / maxPoints)
      pts = pts.filter((_, i) => i % step === 0)
    }
    const shape = new THREE.Shape()
    pts.forEach(([lat, lon], i) => {
      const { x, z } = project(lat, lon)
      if (i === 0) shape.moveTo(x, -z)
      else shape.lineTo(x, -z)
    })
    try {
      const geo = new THREE.ShapeGeometry(shape)
      geo.rotateX(-Math.PI / 2)
      const pos = geo.getAttribute('position')
      for (let i = 0; i < pos.count; i++) {
        positions.push(pos.getX(i), y, pos.getZ(i))
      }
      geo.dispose()
    } catch {
      /* degenerate polygon */
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.computeVertexNormals()
  return geo
}

/** Build a sea polygon on the east side of the coastline. */
export function seaGeometry(coastline: LatLon[], y = 0.02): THREE.BufferGeometry {
  if (coastline.length < 2) return new THREE.BufferGeometry()
  const sorted = [...coastline].sort((a, b) => b[0] - a[0])
  const east = Math.max(...coastline.map((p) => p[1])) + 0.35
  const pts: LatLon[] = [...sorted, [sorted[sorted.length - 1][0], east], [sorted[0][0], east]]
  const shape = new THREE.Shape()
  pts.forEach(([lat, lon], i) => {
    const { x, z } = project(lat, lon)
    if (i === 0) shape.moveTo(x, -z)
    else shape.lineTo(x, -z)
  })
  const geo = new THREE.ShapeGeometry(shape)
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, y, 0)
  return geo
}

interface Poly {
  bbox: [number, number, number, number]
  pts: { x: number; z: number }[]
}

export function buildPolyIndex(ways: LatLon[][]): Poly[] {
  const out: Poly[] = []
  for (const way of ways) {
    if (way.length < 3) continue
    const pts = way.map(([lat, lon]) => project(lat, lon))
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity
    for (const p of pts) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x)
      minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z)
    }
    out.push({ bbox: [minX, minZ, maxX, maxZ], pts })
  }
  return out
}

export function pointInPolys(x: number, z: number, polys: Poly[]): boolean {
  for (const poly of polys) {
    const [minX, minZ, maxX, maxZ] = poly.bbox
    if (x < minX || x > maxX || z < minZ || z > maxZ) continue
    const pts = poly.pts
    let inside = false
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i].x, zi = pts[i].z, xj = pts[j].x, zj = pts[j].z
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside
    }
    if (inside) return true
  }
  return false
}
