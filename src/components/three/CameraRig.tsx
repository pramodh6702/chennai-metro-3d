import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { useStore } from '../../store/useStore'
import { simulation } from '../../lib/simulation'
import { lineById, stationById } from '../../data/network'

interface CamAnim {
  fromPos: THREE.Vector3
  toPos: THREE.Vector3
  fromTarget: THREE.Vector3
  toTarget: THREE.Vector3
  t: number
  dur: number
}

const DEFAULT_POS = new THREE.Vector3(1650, 1150, 1850)
const DEFAULT_TARGET = new THREE.Vector3(0, 0, 0)

export default function CameraRig() {
  const controls = useRef<OrbitControlsImpl>(null)
  const { camera } = useThree()
  const anim = useRef<CamAnim | null>(null)
  const lastNonce = useRef(0)
  const interactionMode = useStore((s) => s.interactionMode)
  const selectedLineId = useStore((s) => s.selectedLineId)

  const animateTo = (pos: THREE.Vector3, target: THREE.Vector3, dur = 1.25) => {
    if (!controls.current) return
    anim.current = {
      fromPos: camera.position.clone(),
      toPos: pos.clone(),
      fromTarget: controls.current.target.clone(),
      toTarget: target.clone(),
      t: 0,
      dur,
    }
  }

  const applyCommand = (type: string) => {
    const c = controls.current
    if (!c) return
    const state = useStore.getState()
    const target = c.target.clone()
    const pos = camera.position.clone()
    switch (type) {
      case 'zoomIn':
        animateTo(pos.clone().lerp(target, 0.28), target, 0.45)
        break
      case 'zoomOut':
        animateTo(target.clone().add(pos.clone().sub(target).multiplyScalar(1.45)), target, 0.45)
        break
      case 'top': {
        state.setCameraMode('top')
        const dist = Math.max(600, pos.distanceTo(target) * 1.05)
        animateTo(new THREE.Vector3(target.x, dist, target.z + 1), target)
        break
      }
      case 'perspective': {
        state.setCameraMode('perspective')
        const dist = Math.max(500, pos.distanceTo(target))
        animateTo(target.clone().add(new THREE.Vector3(dist * 0.62, dist * 0.5, dist * 0.72)), target)
        break
      }
      case 'reset':
        state.setCameraMode('orbit')
        animateTo(DEFAULT_POS.clone(), DEFAULT_TARGET.clone())
        break
      case 'station': {
        state.setCameraMode('station')
        const s = state.selectedStationId
        const st = s ? stationById.get(s) : null
        if (st) {
          const y = st.type === 'elevated' ? 20 : 8
          animateTo(new THREE.Vector3(st.x + 165, y + 110, st.z + 165), new THREE.Vector3(st.x, y, st.z))
        }
        break
      }
      case 'track': {
        state.setCameraMode('track')
        const s = state.selectedStationId
        const st = s ? stationById.get(s) : null
        if (st) {
          animateTo(new THREE.Vector3(st.x + 22, 20, st.z + 46), new THREE.Vector3(st.x, 13, st.z), 0.9)
        } else {
          animateTo(new THREE.Vector3(300, 40, 400), new THREE.Vector3(0, 12, 0), 0.9)
        }
        break
      }
      case 'follow': {
        let id = state.followTrainId
        if (!id) {
          const trains = simulation.trains(state.selectedLineId === 'all' ? undefined : state.selectedLineId)
          id = trains[0]?.id ?? simulation.trains()[0]?.id ?? null
        }
        if (id) {
          state.setFollowTrain(id)
          state.setCameraMode('follow')
          const pose = simulation.pose(id)
          if (pose) {
            const back = pose.tangent.clone().setY(0).normalize().multiplyScalar(-130)
            animateTo(pose.position.clone().add(back).add(new THREE.Vector3(0, 60, 0)), pose.position.clone(), 1.1)
          }
        }
        break
      }
    }
  }

  useFrame((_, delta) => {
    const state = useStore.getState()
    if (state.cameraCommand.nonce !== lastNonce.current) {
      lastNonce.current = state.cameraCommand.nonce
      applyCommand(state.cameraCommand.type)
    }
    const c = controls.current
    if (!c) return
    if (anim.current) {
      const a = anim.current
      a.t = Math.min(1, a.t + delta / a.dur)
      const e = a.t < 0.5 ? 4 * a.t * a.t * a.t : 1 - Math.pow(-2 * a.t + 2, 3) / 2
      camera.position.lerpVectors(a.fromPos, a.toPos, e)
      c.target.lerpVectors(a.fromTarget, a.toTarget, e)
      c.update()
      if (a.t >= 1) anim.current = null
    }
    if (state.cameraMode === 'follow') {
      const id = state.followTrainId
      const pose = id ? simulation.pose(id) : null
      if (pose) {
        const f = pose.tangent.clone().setY(0).normalize()
        const desiredPos = pose.position.clone().addScaledVector(f, -125).add(new THREE.Vector3(0, 52, 0))
        const k = 1 - Math.exp(-delta * 2.2)
        camera.position.lerp(desiredPos, k)
        c.target.lerp(pose.position, Math.min(1, k * 1.8))
        c.enabled = false
        c.update()
      }
    } else {
      c.enabled = true
    }
    c.mouseButtons = {
      LEFT: state.interactionMode === 'rotate' ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: state.interactionMode === 'rotate' ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE,
    }
    c.update()
  })

  // focus a corridor when it is selected from the sidebar
  useEffect(() => {
    if (selectedLineId === 'all') return
    const line = lineById.get(selectedLineId)
    if (!line || line.stations.length === 0) return
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity
    for (const s of line.stations) {
      minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x)
      minZ = Math.min(minZ, s.z); maxZ = Math.max(maxZ, s.z)
    }
    const cx = (minX + maxX) / 2
    const cz = (minZ + maxZ) / 2
    const size = Math.max(maxX - minX, maxZ - minZ, 900)
    animateTo(new THREE.Vector3(cx + size * 0.5, size * 0.55, cz + size * 0.62), new THREE.Vector3(cx, 0, cz), 1.4)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedLineId])

  // keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return
      const s = useStore.getState()
      if (e.key === '0') s.requestCamera('reset')
      else if (e.key === 't' || e.key === 'T') s.requestCamera('top')
      else if (e.key === 'p' || e.key === 'P') s.requestCamera('perspective')
      else if (e.key === 'f' || e.key === 'F') s.requestCamera('follow')
      else if (e.key === '+' || e.key === '=') s.requestCamera('zoomIn')
      else if (e.key === '-') s.requestCamera('zoomOut')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={25}
      maxDistance={26000}
      maxPolarAngle={Math.PI * 0.88}
      screenSpacePanning={false}
    />
  )
}
