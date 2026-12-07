import * as THREE from 'three'
import { lines, TRACK_HEIGHT } from '../data/network'
import type { LineId, MetroLine } from '../types'

export interface Train {
  id: string
  lineId: LineId
  lineName: string
  lineRef: string
  color: string
  dist: number
  dir: 1 | -1
  speed: number
  targetIdx: number
  dwell: number
  state: 'running' | 'dwelling'
}

export interface TrainPose {
  position: THREE.Vector3
  tangent: THREE.Vector3
  speedKmh: number
  state: Train['state']
  nextStation: string
  prevStation: string
  lineId: LineId
  lineName: string
  color: string
  dwell: number
}

export interface TrainSnapshot {
  id: string
  lineId: LineId
  lineName: string
  lineRef: string
  color: string
  speedKmh: number
  state: Train['state']
  nextStation: string
  prevStation: string
}

interface LineSim {
  line: MetroLine
  curve: THREE.CatmullRomCurve3
  length: number
  stationTs: number[]
  trains: Train[]
}

const MAX_SPEED = 15.5 // m/s - the simulation caps at a realistic average metro speed
const ACCEL = 1.15
const BRAKE = 1.35
const DWELL = 24

class MetroSimulation {
  lineSims = new Map<LineId, LineSim>()
  private total = 0

  constructor() {
    for (const line of lines) {
      const points = line.path.map((p) => new THREE.Vector3(p.x, p.y, p.z))
      if (points.length < 2) continue
      const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5)
      const length = curve.getLength()
      const samples = 1600
      const samplePts: THREE.Vector3[] = []
      for (let i = 0; i <= samples; i++) samplePts.push(curve.getPointAt(i / samples))
      const stationTs = line.stations.map((s) => {
        let best = 0
        let bd = Infinity
        for (let i = 0; i <= samples; i++) {
          const p = samplePts[i]
          const d = (p.x - s.x) ** 2 + (p.z - s.z) ** 2
          if (d < bd) {
            bd = d
            best = i
          }
        }
        return (best / samples) * length
      })
      for (let i = 1; i < stationTs.length; i++) stationTs[i] = Math.max(stationTs[i], stationTs[i - 1] + 1)
      const sim: LineSim = { line, curve, length, stationTs, trains: [] }
      const count = line.status === 'under_construction' ? 1 : 2
      for (let n = 0; n < count; n++) {
        const idx = Math.min(stationTs.length - 2, Math.floor((stationTs.length - 1) * (0.25 + n * 0.45)))
        const t0 = stationTs[idx]
        const t1 = stationTs[idx + 1]
        const train: Train = {
          id: `${line.id}-t${n + 1}`,
          lineId: line.id,
          lineName: line.name,
          lineRef: line.ref,
          color: line.color,
          dist: t0 + (t1 - t0) * (0.2 + n * 0.3),
          dir: 1,
          speed: 0,
          targetIdx: idx + 1,
          dwell: 0,
          state: 'running',
        }
        sim.trains.push(train)
      }
      this.lineSims.set(line.id, sim)
      this.total += sim.trains.length
    }
  }

  get trainCount() {
    return this.total
  }

  trains(lineId?: LineId): Train[] {
    if (lineId) return this.lineSims.get(lineId)?.trains ?? []
    return [...this.lineSims.values()].flatMap((l) => l.trains)
  }

  update(dtReal: number, speedMult: number) {
    const dt = Math.min(dtReal, 0.1) * speedMult
    for (const sim of this.lineSims.values()) {
      for (const train of sim.trains) this.stepTrain(sim, train, dt)
    }
  }

  private stepTrain(sim: LineSim, train: Train, dt: number) {
    const { stationTs } = sim
    if (stationTs.length < 2) return

    if (train.state === 'dwelling') {
      train.dwell -= dt
      if (train.dwell <= 0) {
        // choose next station in direction
        const atEnd =
          (train.dir === 1 && train.targetIdx >= stationTs.length - 1) ||
          (train.dir === -1 && train.targetIdx <= 0)
        if (atEnd) {
          train.dir = train.dir === 1 ? -1 : 1
          train.targetIdx = train.targetIdx + train.dir
        } else {
          train.targetIdx += train.dir
        }
        if (train.targetIdx < 0 || train.targetIdx >= stationTs.length) {
          train.dir = train.dir === 1 ? -1 : 1
          train.targetIdx = Math.max(0, Math.min(stationTs.length - 1, train.targetIdx))
        }
        train.state = 'running'
      }
      return
    }

    const targetDist = stationTs[train.targetIdx]
    const remaining = Math.abs(targetDist - train.dist)
    const brakingSpeed = Math.sqrt(Math.max(0, 2 * BRAKE * Math.max(0, remaining - 0.4)))
    const desired = Math.min(MAX_SPEED, brakingSpeed)
    if (train.speed < desired) train.speed = Math.min(desired, train.speed + ACCEL * dt)
    else train.speed = Math.max(desired, train.speed - BRAKE * dt)
    train.speed = Math.max(0, train.speed)

    const step = train.speed * dt
    if (step >= remaining) {
      train.dist = targetDist
      train.speed = 0
      train.state = 'dwelling'
      train.dwell = DWELL
    } else {
      train.dist += train.dir * step
    }
    train.dist = Math.max(0, Math.min(sim.length, train.dist))
  }

  private stationName(sim: LineSim, idx: number) {
    return sim.line.stations[Math.max(0, Math.min(sim.line.stations.length - 1, idx))]?.name ?? ''
  }

  pose(trainId: string): TrainPose | null {
    for (const sim of this.lineSims.values()) {
      const train = sim.trains.find((t) => t.id === trainId)
      if (!train) continue
      const u = Math.max(0, Math.min(1, train.dist / sim.length))
      const position = sim.curve.getPointAt(u)
      const tangent = sim.curve.getTangentAt(u).normalize()
      // nearest station index
      let nearest = 0
      let bd = Infinity
      sim.stationTs.forEach((t, i) => {
        const d = Math.abs(t - train.dist)
        if (d < bd) {
          bd = d
          nearest = i
        }
      })
      return {
        position,
        tangent,
        speedKmh: train.speed * 3.6,
        state: train.state,
        nextStation: this.stationName(sim, train.targetIdx),
        prevStation: this.stationName(sim, nearest),
        lineId: train.lineId,
        lineName: train.lineName,
        color: train.color,
        dwell: Math.max(0, train.dwell),
      }
    }
    return null
  }

  snapshots(): TrainSnapshot[] {
    const out: TrainSnapshot[] = []
    for (const sim of this.lineSims.values()) {
      for (const train of sim.trains) {
        let nearest = 0
        let bd = Infinity
        sim.stationTs.forEach((t, i) => {
          const d = Math.abs(t - train.dist)
          if (d < bd) {
            bd = d
            nearest = i
          }
        })
        out.push({
          id: train.id,
          lineId: train.lineId,
          lineName: train.lineName,
          lineRef: train.lineRef,
          color: train.color,
          speedKmh: train.speed * 3.6,
          state: train.state,
          nextStation: this.stationName(sim, train.targetIdx),
          prevStation: this.stationName(sim, nearest),
        })
      }
    }
    return out
  }

  stationDistance(lineId: LineId, stationId: string): number | null {
    const sim = this.lineSims.get(lineId)
    if (!sim) return null
    const idx = sim.line.stations.findIndex((s) => s.id === stationId)
    if (idx < 0) return null
    return sim.stationTs[idx]
  }
}

export const simulation = new MetroSimulation()
export const TRACK_Y = TRACK_HEIGHT
