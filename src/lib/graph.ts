import type { Journey, LineId, MetroLine } from '../types'

export interface GraphEdge {
  to: string
  lineId: LineId
  distance: number
}

export type MetroGraph = Map<string, GraphEdge[]>

/** Build a station graph: consecutive stations on each line are connected. */
export function buildGraph(lines: MetroLine[]): MetroGraph {
  const g: MetroGraph = new Map()
  const add = (from: string, to: string, lineId: LineId, distance: number) => {
    if (!g.has(from)) g.set(from, [])
    g.get(from)!.push({ to, lineId, distance })
  }
  for (const line of lines) {
    for (let i = 0; i < line.stations.length - 1; i++) {
      const a = line.stations[i].id
      const b = line.stations[i + 1].id
      const d = Math.abs(line.stationDistances[i + 1] - line.stationDistances[i])
      add(a, b, line.id, d)
      add(b, a, line.id, d)
    }
  }
  return g
}

/** Dijkstra shortest path by distance. Returns station and line sequence. */
export function planJourney(graph: MetroGraph, from: string, to: string): Journey | null {
  if (from === to) {
    return { stationIds: [from], lines: [], distanceKm: 0, transfers: 0 }
  }
  const dist = new Map<string, number>()
  const prev = new Map<string, { node: string; lineId: LineId }>()
  const visited = new Set<string>()
  dist.set(from, 0)

  while (true) {
    let u: string | null = null
    let best = Infinity
    for (const [node, d] of dist) {
      if (!visited.has(node) && d < best) {
        best = d
        u = node
      }
    }
    if (u === null || u === to) break
    visited.add(u)
    for (const e of graph.get(u) ?? []) {
      const nd = best + e.distance
      if (nd < (dist.get(e.to) ?? Infinity)) {
        dist.set(e.to, nd)
        prev.set(e.to, { node: u, lineId: e.lineId })
      }
    }
  }

  if (!dist.has(to)) return null
  const stationIds: string[] = [to]
  const edgeLines: LineId[] = []
  let cur = to
  while (cur !== from) {
    const p = prev.get(cur)
    if (!p) return null
    edgeLines.unshift(p.lineId)
    stationIds.unshift(p.node)
    cur = p.node
  }
  // collapse consecutive duplicates into the ridden line sequence
  const lines: LineId[] = []
  for (const l of edgeLines) if (lines[lines.length - 1] !== l) lines.push(l)
  return {
    stationIds,
    lines,
    distanceKm: (dist.get(to) ?? 0) / 1000,
    transfers: Math.max(0, lines.length - 1),
  }
}

/** Line changes along a journey with the station where each change happens. */
export function journeyLegs(journey: Journey, graph: MetroGraph): { lineId: LineId; stationIds: string[] }[] {
  const legs: { lineId: LineId; stationIds: string[] }[] = []
  let current: { lineId: LineId; stationIds: string[] } | null = null
  for (let i = 0; i < journey.stationIds.length - 1; i++) {
    const a = journey.stationIds[i]
    const b = journey.stationIds[i + 1]
    const edge = (graph.get(a) ?? []).find((e) => e.to === b)
    if (!edge) continue
    if (!current || current.lineId !== edge.lineId) {
      if (current) current.stationIds.push(a)
      current = { lineId: edge.lineId, stationIds: [a] }
      legs.push(current)
    }
    current.stationIds.push(b)
  }
  return legs
}
