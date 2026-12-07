import { create } from 'zustand'
import type { Journey, LineId } from '../types'

export type Tab = 'overview' | 'explore' | 'passenger' | 'map' | 'cameras'
export type CameraMode = 'orbit' | 'follow' | 'track' | 'station' | 'top' | 'perspective'
export type Quality = 'low' | 'medium' | 'high'
export type TimeMode = 'day' | 'night'
export type CameraCommand =
  | 'reset'
  | 'zoomIn'
  | 'zoomOut'
  | 'top'
  | 'perspective'
  | 'follow'
  | 'station'
  | 'track'

interface AppState {
  tab: Tab
  sidebarOpen: boolean
  settingsOpen: boolean
  selectedLineId: LineId | 'all'
  selectedStationId: string | null
  hoveredStationId: string | null
  visibleLines: Record<LineId, boolean>
  timeMode: TimeMode
  hourOfDay: number
  quality: Quality
  playing: boolean
  speed: number
  cameraMode: CameraMode
  cameraCommand: { type: CameraCommand; nonce: number }
  interactionMode: 'rotate' | 'pan'
  followTrainId: string | null
  xray: boolean
  showLabels: boolean
  showCity: boolean
  journeyFrom: string | null
  journeyTo: string | null
  journey: Journey | null
  setTab: (t: Tab) => void
  toggleSidebar: () => void
  toggleSettings: () => void
  selectStation: (id: string | null) => void
  selectLine: (id: LineId | 'all') => void
  toggleLine: (id: LineId) => void
  setTimeMode: (m: TimeMode) => void
  setHour: (h: number) => void
  setQuality: (q: Quality) => void
  setPlaying: (p: boolean) => void
  setSpeed: (s: number) => void
  setInteractionMode: (m: 'rotate' | 'pan') => void
  setCameraMode: (m: CameraMode) => void
  requestCamera: (c: CameraCommand) => void
  setFollowTrain: (id: string | null) => void
  setXray: (x: boolean) => void
  setShowLabels: (x: boolean) => void
  setShowCity: (x: boolean) => void
  setJourneyEnds: (from: string | null, to: string | null) => void
  setJourney: (j: Journey | null) => void
  clearJourney: () => void
}

export const useStore = create<AppState>((set) => ({
  tab: 'overview',
  sidebarOpen: true,
  settingsOpen: false,
  selectedLineId: 'all',
  selectedStationId: null,
  hoveredStationId: null,
  visibleLines: { blue: true, green: true, purple: true, yellow: true, red: true },
  timeMode: 'night',
  hourOfDay: 20.5,
  quality: 'medium',
  playing: true,
  speed: 1,
  cameraMode: 'orbit',
  cameraCommand: { type: 'reset', nonce: 0 },
  interactionMode: 'rotate',
  followTrainId: null,
  xray: false,
  showLabels: true,
  showCity: true,
  journeyFrom: null,
  journeyTo: null,
  journey: null,
  setTab: (tab) => set({ tab }),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  toggleSettings: () => set((s) => ({ settingsOpen: !s.settingsOpen })),
  selectStation: (id) =>
    set((s) => ({
      selectedStationId: id,
      cameraMode: id ? 'station' : s.cameraMode,
      cameraCommand: id ? { type: 'station', nonce: s.cameraCommand.nonce + 1 } : s.cameraCommand,
    })),
  selectLine: (id) => set({ selectedLineId: id }),
  toggleLine: (id) =>
    set((s) => ({
      visibleLines: { ...s.visibleLines, [id]: !s.visibleLines[id] },
    })),
  setTimeMode: (timeMode) =>
    set({ timeMode, hourOfDay: timeMode === 'day' ? 10.5 : 20.5 }),
  setHour: (hourOfDay) =>
    set({ hourOfDay, timeMode: hourOfDay >= 6 && hourOfDay < 18.5 ? 'day' : 'night' }),
  setQuality: (quality) => set({ quality }),
  setPlaying: (playing) => set({ playing }),
  setSpeed: (speed) => set({ speed }),
  setInteractionMode: (interactionMode) => set({ interactionMode }),
  setCameraMode: (cameraMode) => set({ cameraMode }),
  requestCamera: (type) =>
    set((s) => ({ cameraCommand: { type, nonce: s.cameraCommand.nonce + 1 } })),
  setFollowTrain: (followTrainId) => set({ followTrainId }),
  setXray: (xray) => set({ xray }),
  setShowLabels: (showLabels) => set({ showLabels }),
  setShowCity: (showCity) => set({ showCity }),
  setJourneyEnds: (journeyFrom, journeyTo) => set({ journeyFrom, journeyTo }),
  setJourney: (journey) => set({ journey }),
  clearJourney: () => set({ journey: null, journeyFrom: null, journeyTo: null }),
}))
