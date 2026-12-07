import { Camera, TrainFront, Building2, Map, Video, PlayCircle, ArrowUpRight } from 'lucide-react'
import { useStore } from '../../store/useStore'
import { stationById } from '../../data/network'

interface Preset {
  id: string
  title: string
  description: string
  icon: typeof Camera
  station?: string
  command: 'top' | 'station' | 'track' | 'follow' | 'perspective' | 'reset'
  gradient: string
}

const PRESETS: Preset[] = [
  {
    id: 'overview',
    title: 'City Overview',
    description: 'Aerial perspective over central Chennai and the metro network.',
    icon: Map,
    command: 'perspective',
    gradient: 'from-[#12233f] via-[#0b1524] to-[#1a2a3f]',
  },
  {
    id: 'central',
    title: 'Station Entrance',
    description: 'Street-level approach to the Chennai Central interchange.',
    icon: Building2,
    station: 'chennai-central',
    command: 'station',
    gradient: 'from-[#142b4a] via-[#0d1728] to-[#1f2d44]',
  },
  {
    id: 'platform',
    title: 'Platform View',
    description: 'Close to the platform at Alandur, along the Blue/Green tracks.',
    icon: TrainFront,
    station: 'alandur',
    command: 'track',
    gradient: 'from-[#1b2f3f] via-[#0d1826] to-[#152a44]',
  },
  {
    id: 'follow',
    title: 'Train Following',
    description: 'Chase camera locked to a running metro train.',
    icon: PlayCircle,
    command: 'follow',
    gradient: 'from-[#1c2a4a] via-[#0c1526] to-[#2a1f3f]',
  },
  {
    id: 'airport',
    title: 'Airport Approach',
    description: 'Elevated corridor toward Chennai International Airport.',
    icon: Camera,
    station: 'chennai-airport',
    command: 'station',
    gradient: 'from-[#232a3f] via-[#0d1524] to-[#1d3a4a]',
  },
  {
    id: 'top',
    title: 'Network Top View',
    description: 'Orthographic-style top-down view of the full metro network.',
    icon: Map,
    command: 'top',
    gradient: 'from-[#101c31] via-[#0a1322] to-[#16243a]',
  },
]

export default function CameraView() {
  const selectStation = useStore((s) => s.selectStation)
  const requestCamera = useStore((s) => s.requestCamera)
  const setCameraMode = useStore((s) => s.setCameraMode)
  const setFollowTrain = useStore((s) => s.setFollowTrain)

  const activate = (p: Preset) => {
    if (p.station) {
      selectStation(p.station)
      setTimeout(() => requestCamera(p.command === 'follow' ? 'follow' : p.command), 60)
    } else if (p.command === 'follow') {
      setFollowTrain(null)
      requestCamera('follow')
    } else {
      setCameraMode(p.command === 'top' ? 'top' : 'orbit')
      requestCamera(p.command)
    }
  }

  return (
    <div className="pointer-events-auto absolute bottom-3 left-3 z-20 w-[430px] max-w-[calc(100%-70px)]">
      <div className="panel overflow-hidden">
        <div className="flex items-center gap-2 border-b border-white/[0.06] px-3 py-2">
          <Video size={13} className="text-signal-cyan" />
          <span className="font-display text-[12px] font-semibold text-mist-100">Camera Viewpoints</span>
          <span className="ml-auto rounded border border-white/[0.08] px-1.5 py-0.5 text-[8.5px] uppercase tracking-wider text-mist-500">
            Simulated · not CCTV
          </span>
        </div>
        <div className="grid max-h-[300px] grid-cols-2 gap-1.5 overflow-y-auto p-2 scroll-thin">
          {PRESETS.map((p) => {
            const Icon = p.icon
            const station = p.station ? stationById.get(p.station) : null
            return (
              <button
                key={p.id}
                onClick={() => activate(p)}
                className="group flex items-start gap-2 rounded-md border border-white/[0.06] bg-white/[0.02] p-2 text-left transition-colors hover:border-white/15 hover:bg-white/[0.05]"
              >
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-gradient-to-br ${p.gradient} text-mist-200 ring-1 ring-white/10`}>
                  <Icon size={13} />
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-1 text-[11px] font-medium text-mist-200">
                    {p.title}
                    <ArrowUpRight size={9} className="opacity-0 transition-opacity group-hover:opacity-100" />
                  </span>
                  <span className="mt-0.5 block text-[9.5px] leading-snug text-mist-500">
                    {station ? `${station.name} · ` : ''}
                    {p.description}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
        <div className="border-t border-white/[0.06] px-3 py-1.5 text-[9px] text-mist-500">
          These are simulated 3D camera viewpoints generated from the digital twin, not real camera feeds.
        </div>
      </div>
    </div>
  )
}
