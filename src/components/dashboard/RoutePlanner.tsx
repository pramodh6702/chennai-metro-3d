import { useMemo, useState } from 'react'
import { ArrowDownUp, ArrowRight, Clock3, Map as MapIcon, Route, Ruler, Trash2, GitMerge } from 'lucide-react'
import { useStore } from '../../store/useStore'
import { lines, stationById } from '../../data/network'
import { buildGraph, journeyLegs, planJourney } from '../../lib/graph'
import StationSelect from './StationSelect'

export default function RoutePlanner() {
  const from = useStore((s) => s.journeyFrom)
  const to = useStore((s) => s.journeyTo)
  const setJourneyEnds = useStore((s) => s.setJourneyEnds)
  const journey = useStore((s) => s.journey)
  const setJourney = useStore((s) => s.setJourney)
  const clearJourney = useStore((s) => s.clearJourney)
  const setTab = useStore((s) => s.setTab)
  const [error, setError] = useState<string | null>(null)

  const graph = useMemo(() => buildGraph(lines), [])
  const legs = useMemo(() => (journey ? journeyLegs(journey, graph) : []), [journey, graph])

  const compute = () => {
    setError(null)
    if (!from || !to) {
      setError('Select both an origin and a destination station.')
      return
    }
    const j = planJourney(graph, from, to)
    if (!j) {
      setError('No metro path exists between these stations in the current network.')
      return
    }
    setJourney(j)
  }

  return (
    <div className="panel pointer-events-auto w-[300px] overflow-hidden">
      <div className="flex items-center justify-between border-b border-white/[0.06] px-3 py-2">
        <div className="flex items-center gap-1.5">
          <Route size={13} className="text-signal-cyan" />
          <span className="font-display text-[12px] font-semibold text-mist-100">Journey Planner</span>
        </div>
        <span className="text-[9px] uppercase tracking-wider text-mist-500">Shortest path</span>
      </div>

      <div className="space-y-2 p-2.5">
        <div className="relative space-y-2">
          <StationSelect label="From" placeholder="Origin station…" value={from} onChange={(id) => { setJourneyEnds(id, to); setJourney(null) }} accent="blue" />
          <StationSelect label="To" placeholder="Destination station…" value={to} onChange={(id) => { setJourneyEnds(from, id); setJourney(null) }} accent="yellow" />
          <button
            onClick={() => { setJourneyEnds(to, from); setJourney(null) }}
            className="absolute right-1 top-[19px] iconbtn h-6 w-6 !bg-ink-800"
            title="Swap origin and destination"
          >
            <ArrowDownUp size={11} />
          </button>
        </div>

        <div className="flex gap-1.5">
          <button onClick={compute} className="btn flex-1 !border-signal-blue/40 !bg-signal-blue/15 !text-signal-cyan hover:!bg-signal-blue/25">
            <Route size={11} /> Plan route
          </button>
          {(journey || from || to) && (
            <button onClick={() => { clearJourney(); setError(null) }} className="btn !px-2" title="Clear journey">
              <Trash2 size={11} />
            </button>
          )}
        </div>
        {error && <div className="rounded border border-signal-red/25 bg-signal-red/10 px-2 py-1.5 text-[10px] leading-snug text-signal-red">{error}</div>}
      </div>

      {journey && journey.stationIds.length > 1 && (
        <div className="border-t border-white/[0.06]">
          <div className="grid grid-cols-3 gap-px bg-white/[0.05]">
            <div className="bg-ink-850 px-2.5 py-2">
              <div className="flex items-center gap-1 text-[8.5px] uppercase tracking-wider text-mist-500"><Ruler size={9} /> Distance</div>
              <div className="mt-0.5 text-[12px] font-semibold tabular text-mist-100">{journey.distanceKm.toFixed(1)} km</div>
            </div>
            <div className="bg-ink-850 px-2.5 py-2">
              <div className="flex items-center gap-1 text-[8.5px] uppercase tracking-wider text-mist-500"><Clock3 size={9} /> Stops</div>
              <div className="mt-0.5 text-[12px] font-semibold tabular text-mist-100">{journey.stationIds.length - 2}</div>
            </div>
            <div className="bg-ink-850 px-2.5 py-2">
              <div className="flex items-center gap-1 text-[8.5px] uppercase tracking-wider text-mist-500"><GitMerge size={9} /> Changes</div>
              <div className="mt-0.5 text-[12px] font-semibold tabular text-mist-100">{journey.transfers}</div>
            </div>
          </div>

          <div className="max-h-[190px] overflow-y-auto p-2.5 scroll-thin">
            {legs.map((leg, i) => {
              const line = lines.find((l) => l.id === leg.lineId)!
              return (
                <div key={i} className="relative flex gap-2 pb-2.5 last:pb-0">
                  <div className="flex flex-col items-center">
                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full ring-2 ring-ink-850" style={{ background: line.color }} />
                    <span className="w-[2px] flex-1" style={{ background: `${line.color}66` }} />
                  </div>
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="flex items-center gap-1 text-[10px] font-semibold" style={{ color: line.color }}>
                      {line.name}
                      <span className="text-[8.5px] font-normal text-mist-500">L{line.ref}</span>
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-mist-200">
                      {stationById.get(leg.stationIds[0])?.name} <ArrowRight size={9} className="inline text-mist-500" />{' '}
                      {stationById.get(leg.stationIds[leg.stationIds.length - 1])?.name}
                    </div>
                    <div className="text-[9px] text-mist-500">{leg.stationIds.length - 1} stops</div>
                  </div>
                </div>
              )
            })}
          </div>

          <details className="border-t border-white/[0.06] px-2.5 py-1.5">
            <summary className="cursor-pointer text-[9px] font-semibold uppercase tracking-wider text-mist-500 hover:text-mist-300">
              All stops · {journey.stationIds.length}
            </summary>
            <div className="mt-1.5 max-h-[120px] space-y-0.5 overflow-y-auto scroll-thin pb-1">
              {journey.stationIds.map((id, i) => {
                const s = stationById.get(id)
                return (
                  <div key={id} className="flex items-center gap-1.5 text-[10px] leading-tight text-mist-400">
                    <span className="w-3 shrink-0 text-right text-[8px] tabular text-mist-600">{i + 1}</span>
                    <span className={`truncate ${i === 0 || i === journey.stationIds.length - 1 ? 'font-medium text-mist-200' : ''}`}>
                      {s?.name}
                    </span>
                    {s?.interchange && <GitMerge size={8} className="shrink-0 text-signal-yellow/70" />}
                  </div>
                )
              })}
            </div>
          </details>

          <div className="flex gap-1.5 border-t border-white/[0.06] p-2">
            <button onClick={() => setTab('map')} className="btn flex-1 !justify-center">
              <MapIcon size={11} /> View on network map
            </button>
          </div>
          <div className="border-t border-white/[0.06] px-2.5 py-1.5 text-[9px] leading-snug text-mist-500">
            Distance is measured along OpenStreetMap track geometry. No journey time is shown because no verified
            timetable data is used.
          </div>
        </div>
      )}
    </div>
  )
}
