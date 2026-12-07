import { useEffect, useMemo, useRef, useState } from 'react'
import { Minus, Plus, RotateCcw, Compass, GitMerge, MapPin } from 'lucide-react'
import { useStore } from '../../store/useStore'
import { lines, stations, stationById, ORIGIN } from '../../data/network'
import type { Station } from '../../types'

const W = 1000
const H = 740
const PAD = 46

export default function NetworkMap() {
  const visibleLines = useStore((s) => s.visibleLines)
  const toggleLine = useStore((s) => s.toggleLine)
  const selectedStationId = useStore((s) => s.selectedStationId)
  const selectStation = useStore((s) => s.selectStation)
  const journey = useStore((s) => s.journey)
  const [view, setView] = useState({ k: 1, x: 0, y: 0 })
  const [hover, setHover] = useState<Station | null>(null)
  const drag = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)

  const base = useMemo(() => {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity
    for (const s of stations) {
      minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x)
      minZ = Math.min(minZ, s.z); maxZ = Math.max(maxZ, s.z)
    }
    const spanX = maxX - minX
    const spanZ = maxZ - minZ
    const k = Math.min((W - PAD * 2) / spanX, (H - PAD * 2) / spanZ)
    return {
      k,
      x: W / 2 - ((minX + maxX) / 2) * k,
      y: H / 2 - ((minZ + maxZ) / 2) * k,
    }
  }, [])
  const sx = (x: number) => base.x + x * base.k
  const sy = (z: number) => base.y + z * base.k

  const linePaths = useMemo(() => {
    return lines.map((line) => {
      let d = ''
      const pts = line.path.filter((_, i) => i % 2 === 0)
      pts.forEach((p, i) => {
        d += `${i === 0 ? 'M' : 'L'}${sx(p.x).toFixed(1)},${sy(p.z).toFixed(1)}`
      })
      return { id: line.id, color: line.color, d }
    })
  }, [base])

  const journeyPoints = useMemo(() => {
    if (!journey) return []
    return journey.stationIds.map((id) => stationById.get(id)).filter((s): s is Station => !!s)
  }, [journey])

  useEffect(() => {
    // reset view when the tab remounts
    setView({ k: 1, x: 0, y: 0 })
  }, [])

  const onWheel = (e: React.WheelEvent) => {
    const factor = e.deltaY < 0 ? 1.14 : 1 / 1.14
    const rect = svgRef.current?.getBoundingClientRect()
    if (!rect) return
    const mx = ((e.clientX - rect.left) / rect.width) * W
    const my = ((e.clientY - rect.top) / rect.height) * H
    setView((v) => {
      const nk = Math.max(1, Math.min(8, v.k * factor))
      const ratio = nk / v.k
      return { k: nk, x: mx - (mx - v.x) * ratio, y: my - (my - v.y) * ratio }
    })
  }

  const zoomBy = (f: number) => {
    setView((v) => {
      const nk = Math.max(1, Math.min(8, v.k * f))
      const ratio = nk / v.k
      const mx = W / 2
      const my = H / 2
      return { k: nk, x: mx - (mx - v.x) * ratio, y: my - (my - v.y) * ratio }
    })
  }

  const scaleBar = useMemo(() => {
    const km = 2
    return { px: km * 1000 * base.k, label: `${km} km` }
  }, [base])

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-ink-950">
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-40" />
      <div className="relative z-10 flex items-start justify-between p-4">
        <div>
          <div className="eyebrow">Network · 2D projection</div>
          <h2 className="mt-0.5 font-display text-[17px] font-semibold text-mist-100">Chennai Metro Network Map</h2>
          <p className="mt-0.5 text-[11px] text-mist-500">
            Real geographic projection from OpenStreetMap · click a station to inspect it
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button className="iconbtn" onClick={() => zoomBy(1 / 1.5)} title="Zoom out"><Minus size={14} /></button>
          <button className="iconbtn" onClick={() => zoomBy(1.5)} title="Zoom in"><Plus size={14} /></button>
          <button className="iconbtn" onClick={() => setView({ k: 1, x: 0, y: 0 })} title="Reset view"><RotateCcw size={14} /></button>
        </div>
      </div>

      <div className="relative min-h-0 flex-1">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className={`h-full w-full select-none ${drag.current ? 'cursor-grabbing' : 'cursor-grab'}`}
          onWheel={onWheel}
          onPointerDown={(e) => {
            const rect = svgRef.current!.getBoundingClientRect()
            drag.current = {
              x: ((e.clientX - rect.left) / rect.width) * W,
              y: ((e.clientY - rect.top) / rect.height) * H,
              vx: view.x,
              vy: view.y,
            }
            ;(e.target as Element).setPointerCapture?.(e.pointerId)
          }}
          onPointerMove={(e) => {
            if (!drag.current) return
            const rect = svgRef.current!.getBoundingClientRect()
            const mx = ((e.clientX - rect.left) / rect.width) * W
            const my = ((e.clientY - rect.top) / rect.height) * H
            setView((v) => ({ ...v, x: drag.current!.vx + (mx - drag.current!.x), y: drag.current!.vy + (my - drag.current!.y) }))
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerLeave={() => (drag.current = null)}
        >
          <defs>
            <radialGradient id="mapGlow" cx="50%" cy="45%" r="55%">
              <stop offset="0%" stopColor="#12203a" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#070c16" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width={W} height={H} fill="url(#mapGlow)" />
          <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
            {/* faint grid */}
            {Array.from({ length: 15 }).map((_, i) => (
              <line key={`v${i}`} x1={i * 80} y1={0} x2={i * 80} y2={H} stroke="#ffffff" strokeOpacity={0.025} />
            ))}
            {Array.from({ length: 11 }).map((_, i) => (
              <line key={`h${i}`} x1={0} y1={i * 80} x2={W} y2={i * 80} stroke="#ffffff" strokeOpacity={0.025} />
            ))}
            {/* lines */}
            {linePaths.map((lp) =>
              visibleLines[lp.id as keyof typeof visibleLines] ? (
                <path key={lp.id} d={lp.d} fill="none" stroke={lp.color} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" opacity={0.9} />
              ) : null,
            )}
            {linePaths.map((lp) => {
              if (!visibleLines[lp.id as keyof typeof visibleLines]) return null
              const line = lines.find((l) => l.id === lp.id)!
              return line.stations.map((s) => {
                const active = selectedStationId === s.id
                return (
                  <g key={s.id} onClick={() => selectStation(active ? null : s.id)} className="cursor-pointer" onMouseEnter={() => setHover(s)} onMouseLeave={() => setHover(null)}>
                    <circle cx={sx(s.x)} cy={sy(s.z)} r={11} fill="transparent" />
                    {s.interchange ? (
                      <>
                        <circle cx={sx(s.x)} cy={sy(s.z)} r={5.2} fill="#0b1220" stroke="#e8f0ff" strokeWidth={2.2} />
                        <circle cx={sx(s.x)} cy={sy(s.z)} r={2} fill="#e8f0ff" />
                      </>
                    ) : (
                      <circle
                        cx={sx(s.x)}
                        cy={sy(s.z)}
                        r={active ? 4.4 : 3.1}
                        fill={active ? '#ffffff' : '#0b1220'}
                        stroke={line.color}
                        strokeWidth={2}
                      />
                    )}
                    {active && <circle cx={sx(s.x)} cy={sy(s.z)} r={9.5} fill="none" stroke="#ffffff" strokeWidth={1} strokeDasharray="2 3" />}
                  </g>
                )
              })
            })}
            {/* journey highlight */}
            {journeyPoints.length > 1 && (
              <>
                <polyline
                  points={journeyPoints.map((s) => `${sx(s.x)},${sy(s.z)}`).join(' ')}
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth={7}
                  strokeOpacity={0.85}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="1 12"
                />
                {journeyPoints.map((s, i) => (
                  <g key={s.id}>
                    <circle cx={sx(s.x)} cy={sy(s.z)} r={i === 0 || i === journeyPoints.length - 1 ? 8 : 3} fill={i === 0 ? '#3b82f6' : i === journeyPoints.length - 1 ? '#f5c542' : '#ffffff'} stroke="#0b1220" strokeWidth={2} />
                    {(i === 0 || i === journeyPoints.length - 1) && (
                      <text x={sx(s.x)} y={sy(s.z) + 3.4} textAnchor="middle" fontSize={8.5} fontWeight={800} fill="#08101f">
                        {i === 0 ? 'A' : 'B'}
                      </text>
                    )}
                  </g>
                ))}
              </>
            )}
            {/* labels */}
            {stations
              .filter((s) => s.interchange || selectedStationId === s.id)
              .map((s) => (
                <text
                  key={s.id}
                  x={sx(s.x) + 9}
                  y={sy(s.z) + 3.5}
                  className="map-label"
                  fontSize={10.5}
                  fill={selectedStationId === s.id ? '#ffffff' : '#aab8d0'}
                >
                  {s.name}
                </text>
              ))}
            {lines.map((l) => {
              const a = l.stations[0]
              const b = l.stations[l.stations.length - 1]
              return (
                <g key={`t-${l.id}`}>
                  <text x={sx(a.x)} y={sy(a.z) - 10} textAnchor="middle" fontSize={9.5} fontWeight={700} fill={l.color}>
                    {a.name}
                  </text>
                  <text x={sx(b.x)} y={sy(b.z) - 10} textAnchor="middle" fontSize={9.5} fontWeight={700} fill={l.color}>
                    {b.name}
                  </text>
                </g>
              )
            })}
          </g>
        </svg>

        {/* hover callout */}
        {hover && (
          <div className="pointer-events-none absolute left-3 top-3 rounded-md border border-white/10 bg-ink-900/95 px-2.5 py-1.5 shadow-panel">
            <div className="text-[11.5px] font-semibold text-mist-100">{hover.name}</div>
            <div className="text-[9.5px] text-mist-500">
              {hover.type} · {hover.interchange ? 'Interchange · ' : ''}
              {hover.lines.map((l) => lines.find((x) => x.id === l)?.name).join(', ')}
            </div>
          </div>
        )}

        {/* legend / toggles */}
        <div className="panel pointer-events-auto absolute bottom-14 left-3 w-[186px] p-2">
          <div className="mb-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-mist-500">Lines</div>
          {lines.map((l) => (
            <button
              key={l.id}
              onClick={() => toggleLine(l.id)}
              className={`flex w-full items-center gap-2 rounded px-1.5 py-1 text-left text-[10.5px] transition-opacity hover:bg-white/[0.04] ${
                visibleLines[l.id] ? 'text-mist-200' : 'text-mist-600'
              }`}
            >
              <span className="h-1.5 w-5 rounded-full" style={{ background: visibleLines[l.id] ? l.color : '#33415a' }} />
              {l.name}
              <span className="ml-auto text-[9px] text-mist-500">{l.stations.length}</span>
            </button>
          ))}
          <div className="mt-1.5 flex items-center gap-1.5 border-t border-white/[0.06] pt-1.5 text-[9px] text-mist-500">
            <GitMerge size={9} /> Double ring = interchange
          </div>
        </div>

        {/* scale + attribution */}
        <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <div className="h-[2px] bg-mist-400" style={{ width: scaleBar.px }} />
            <span className="text-[9px] text-mist-500">{scaleBar.label}</span>
          </div>
          <span className="flex items-center gap-1 text-[9px] text-mist-600">
            <Compass size={9} /> N ↑
          </span>
        </div>
        <div className="pointer-events-none absolute bottom-3 right-3 text-right text-[8.5px] leading-relaxed text-mist-600">
          Map data © OpenStreetMap contributors (ODbL) · Station names: Wikipedia (CC BY-SA 4.0)
          <br />
          Origin {ORIGIN.latitude.toFixed(4)}, {ORIGIN.longitude.toFixed(4)} · {stations.length} stations · not live data
        </div>
      </div>
    </div>
  )
}
