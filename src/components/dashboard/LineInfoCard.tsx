import { ArrowUpRight, CircleDot, MapPin, TrainFront } from 'lucide-react'
import { useStore } from '../../store/useStore'
import { lineById, STATUS_LABEL } from '../../data/network'

export default function LineInfoCard() {
  const selectedLineId = useStore((s) => s.selectedLineId)
  const selectLine = useStore((s) => s.selectLine)
  const setTab = useStore((s) => s.setTab)
  if (selectedLineId === 'all') return null
  const line = lineById.get(selectedLineId)
  if (!line) return null
  return (
    <div className="pointer-events-auto absolute left-3 top-3 z-20 w-[280px] fade-in">
      <div className="panel overflow-hidden">
        <div className="h-1 w-full" style={{ background: line.color }} />
        <div className="p-3">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-[9px] font-semibold uppercase tracking-[0.18em] text-mist-500">Corridor focus</div>
              <div className="mt-0.5 flex items-center gap-1.5 font-display text-[15px] font-semibold text-mist-100">
                <span className="h-2 w-2 rounded-full" style={{ background: line.color }} />
                {line.name}
              </div>
            </div>
            <button onClick={() => selectLine('all')} className="btn !px-1.5 !py-1 text-[9px]">Clear</button>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-px overflow-hidden rounded border border-white/[0.06] bg-white/[0.05]">
            {[
              { k: 'Stations', v: line.stations.length },
              { k: 'Length', v: `${line.lengthKm.toFixed(1)} km` },
              { k: 'Status', v: STATUS_LABEL[line.status].split(' ')[0] },
            ].map((x) => (
              <div key={x.k} className="bg-ink-850 px-2 py-1.5">
                <div className="text-[8px] uppercase tracking-wider text-mist-500">{x.k}</div>
                <div className="mt-0.5 text-[11px] font-semibold tabular text-mist-100">{x.v}</div>
              </div>
            ))}
          </div>
          <div className="mt-2 flex items-center gap-3 text-[9.5px] text-mist-400">
            <span className="flex items-center gap-1"><MapPin size={9} /> {line.stations[0].name}</span>
            <ArrowUpRight size={9} className="text-mist-600" />
            <span className="flex items-center gap-1"><CircleDot size={9} /> {line.stations[line.stations.length - 1].name}</span>
          </div>
          <button onClick={() => setTab('map')} className="btn mt-2 w-full !justify-center text-[10px]">
            <TrainFront size={10} /> Open in network map
          </button>
        </div>
      </div>
    </div>
  )
}
