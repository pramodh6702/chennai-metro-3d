import { useMemo, useRef, useState } from 'react'
import { Search, MapPin, X } from 'lucide-react'
import { stations } from '../../data/network'
import type { Station } from '../../types'

export default function StationSelect({
  value,
  onChange,
  placeholder,
  accent = 'blue',
  label,
}: {
  value: string | null
  onChange: (id: string | null) => void
  placeholder: string
  accent?: 'blue' | 'yellow'
  label: string
}) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const blurTimer = useRef<number | null>(null)
  const selected = value ? stations.find((s) => s.id === value) : null

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return stations.slice(0, 40)
    return stations.filter((s) => s.name.toLowerCase().includes(q)).slice(0, 40)
  }, [query])

  const accentCls = accent === 'blue' ? 'text-signal-blue border-signal-blue/40' : 'text-signal-yellow border-signal-yellow/40'
  const dotCls = accent === 'blue' ? 'bg-signal-blue' : 'bg-signal-yellow'

  return (
    <div className="relative">
      <div className="mb-1 flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-mist-500">
        <span className={`h-1.5 w-1.5 rounded-full ${dotCls}`} />
        {label}
      </div>
      {selected ? (
        <div className={`flex h-8 items-center gap-1.5 rounded-md border bg-white/[0.03] px-2 ${accentCls}`}>
          <MapPin size={11} className="shrink-0" />
          <span className="truncate text-[11.5px] font-medium text-mist-100">{selected.name}</span>
          <button onClick={() => onChange(null)} className="ml-auto text-mist-500 hover:text-mist-200">
            <X size={11} />
          </button>
        </div>
      ) : (
        <div className="relative">
          <Search size={11} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-mist-500" />
          <input
            value={query}
            placeholder={placeholder}
            onFocus={() => {
              if (blurTimer.current) window.clearTimeout(blurTimer.current)
              setOpen(true)
            }}
            onBlur={() => {
              blurTimer.current = window.setTimeout(() => setOpen(false), 150)
            }}
            onChange={(e) => {
              setQuery(e.target.value)
              setOpen(true)
            }}
            className="h-8 w-full rounded-md border border-white/[0.08] bg-white/[0.03] pl-7 pr-2 text-[11.5px] text-mist-200 placeholder:text-mist-500 outline-none focus:border-signal-blue/50"
          />
        </div>
      )}
      {open && !selected && (
        <div className="absolute inset-x-0 top-full z-30 mt-1 max-h-52 overflow-y-auto rounded-md border border-white/[0.08] bg-ink-800 p-1 shadow-panel scroll-thin">
          {results.length === 0 && <div className="px-2 py-2 text-[11px] text-mist-500">No stations found</div>}
          {results.map((s: Station) => (
            <button
              key={s.id}
              data-testid="station-option"
              onMouseDown={(e) => {
                e.preventDefault()
                onChange(s.id)
                setQuery('')
                setOpen(false)
              }}
              className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[11.5px] text-mist-200 hover:bg-white/[0.05]"
            >
              <span className="flex gap-0.5">
                {s.lines.map((l) => (
                  <span key={l} className={`h-1.5 w-1.5 rounded-full ${l === 'blue' ? 'bg-[#3281c4]' : l === 'green' ? 'bg-[#53b848]' : l === 'purple' ? 'bg-[#a855f7]' : l === 'yellow' ? 'bg-[#f5c542]' : 'bg-[#ef4444]'}`} />
                ))}
              </span>
              <span className="truncate">{s.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
