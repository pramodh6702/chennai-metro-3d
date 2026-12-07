import { Pause, Play, TrainFront, Gauge, MapPin, SkipBack } from 'lucide-react'
import { useStore } from '../../store/useStore'
import { useTrainSnapshots } from '../../hooks/useSimulation'
import { stationById } from '../../data/network'

const SPEEDS = [0.5, 1, 2, 4]

function fmtHour(h: number) {
  const hh = Math.floor(h) % 24
  const mm = Math.floor((h - Math.floor(h)) * 60)
  const ampm = hh >= 12 ? 'PM' : 'AM'
  const h12 = hh % 12 === 0 ? 12 : hh % 12
  return `${String(h12).padStart(2, '0')}:${String(mm).padStart(2, '0')} ${ampm}`
}

export default function BottomControls() {
  const playing = useStore((s) => s.playing)
  const setPlaying = useStore((s) => s.setPlaying)
  const speed = useStore((s) => s.speed)
  const setSpeed = useStore((s) => s.setSpeed)
  const hour = useStore((s) => s.hourOfDay)
  const setHour = useStore((s) => s.setHour)
  const selectedStationId = useStore((s) => s.selectedStationId)
  const selectedLineId = useStore((s) => s.selectedLineId)
  const followTrainId = useStore((s) => s.followTrainId)
  const snaps = useTrainSnapshots(450)

  const station = selectedStationId ? stationById.get(selectedStationId) : null
  const focusTrain =
    (followTrainId && snaps.find((t) => t.id === followTrainId)) ||
    (selectedLineId !== 'all' ? snaps.find((t) => t.lineId === selectedLineId) : snaps[0])

  return (
    <div className="relative z-20 flex h-[58px] shrink-0 items-center gap-3 border-t border-white/[0.06] bg-ink-900/90 px-3 backdrop-blur-xl">
      <div className="flex items-center gap-1.5">
        <button
          onClick={() => setPlaying(!playing)}
          className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
            playing
              ? 'bg-signal-blue/15 text-signal-cyan hover:bg-signal-blue/25'
              : 'bg-white/[0.05] text-mist-200 hover:bg-white/[0.08]'
          }`}
          title={playing ? 'Pause simulation' : 'Resume simulation'}
        >
          {playing ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
        </button>
        <button
          className="iconbtn h-8 w-8"
          title="Reset simulation speed and time"
          onClick={() => {
            setSpeed(1)
            setHour(20.5)
          }}
        >
          <SkipBack size={14} />
        </button>
        <div className="ml-1 flex items-center rounded-md border border-white/[0.07] bg-white/[0.02] p-0.5">
          {SPEEDS.map((s) => (
            <button
              key={s}
              onClick={() => setSpeed(s)}
              className={`rounded px-1.5 py-1 text-[10px] font-semibold tabular transition-colors ${
                speed === s ? 'bg-white/[0.09] text-mist-100' : 'text-mist-500 hover:text-mist-200'
              }`}
            >
              {s}×
            </button>
          ))}
        </div>
      </div>

      <div className="mx-1 hidden h-6 w-px bg-white/[0.06] sm:block" />

      {/* timeline */}
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <span className="hidden shrink-0 text-[10px] font-medium uppercase tracking-wider text-mist-500 md:block">
          Timeline
        </span>
        <div className="relative flex min-w-[90px] max-w-[340px] flex-1 items-center">
          <div className="pointer-events-none absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-gradient-to-r from-[#1a2c52] via-[#f5a623]/40 to-[#0b1730]" />
          <input
            type="range"
            min={0}
            max={23.99}
            step={0.05}
            value={hour}
            onChange={(e) => setHour(parseFloat(e.target.value))}
            className="slider relative z-10 w-full"
            style={{ '--fill': `${(hour / 24) * 100}%`, background: 'transparent' } as React.CSSProperties}
            aria-label="Time of day"
          />
        </div>
        <span className="w-[74px] shrink-0 text-[10.5px] font-medium tabular text-mist-300">{fmtHour(hour)}</span>
      </div>

      <div className="mx-1 hidden h-6 w-px bg-white/[0.06] md:block" />

      {/* live position readout */}
      <div className="hidden min-w-0 items-center gap-2.5 md:flex">
        {station ? (
          <>
            <MapPin size={13} className="shrink-0 text-signal-yellow" />
            <div className="min-w-0 leading-tight">
              <div className="truncate text-[11px] font-medium text-mist-200">{station.name}</div>
              <div className="text-[9.5px] uppercase tracking-wider text-mist-500">
                {station.type} · {station.interchange ? 'Interchange' : station.lineNames[0]}
              </div>
            </div>
          </>
        ) : focusTrain ? (
          <>
            <TrainFront size={13} className="shrink-0" style={{ color: focusTrain.color }} />
            <div className="min-w-0 leading-tight">
              <div className="truncate text-[11px] font-medium text-mist-200">
                {focusTrain.lineName} · {focusTrain.id.toUpperCase()}
              </div>
              <div className="text-[9.5px] text-mist-500">
                {focusTrain.state === 'dwelling' ? `At platform · ${focusTrain.prevStation}` : `Next · ${focusTrain.nextStation}`}
              </div>
            </div>
            <div className="ml-1 flex items-center gap-1 rounded border border-white/[0.07] bg-white/[0.03] px-1.5 py-1 text-[10px] tabular text-mist-300">
              <Gauge size={11} className="text-mist-500" />
              {focusTrain.speedKmh.toFixed(0)} km/h
            </div>
          </>
        ) : null}
      </div>

      <div className="ml-auto hidden shrink-0 items-center gap-2 text-[9.5px] text-mist-500 lg:flex">
        <span className="rounded border border-white/[0.07] px-1.5 py-0.5">SIMULATED</span>
        Timeline controls environment lighting · not live data
      </div>
    </div>
  )
}
