import { Suspense, useEffect } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { AdaptiveDpr, Preload } from '@react-three/drei'
import * as THREE from 'three'
import { useStore } from '../../store/useStore'
import { simulation } from '../../lib/simulation'
import { useCityData } from '../../hooks/useCityData'
import ChennaiCity from './ChennaiCity'
import MetroNetwork from './MetroNetwork'
import MetroTrains from './MetroTrain'
import Lighting from './Lighting'
import CameraRig from './CameraRig'

function SimulationDriver() {
  useFrame((_, dt) => {
    const { playing, speed } = useStore.getState()
    if (playing) simulation.update(dt, speed)
  })
  return null
}

/** Dev-only introspection hook used by the automated visual tests. */
function DebugProbe() {
  const { gl, scene, camera } = useThree()
  useEffect(() => {
    if (!import.meta.env.DEV) return
    ;(window as unknown as Record<string, unknown>).__metroDebug = () => {
      const counts: Record<string, number> = {}
      const instanced: { count: number; geometry: string }[] = []
      scene.traverse((o) => {
        counts[o.type] = (counts[o.type] ?? 0) + 1
        const im = o as THREE.InstancedMesh
        if (im.isInstancedMesh) instanced.push({ count: im.count, geometry: im.geometry?.type ?? '?' })
      })
      const trains = simulation.snapshots()
      const state = useStore.getState()
      return {
        calls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        counts,
        instanced,
        trains: trains.length,
        trainSample: trains.slice(0, 3),
        playing: state.playing,
        speed: state.speed,
        cameraPosition: camera.position.toArray().map((v: number) => Math.round(v)),
        cameraMode: state.cameraMode,
        camera: { x: Math.round(gl.domElement.width), y: Math.round(gl.domElement.height) },
      }
    }
    ;(window as unknown as Record<string, unknown>).__metroStep = (seconds: number) => {
      for (let i = 0; i < seconds / 0.05; i++) simulation.update(0.05, 1)
      return simulation.snapshots().slice(0, 3)
    }
  }, [gl, scene])
  return null
}

function CityScene({ shadows }: { shadows: boolean }) {
  const { city } = useCityData()
  const showCity = useStore((s) => s.showCity)
  return (
    <>
      <Lighting />
      {city && showCity && <ChennaiCity city={city} />}
      <MetroNetwork />
      <MetroTrains />
      <CameraRig />
      <SimulationDriver />
      <DebugProbe />
      <Preload all />
    </>
  )
}

export default function Scene() {
  const quality = useStore((s) => s.quality)
  const setSelectedStation = useStore((s) => s.selectStation)
  const dpr: [number, number] | number = quality === 'low' ? 1 : quality === 'medium' ? [1, 1.5] : [1, 2]
  const shadows = quality !== 'low'
  return (
    <Canvas
      className="!absolute inset-0"
      dpr={dpr}
      shadows={shadows ? 'soft' : false}
      camera={{ position: [1650, 1150, 1850], fov: 47, near: 2, far: 60000 }}
      gl={{ antialias: quality !== 'low', powerPreference: 'high-performance' }}
      onPointerMissed={() => setSelectedStation(null)}
    >
      <Suspense fallback={null}>
        <CityScene shadows={shadows} />
        <AdaptiveDpr pixelated />
      </Suspense>
    </Canvas>
  )
}
