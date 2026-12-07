import { project } from '../lib/geo'
import networkJson from './network.json'
import type { LineId, MetroLine, NetworkData, Station, TrackPoint } from '../types'

const raw = networkJson as unknown as NetworkData

export const ORIGIN = raw.meta.origin
export const ATTRIBUTION = raw.meta.attribution

/** Display heights (metres) for the digital-twin city view. Geographic x/z are exact. */
export const TRACK_HEIGHT = {
  elevated: 13,
  ground: 2,
  underground: 0.6,
} as const

export const stations: Station[] = raw.stations.map((s) => {
  const { x, z } = project(s.latitude, s.longitude)
  return {
    ...s,
    x,
    z,
    lineNames: s.lines.map((id) => raw.lines.find((l) => l.id === id)?.name ?? id),
  }
})

export const stationById = new Map(stations.map((s) => [s.id, s]))

function pathDistance(a: TrackPoint, b: TrackPoint) {
  return Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)
}

function buildLine(line: (typeof raw.lines)[number]): MetroLine {
  const segments = line.track.map((seg) => ({
    kind: seg.kind,
    schematic: !!seg.schematic,
    points: seg.pts.map(([lat, lon]) => {
      const { x, z } = project(lat, lon)
      return { x, y: TRACK_HEIGHT[seg.kind], z }
    }),
  }))

  // flatten into a single path
  const path: TrackPoint[] = []
  for (const seg of segments) {
    for (const p of seg.points) {
      const last = path[path.length - 1]
      if (!last || Math.hypot(p.x - last.x, p.z - last.z) > 0.5) path.push(p)
    }
  }

  const lineStations = line.stationIds
    .map((id) => stationById.get(id))
    .filter((s): s is Station => !!s)

  // orient the path along the station order
  if (path.length > 1 && lineStations.length > 1) {
    const first = lineStations[0]
    const last = lineStations[lineStations.length - 1]
    const d = (p: TrackPoint, s: Station) => Math.hypot(p.x - s.x, p.z - s.z)
    const forward = d(path[0], first) + d(path[path.length - 1], last)
    const backward = d(path[0], last) + d(path[path.length - 1], first)
    if (backward < forward) path.reverse()
  }

  // cumulative distance along path
  const cum: number[] = [0]
  for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + pathDistance(path[i - 1], path[i]))

  // station distance = nearest path vertex
  const stationDistances = lineStations.map((s, idx) => {
    let best = 0
    let bd = Infinity
    for (let i = 0; i < path.length; i++) {
      const dd = (path[i].x - s.x) ** 2 + (path[i].z - s.z) ** 2
      if (dd < bd) {
        bd = dd
        best = i
      }
    }
    return cum[best]
  })

  // enforce monotonic station distances
  for (let i = 1; i < stationDistances.length; i++) {
    if (stationDistances[i] < stationDistances[i - 1]) stationDistances[i] = stationDistances[i - 1]
  }

  return {
    ...line,
    stations: lineStations,
    segments,
    path,
    stationDistances,
  }
}

export const lines: MetroLine[] = raw.lines.map(buildLine)
export const lineById = new Map(lines.map((l) => [l.id, l]))

export const LINE_IDS: LineId[] = ['blue', 'green', 'purple', 'yellow', 'red']

export const STATUS_LABEL: Record<string, string> = {
  operational: 'Operational',
  partial: 'Partially operational',
  under_construction: 'Under construction',
}

export const stationStatusLabel = (status: string) =>
  status === 'operational' ? 'In service' : 'Under construction'

export function stationLines(station: Station): MetroLine[] {
  return station.lines.map((id) => lineById.get(id)!).filter(Boolean)
}

/** Interchange stations that connect two or more lines. */
export const interchanges = stations.filter((s) => s.interchange)

export const networkStats = {
  stations: stations.length,
  lines: lines.length,
  operationalLines: lines.filter((l) => l.status === 'operational').length,
  interchangeCount: interchanges.length,
  routeKm: lines.reduce((acc, l) => acc + l.lengthKm, 0),
  operationalStations: stations.filter((s) => s.status === 'operational').length,
}

export { raw as networkRaw }
