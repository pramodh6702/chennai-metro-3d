import { useMemo } from 'react'
import { ArrowDownToLine, ArrowUpFromLine, Building2, Crosshair, GitMerge, MapPin, TrainFront, X, Layers } from 'lucide-react'
import { useStore } from '../../store/useStore'
import { lineById, stationById, stationStatusLabel, STATUS_LABEL } from '../../data/network'
import { useCityData } from '../../hooks/useCityData'

function haversine(aLat: number, aLon: number, bLat: number, bLon: number) {
  const R = 6371000
  const dLat = ((bLat - aLat) * Math.PI) / 180
  const dLon = ((bLon - aLon) * Math.PI) / 180
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(s))
}

export default function StationInformation({ compact = false }: { compact?: boolean }) {
  const stationId = useStore((s) => s.selectedStationId)
  const selectStation = useStore((s) => s.selectStation)
  const setJourneyEnds = useStore((s) => s.setJourneyEnds)
  const journeyFrom = useStore((s) => s.journeyFrom)
  const journeyTo = useStore((s) => s.journeyTo)
  const requestCamera = useStore((s) => s.requestCamera)
  const setTab = useStore((s) => s.setTab)
  const { city } = useCityData()

  const station = stationId ? stationById.get(stationId) : null
  const nearby = useMemo(() => {
    if (!station || !city) return []
    return city.landmarks
      .map((l) => ({ ...l, d: haversine(station.latitude, station.longitude, l.lat, l.lon) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 3)
  }, [station, city])

  if (!station) return null
  const lineStatus = station.lines.map((l) => lineById.get(l)?.status ?? 'operational')

  return (
    <div className={`panel pointer-events-auto w-[300px] ${compact ? '' : 'fade-in'} overflow-hidden`}>
      <div className="flex items-start gap-2.5 border-b border-white/[0.06] px-3 py-2.5">
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-signal-blue/15 text-signal-cyan">
          <TrainFront size={14} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-[13.5px] font-semibold leading-tight text-mist-100">{station.name}</div>
          {station.tamil && <div className="truncate text-[10.5px] text-mist-400">{station.tamil}</div>}
        </div>
        <button onClick={() => selectStation(null)} className="text-mist-500 hover:text-mist-200">
          <X size={13} />
        </button>
      </div>

      <div className="flex flex-wrap gap-1 px-3 py-2">
        {station.lines.map((id) => {
          const line = lineById.get(id)!
          return (
            <button
              key={id}
              onClick={() => setTab('explore')}
              className="flex items-center gap-1 rounded-full border px-1.5 py-[2px] text-[9.5px] font-medium"
              style={{ borderColor: `${line.color}55`, background: `${line.color}18`, color: line.color }}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: line.color }} />
              {line.name}
            </button>
          )
        })}
        {station.interchange && (
          <span className="chip !border-signal-yellow/30 !bg-signal-yellow/10 !text-signal-yellow">
            <GitMerge size={9} /> Interchange
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-px bg-white/[0.05]">
        {[
          { k: 'Station type', v: station.type[0].toUpperCase() + station.type.slice(1), icon: Layers },
          { k: 'Status', v: stationStatusLabel(station.status), icon: MapPin },
          { k: 'Lines', v: station.lines.length > 1 ? `${station.lines.length} lines` : '1 line', icon: TrainFront },
          { k: 'Network', v: lineStatus.includes('under_construction') ? 'Phase 2' : 'Phase 1', icon: Building2 },
        ].map((row) => (
          <div key={row.k} className="bg-ink-850 px-3 py-2">
            <div className="flex items-center gap-1 text-[9px] uppercase tracking-wider text-mist-500">
              <row.icon size={9} /> {row.k}
            </div>
            <div className="mt-0.5 text-[11.5px] font-medium text-mist-200">{row.v}</div>
          </div>
        ))}
      </div>

      <div className="space-y-1.5 px-3 py-2.5 text-[10.5px]">
        <div className="flex items-center justify-between text-mist-400">
          <span className="flex items-center gap-1"><MapPin size={10} /> Coordinates</span>
          <span className="tabular text-mist-200">
            {station.latitude.toFixed(5)}, {station.longitude.toFixed(5)}
          </span>
        </div>
        <div className="flex items-center justify-between text-mist-400">
          <span>Data source</span>
          <span className="text-mist-300">
            {station.approximate ? 'Approx. location' : 'OpenStreetMap'}
          </span>
        </div>
        {station.approximate && (
          <p className="rounded border border-white/[0.06] bg-white/[0.02] px-2 py-1 text-[9.5px] leading-snug text-mist-500">
            This under-construction station's position is estimated from nearby place names and line geometry; it is
            clearly marked as approximate.
          </p>
        )}
        {nearby.length > 0 && (
          <div className="pt-1">
            <div className="mb-1 text-[9px] uppercase tracking-wider text-mist-500">Nearby landmarks</div>
            {nearby.map((l) => (
              <div key={l.name} className="flex items-center justify-between py-[2px] text-mist-300">
                <span className="truncate">{l.name}</span>
                <span className="tabular text-mist-500">{(l.d / 1000).toFixed(1)} km</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-white/[0.06] p-2">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={() => {
              setJourneyEnds(station.id, journeyTo === station.id ? null : journeyTo)
              setTab('explore')
            }}
            className={`btn !justify-start !px-2 ${journeyFrom === station.id ? '!border-signal-blue/50 !bg-signal-blue/15 !text-signal-cyan' : ''}`}
          >
            <ArrowUpFromLine size={11} /> Set origin
          </button>
          <button
            onClick={() => {
              setJourneyEnds(journeyFrom === station.id ? null : journeyFrom, station.id)
              setTab('explore')
            }}
            className={`btn !justify-start !px-2 ${journeyTo === station.id ? '!border-signal-yellow/50 !bg-signal-yellow/15 !text-signal-yellow' : ''}`}
          >
            <ArrowDownToLine size={11} /> Set destination
          </button>
        </div>
        <div className="mt-1.5 grid grid-cols-2 gap-1.5">
          <button onClick={() => requestCamera('station')} className="btn !justify-start !px-2">
            <Crosshair size={11} /> Fly to
          </button>
          <button onClick={() => requestCamera('track')} className="btn !justify-start !px-2">
            <TrainFront size={11} /> Platform view
          </button>
        </div>
      </div>
    </div>
  )
}
