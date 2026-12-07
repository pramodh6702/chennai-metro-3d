import { useMemo, useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  GitMerge,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  X,
} from 'lucide-react'
import { useStore } from '../../store/useStore'
import { lines, stationById, stations, STATUS_LABEL } from '../../data/network'
import type { LineId } from '../../types'

export default function Sidebar() {
  const open = useStore((s) => s.sidebarOpen)
  const toggle = useStore((s) => s.toggleSidebar)
  const selectedLineId = useStore((s) => s.selectedLineId)
  const selectLine = useStore((s) => s.selectLine)
  const selectedStationId = useStore((s) => s.selectedStationId)
  const selectStation = useStore((s) => s.selectStation)
  const visibleLines = useStore((s) => s.visibleLines)
  const toggleLine = useStore((s) => s.toggleLine)
  const setJourneyEnds = useStore((s) => s.setJourneyEnds)
  const journeyFrom = useStore((s) => s.journeyFrom)

  const [expanded, setExpanded] = useState<Set<LineId>>(new Set(['blue', 'green']))
  const [query, setQuery] = useState('')

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    return stations
      .filter((s) => s.name.toLowerCase().includes(q) || (s.tamil ?? '').includes(query))
      .slice(0, 12)
  }, [query])

  if (!open) {
    return (
      <aside className="relative z-20 flex w-11 shrink-0 flex-col items-center gap-2 border-r border-white/[0.06] bg-ink-900/60 py-3">
        <button onClick={toggle} className="iconbtn" title="Open network panel">
          <PanelLeftOpen size={15} />
        </button>
        <div className="my-1 h-px w-5 bg-white/[0.07]" />
        {lines.map((l) => (
          <button
            key={l.id}
            onClick={() => selectLine(selectedLineId === l.id ? 'all' : l.id)}
            title={l.name}
            className={`h-5 w-5 rounded-full border-2 transition-transform hover:scale-110 ${
              selectedLineId === l.id ? 'scale-110 border-white' : 'border-white/25'
            }`}
            style={{ background: l.color }}
          />
        ))}
      </aside>
    )
  }

  return (
    <aside className="relative z-20 flex w-[276px] shrink-0 flex-col border-r border-white/[0.06] bg-ink-900/60">
      <div className="flex items-center justify-between px-3 pb-2 pt-3">
        <div>
          <div className="eyebrow">Corridors</div>
          <div className="mt-0.5 font-display text-[13px] font-semibold text-mist-100">Chennai Metro Network</div>
        </div>
        <button onClick={toggle} className="iconbtn" title="Collapse panel">
          <PanelLeftClose size={15} />
        </button>
      </div>

      {/* search */}
      <div className="px-3 pb-2.5">
        <div className="relative">
          <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-mist-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search stations…"
            className="h-8 w-full rounded-md border border-white/[0.07] bg-white/[0.03] pl-8 pr-7 text-[12px] text-mist-200 placeholder:text-mist-500 outline-none transition-colors focus:border-signal-blue/50 focus:bg-white/[0.05]"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-mist-500 hover:text-mist-200"
            >
              <X size={12} />
            </button>
          )}
        </div>
        {query && (
          <div className="mt-1.5 max-h-56 overflow-y-auto rounded-md border border-white/[0.06] bg-ink-800 p-1 scroll-thin">
            {results.length === 0 && (
              <div className="px-2 py-2 text-[11.5px] text-mist-500">No station matches “{query}”.</div>
            )}
            {results.map((s) => (
              <button
                key={s.id}
                onClick={() => {
                  selectStation(s.id)
                  setQuery('')
                }}
                className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[12px] text-mist-200 hover:bg-white/[0.05]"
              >
                <span className="flex gap-0.5">
                  {s.lines.map((l) => (
                    <span
                      key={l}
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ background: lines.find((x) => x.id === l)?.color }}
                    />
                  ))}
                </span>
                <span className="truncate">{s.name}</span>
                {s.interchange && <GitMerge size={11} className="ml-auto shrink-0 text-mist-500" />}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* line list */}
      <div className="flex-1 space-y-1 overflow-y-auto px-2 pb-3 scroll-thin">
        {lines.map((line) => {
          const isExpanded = expanded.has(line.id)
          const isSelected = selectedLineId === line.id
          const visible = visibleLines[line.id]
          return (
            <div
              key={line.id}
              className={`rounded-md border transition-colors ${
                isSelected ? 'border-white/[0.12] bg-white/[0.04]' : 'border-transparent hover:border-white/[0.06]'
              }`}
            >
              <div className="group flex items-center gap-1.5 px-1.5 py-1.5">
                <button
                  onClick={() => {
                    const next = new Set(expanded)
                    if (next.has(line.id)) next.delete(line.id)
                    else next.add(line.id)
                    setExpanded(next)
                  }}
                  className="flex flex-1 items-center gap-2 overflow-hidden text-left"
                >
                  {isExpanded ? (
                    <ChevronDown size={13} className="shrink-0 text-mist-500" />
                  ) : (
                    <ChevronRight size={13} className="shrink-0 text-mist-500" />
                  )}
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ background: line.color, boxShadow: `0 0 8px -1px ${line.color}` }}
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-[12px] font-medium text-mist-200">
                      {line.name}
                      <span className="ml-1 text-[10px] text-mist-500">L{line.ref}</span>
                    </span>
                    <span className="block truncate text-[10px] text-mist-500">
                      {line.stations.length} stations · {STATUS_LABEL[line.status]}
                    </span>
                  </span>
                </button>
                <button
                  onClick={() => toggleLine(line.id)}
                  className={`shrink-0 rounded p-1 transition-colors ${
                    visible ? 'text-mist-400 hover:text-mist-100' : 'text-mist-600'
                  }`}
                  title={visible ? 'Hide line' : 'Show line'}
                >
                  {visible ? <Eye size={13} /> : <EyeOff size={13} />}
                </button>
              </div>
              {isExpanded && (
                <div className="pb-1.5 pl-4 pr-1.5">
                  <div className="relative ml-1.5 border-l border-white/[0.08] pl-2.5">
                    {line.stations.map((s) => {
                      const active = selectedStationId === s.id
                      return (
                        <button
                          key={s.id}
                          onClick={() => selectStation(active ? null : s.id)}
                          className={`group relative flex w-full items-center gap-1.5 rounded px-1.5 py-[5px] text-left text-[11.5px] transition-colors ${
                            active ? 'bg-white/[0.06] text-mist-100' : 'text-mist-400 hover:bg-white/[0.035] hover:text-mist-200'
                          }`}
                        >
                          <span
                            className="absolute -left-[13.5px] h-1.5 w-1.5 rounded-full ring-2 ring-ink-900"
                            style={{ background: active ? line.color : 'rgba(125,140,166,0.45)' }}
                          />
                          <span className="truncate">{s.name}</span>
                          {s.interchange && <GitMerge size={10} className="shrink-0 text-signal-yellow/80" />}
                          {s.status === 'under_construction' && (
                            <span className="ml-auto shrink-0 rounded-sm border border-white/10 px-1 text-[8.5px] uppercase tracking-wider text-mist-500">
                              u/c
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                  <button
                    onClick={() => {
                      selectLine(isSelected ? 'all' : line.id)
                      setJourneyEnds(null, null)
                    }}
                    className={`mt-1.5 w-full rounded border px-2 py-1 text-[10.5px] font-medium transition-colors ${
                      isSelected
                        ? 'border-white/15 bg-white/[0.06] text-mist-100'
                        : 'border-white/[0.06] text-mist-400 hover:bg-white/[0.04] hover:text-mist-200'
                    }`}
                  >
                    {isSelected ? 'Clear corridor focus' : 'Focus corridor'}
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div className="border-t border-white/[0.06] px-3 py-2.5">
        <div className="flex items-center justify-between text-[10px] text-mist-500">
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-signal-green pulse-dot" /> Simulation running
          </span>
          <span className="tabular">{stations.length} stations</span>
        </div>
        {journeyFrom && (
          <div className="mt-2 rounded border border-signal-blue/25 bg-signal-blue/10 px-2 py-1.5 text-[10.5px] text-signal-cyan">
            Journey origin: {stationById.get(journeyFrom)?.name}
          </div>
        )}
      </div>
    </aside>
  )
}
