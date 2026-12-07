import {
  Compass,
  LayoutDashboard,
  Map as MapIcon,
  Moon,
  Settings2,
  Sun,
  TrainFront,
  Users,
  Video,
} from 'lucide-react'
import type { Tab } from '../../store/useStore'
import { useStore } from '../../store/useStore'
import { networkStats } from '../../data/network'

const TABS: { id: Tab; label: string; icon: typeof Compass }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'explore', label: 'Explore', icon: Compass },
  { id: 'passenger', label: 'Passenger', icon: Users },
  { id: 'map', label: 'Map', icon: MapIcon },
  { id: 'cameras', label: 'Live Cameras', icon: Video },
]

export default function Header() {
  const tab = useStore((s) => s.tab)
  const setTab = useStore((s) => s.setTab)
  const timeMode = useStore((s) => s.timeMode)
  const setTimeMode = useStore((s) => s.setTimeMode)
  const toggleSettings = useStore((s) => s.toggleSettings)

  return (
    <header className="relative z-30 flex h-[54px] shrink-0 items-center gap-5 border-b border-white/[0.06] bg-ink-900/90 px-4 backdrop-blur-xl">
      {/* brand */}
      <div className="flex items-center gap-2.5">
        <div className="relative flex h-8 w-8 items-center justify-center rounded-[9px] bg-gradient-to-br from-signal-blue to-[#1d4ed8] shadow-[0_0_18px_-4px_rgba(59,130,246,0.8)]">
          <TrainFront size={17} strokeWidth={2.2} className="text-white" />
          <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-signal-yellow shadow-[0_0_6px_rgba(245,197,66,0.9)]" />
        </div>
        <div className="leading-none">
          <div className="font-display text-[13.5px] font-semibold tracking-[0.02em] text-mist-100">
            CHENNAI METRO <span className="text-signal-cyan">3D</span>
          </div>
          <div className="mt-1 text-[9px] font-medium uppercase tracking-[0.22em] text-mist-500">
            Digital Twin · Simulation
          </div>
        </div>
      </div>

      <div className="mx-1 hidden h-6 w-px bg-white/[0.07] lg:block" />

      {/* nav */}
      <nav className="flex min-w-0 items-center gap-0.5 overflow-x-auto">
        {TABS.map((t) => {
          const Icon = t.icon
          const active = tab === t.id
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`relative flex h-[54px] items-center gap-1.5 whitespace-nowrap px-3 text-[12px] font-medium transition-colors ${
                active ? 'text-mist-100' : 'text-mist-400 hover:text-mist-200'
              }`}
            >
              <Icon size={14} strokeWidth={2} className={active ? 'text-signal-cyan' : ''} />
              {t.label}
              <span
                className={`absolute inset-x-2 bottom-0 h-[2px] rounded-t-full transition-opacity ${
                  active ? 'bg-signal-cyan opacity-100' : 'opacity-0'
                }`}
              />
            </button>
          )
        })}
      </nav>

      <div className="ml-auto flex items-center gap-2">
        <div className="hidden items-center gap-2 rounded-full border border-white/[0.07] bg-white/[0.02] px-3 py-1.5 text-[10.5px] text-mist-400 xl:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-signal-green pulse-dot" />
          {networkStats.lines} lines · {networkStats.stations} stations · {networkStats.interchangeCount} interchanges
        </div>
        <button
          onClick={() => setTimeMode(timeMode === 'night' ? 'day' : 'night')}
          className="iconbtn"
          title={`Switch to ${timeMode === 'night' ? 'day' : 'night'} mode`}
        >
          {timeMode === 'night' ? <Moon size={15} /> : <Sun size={15} />}
        </button>
        <button onClick={toggleSettings} className="iconbtn" title="Settings">
          <Settings2 size={15} />
        </button>
      </div>
    </header>
  )
}
