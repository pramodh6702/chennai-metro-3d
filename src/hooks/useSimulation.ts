import { useEffect, useState } from 'react'
import { simulation, type TrainSnapshot } from '../lib/simulation'

/** Poll the simulation at a UI-friendly rate without re-rendering the 3D scene. */
export function useTrainSnapshots(intervalMs = 500): TrainSnapshot[] {
  const [snaps, setSnaps] = useState<TrainSnapshot[]>(() => simulation.snapshots())
  useEffect(() => {
    const id = window.setInterval(() => setSnaps(simulation.snapshots()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return snaps
}
