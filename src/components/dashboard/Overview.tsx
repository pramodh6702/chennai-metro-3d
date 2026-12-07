import { Activity, ArrowUpRight, Gauge, GitMerge, Layers, MapPinned, TrainFront, Users, Video, Compass, Map as MapIcon } from 'lucide-react'
import { useStore } from '../../store/useStore'
import { networkStats, stations } from '../../data/network'
import { useTrainSnapshots } from '../../hooks/useSimulation'
import RoutePlanner from './RoutePlanner'
import StationInformation from './StationInformation'

const STATS = [
  { label: 'Metro lines', value: String(networkStats.lines), icon: Layers, hint: '3 open · 2 u/c' },
  { label: 'Stations', value: String(networkStats.stations), icon: MapPinned, hint: `${networkStats.operationalStations} in service` },
  { label: 'Interchanges', value: String(networkStats.interchangeCount), icon: GitMerge, hint: 'Multi-line hubs' },
  { label: 'Track modelled', value: `${Math.round(networkStats.routeKm)} km`, icon: Activity, hint: 'OSM alignment' },
]

export default function Overview() {
  const setTab = useStore((s) => s.setTab)
  const snaps = useTrainSnapshots(700)
  const selectedStationId = useStore((s) => s.selectedStationId)
  const visibleLines = useStore((s) => s.visibleLines)
  const running = snaps.filter((s) => visibleLines[s.lineId])

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-y-auto p-3 scroll-thin">
      <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-3 xl:grid-cols-[300px_1fr_300px] xl:pr-12">
        {/* left column */}
        <div className="pointer-events-auto space-y-2.5">
          <div className="panel overflow-hidden">
            <div className="relative border-b border-white/[0.06] px-3.5 pb-3 pt-3.5">
              <div className="absolute inset-0 bg-[radial-gradient(120%_100%_at_0%_0%,rgba(59,130,246,0.14),transparent_60%)]" />
              <div className="relative">
                <div className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-signal-cyan">
                  <span className="h-1 w-1 rounded-full bg-signal-cyan pulse-dot" /> Digital twin · Chennai
                </div>
                <h1 className="mt-1.5 font-display text-[20px] font-semibold leading-tight text-mist-100">
                  Chennai Metro <span className="text-signal-cyan">3D</span>
                </h1>
                <p className="mt-1 text-[10.5px] leading-relaxed text-mist-400">
                  Interactive simulation of Chennai's metro network, built on real OpenStreetMap track geometry
                  and station data.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-px bg-white/[0.05]">
              {STATS.map((s) => (
                <div key={s.label} className="bg-ink-850 px-3 py-2.5">
                  <div className="flex items-center gap-1.5 text-[8.5px] uppercase tracking-wider text-mist-500">
                    <s.icon size={9} /> {s.label}
                  </div>
                  <div className="mt-1 font-display text-[17px] font-semibold tabular text-mist-100">{s.value}</div>
                  <div className="text-[8.5px] text-mist-500">{s.hint}</div>
                </div>
              ))}
            </div>
            <div className="flex gap-1.5 p-2">
              <button onClick={() => setTab('explore')} className="btn flex-1 !justify-center !bg-signal-blue/15 !text-signal-cyan hover:!bg-signal-blue/25">
                <Compass size={11} /> Explore
              </button>
              <button onClick={() => setTab('map')} className="btn flex-1 !justify-center">
                <MapIcon size={11} /> 2D Map
              </button>
            </div>
          </div>

          <div className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-3 py-2">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold text-mist-200">
                <TrainFront size={12} className="text-signal-cyan" /> Live trains
              </span>
              <span className="flex items-center gap-1 text-[8.5px] uppercase tracking-wider text-mist-500">
                <span className="h-1 w-1 rounded-full bg-signal-green pulse-dot" /> Simulated
              </span>
            </div>
            <div className="max-h-[150px] overflow-y-auto p-1.5 scroll-thin">
              {running.slice(0, 6).map((t) => (
                <div key={t.id} className="flex items-center gap-2 rounded px-1.5 py-1.5 hover:bg-white/[0.03]">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: t.color }} />
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="truncate text-[10.5px] font-medium text-mist-200">
                      {t.lineName} · {t.id.toUpperCase()}
                    </div>
                    <div className="truncate text-[9px] text-mist-500">
                      {t.state === 'dwelling' ? `At ${t.prevStation}` : `Next · ${t.nextStation}`}
                    </div>
                  </div>
                  <span className="flex shrink-0 items-center gap-0.5 text-[9px] tabular text-mist-400">
                    <Gauge size={8} /> {t.speedKmh.toFixed(0)}
                  </span>
                </div>
              ))}
            </div>
            <div className="border-t border-white/[0.06] px-3 py-1.5 text-[8.5px] text-mist-500">
              Positions from the local simulation engine · not live operations data
            </div>
          </div>
        </div>

        {/* middle spacer - 3D visible */}
        <div className="pointer-events-none hidden xl:block" />

        {/* right column */}
        <div className="space-y-2.5">
          <RoutePlanner />
          {selectedStationId && <StationInformation />}
          <div className="panel pointer-events-auto flex items-center gap-2 p-2.5">
            <Users size={12} className="text-signal-yellow" />
            <div className="flex-1 text-[10px] leading-tight text-mist-400">
              Ride inside a coach in the passenger experience.
            </div>
            <button onClick={() => setTab('passenger')} className="btn !px-2" title="Open passenger view">
              <ArrowUpRight size={11} />
            </button>
          </div>
          <div className="panel pointer-events-auto flex items-center gap-2 p-2.5">
            <Video size={12} className="text-signal-purple" />
            <div className="flex-1 text-[10px] leading-tight text-mist-400">
              Explore simulated camera viewpoints across the network.
            </div>
            <button onClick={() => setTab('cameras')} className="btn !px-2" title="Open camera viewpoints">
              <ArrowUpRight size={11} />
            </button>
          </div>
        </div>
      </div>

      {/* ticker */}
      <div className="pointer-events-auto mt-3 overflow-hidden rounded-md border border-white/[0.06] bg-ink-900/80">
        <div className="flex items-center gap-3 px-3 py-1.5 text-[9.5px] text-mist-500">
          <span className="shrink-0 rounded border border-white/[0.08] px-1.5 py-0.5 uppercase tracking-wider">Notice</span>
          <div className="min-w-0 flex-1 overflow-hidden whitespace-nowrap">
            <div className="marquee inline-block">
              <span className="pr-10">
                Chennai Metro 3D is an independent visualisation, not affiliated with Chennai Metro Rail Limited.
              </span>
              <span className="pr-10">
                Track alignment © OpenStreetMap contributors (ODbL) · Station lists from Wikipedia (CC BY-SA 4.0).
              </span>
              <span className="pr-10">
                Train movements are simulated locally in your browser · No live or real-time operational data is shown.
              </span>
              <span className="pr-10">
                Chennai Metro 3D is an independent visualisation, not affiliated with Chennai Metro Rail Limited.
              </span>
            </div>
          </div>
          <span className="hidden shrink-0 text-mist-600 sm:block">{stations.length} stations modelled</span>
        </div>
      </div>
    </div>
  )
}
