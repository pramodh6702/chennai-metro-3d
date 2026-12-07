import type { NetworkData } from '../types'
import networkJson from '../data/network.json'

const network = networkJson as unknown as NetworkData
const ORIGIN = network.meta.origin
const M_PER_DEG_LAT = 110574
const M_PER_DEG_LON = 111320 * Math.cos((ORIGIN.latitude * Math.PI) / 180)

/** Project a geographic coordinate to local metres (x east, z south). */
export function project(lat: number, lon: number): { x: number; z: number } {
  return {
    x: (lon - ORIGIN.longitude) * M_PER_DEG_LON,
    z: -(lat - ORIGIN.latitude) * M_PER_DEG_LAT,
  }
}

export function unproject(x: number, z: number): { lat: number; lon: number } {
  return {
    lat: ORIGIN.latitude - z / M_PER_DEG_LAT,
    lon: ORIGIN.longitude + x / M_PER_DEG_LON,
  }
}

/** Local planar distance in metres between two geographic points. */
export function geoDistance(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const dx = (bLon - aLon) * M_PER_DEG_LON
  const dz = -(bLat - aLat) * M_PER_DEG_LAT
  return Math.hypot(dx, dz)
}

export function formatKm(km: number): string {
  return km >= 100 ? km.toFixed(0) : km.toFixed(1)
}

export function formatDistance(metres: number): string {
  if (metres >= 1000) return `${(metres / 1000).toFixed(2)} km`
  return `${Math.round(metres)} m`
}
