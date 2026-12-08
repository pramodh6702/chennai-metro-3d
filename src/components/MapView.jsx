import { useMemo, useRef, useState } from 'react';
import { Plus, Minus, Maximize2 } from 'lucide-react';
import { LINES, STATIONS, STATION_BY_ID, project } from '../lib/metro.js';

export default function MapView({ visibleLines, selectedStationId, onSelectStation, journey }) {
  const bounds = useMemo(() => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const s of STATIONS) {
      minX = Math.min(minX, s.x);
      maxX = Math.max(maxX, s.x);
      minZ = Math.min(minZ, s.z);
      maxZ = Math.max(maxZ, s.z);
    }
    // Include the full track alignments (they extend beyond the station
    // coordinates at the southern termini).
    for (const line of LINES) {
      for (const seg of line.track || []) {
        for (const [lat, lon] of seg.pts) {
          const p = project(lat, lon);
          minX = Math.min(minX, p.x);
          maxX = Math.max(maxX, p.x);
          minZ = Math.min(minZ, p.z);
          maxZ = Math.max(maxZ, p.z);
        }
      }
    }
    const padX = (maxX - minX) * 0.07;
    const padZ = (maxZ - minZ) * 0.07;
    return { x: minX - padX, y: minZ - padZ, w: maxX - minX + padX * 2, h: maxZ - minZ + padZ * 2 };
  }, []);

  const [view, setView] = useState(bounds);
  const dragRef = useRef(null);
  const svgRef = useRef(null);

  const stationR = Math.max(55, view.w / 260);
  const labelSize = Math.max(150, view.w / 80);
  const strokeW = Math.max(24, view.w / 520);

  function zoom(factor, centre) {
    setView((v) => {
      const cx = centre?.x ?? v.x + v.w / 2;
      const cy = centre?.y ?? v.y + v.h / 2;
      const w = Math.min(bounds.w * 1.15, Math.max(bounds.w / 60, v.w * factor));
      const h = w * (v.h / v.w);
      return {
        x: cx - (cx - v.x) * (w / v.w),
        y: cy - (cy - v.y) * (h / v.h),
        w,
        h,
      };
    });
  }

  function toSvgCoords(clientX, clientY) {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return null;
    return {
      x: view.x + ((clientX - rect.left) / rect.width) * view.w,
      y: view.y + ((clientY - rect.top) / rect.height) * view.h,
    };
  }

  function onPointerDown(e) {
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      view: { ...view },
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e) {
    const drag = dragRef.current;
    if (!drag) return;
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = ((e.clientX - drag.startX) / rect.width) * drag.view.w;
    const dy = ((e.clientY - drag.startY) / rect.height) * drag.view.h;
    if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 4) drag.moved = true;
    setView({ ...drag.view, x: drag.view.x - dx, y: drag.view.y - dy });
  }

  function onPointerUp(e) {
    const drag = dragRef.current;
    dragRef.current = null;
    if (drag?.moved) return;
    // It was a click: station picking happens on the station elements.
    void e;
  }

  function onWheel(e) {
    e.preventDefault();
    const centre = toSvgCoords(e.clientX, e.clientY);
    zoom(e.deltaY > 0 ? 1.18 : 0.85, centre);
  }

  const journeyPoints = useMemo(() => {
    if (!journey?.stationIds?.length) return null;
    return journey.stationIds
      .map((id) => STATION_BY_ID.get(id))
      .filter(Boolean)
      .map((s) => `${s.x},${s.z}`)
      .join(' ');
  }, [journey]);

  return (
    <div className="map-view">
      <div className="bg-grid-overlay" />
      <svg
        ref={svgRef}
        className="map-svg"
        viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
        preserveAspectRatio="xMidYMid meet"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onWheel={onWheel}
        role="img"
        aria-label="Chennai Metro network map"
      >
        {LINES.filter((l) => visibleLines[l.id] !== false).map((line) =>
          // Draw the modelled track alignment (not station-to-station chords).
          (line.track || []).map((seg, si) => {
            const pts = seg.pts
              .map(([lat, lon]) => project(lat, lon))
              .map((p) => `${p.x},${p.z}`)
              .join(' ');
            return (
              <polyline
                key={`${line.id}-${si}`}
                points={pts}
                fill="none"
                stroke={line.color}
                strokeWidth={strokeW}
                strokeLinejoin="round"
                strokeLinecap="round"
                opacity={
                  line.status === 'under_construction' ? 0.55 : seg.kind === 'underground' ? 0.8 : 0.95
                }
                strokeDasharray={
                  line.status === 'under_construction' ? `${strokeW * 1.6} ${strokeW * 1.1}` : undefined
                }
              />
            );
          }),
        )}

        {journeyPoints && (
          <polyline
            points={journeyPoints}
            fill="none"
            stroke="#f5c542"
            strokeWidth={strokeW * 0.55}
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeDasharray={`${strokeW * 1.4} ${strokeW * 0.7}`}
            opacity={0.95}
            pointerEvents="none"
          />
        )}

        {STATIONS.filter((s) => s.lines.some((id) => visibleLines[id] !== false)).map((s) => {
          const line = LINES.find((l) => l.id === s.lines[0]);
          const selected = s.id === selectedStationId;
          const showLabel = s.interchange || selected;
          return (
            <g key={s.id}>
              {s.interchange && (
                <circle cx={s.x} cy={s.z} r={stationR * 1.9} fill="none" stroke="#e8eef7" strokeWidth={stationR * 0.35} opacity={0.85} />
              )}
              <circle
                cx={s.x}
                cy={s.z}
                r={selected ? stationR * 1.7 : stationR}
                fill={selected ? '#f5c542' : (line?.color ?? '#fff')}
                stroke="#0a101c"
                strokeWidth={stationR * 0.3}
                style={{ cursor: 'pointer' }}
                onClick={() => onSelectStation(s.id)}
              >
                <title>{s.name}</title>
              </circle>
              {showLabel && (
                <text
                  className="map-station-label"
                  x={s.x + stationR * 2.3}
                  y={s.z - stationR * 0.6}
                  fontSize={labelSize}
                  fontWeight={selected ? 700 : 600}
                  fill={selected ? '#f5c542' : '#dbe5f2'}
                >
                  {s.name}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <div className="map-header">
        <div className="map-title-box">
          <div className="eyebrow">Network · 2D projection</div>
          <div className="map-title">Chennai Metro Network Map</div>
          <div className="map-sub">Real geographic projection from OpenStreetMap · click a station to inspect it · drag to pan, scroll to zoom</div>
        </div>
        <div className="map-controls">
          <button className="iconbtn panel" onClick={() => zoom(1 / 1.4)} title="Zoom out" aria-label="Zoom out">
            <Minus size={14} />
          </button>
          <button className="iconbtn panel" onClick={() => zoom(1.4)} title="Zoom in" aria-label="Zoom in">
            <Plus size={14} />
          </button>
          <button className="iconbtn panel" onClick={() => setView(bounds)} title="Reset view" aria-label="Reset map view">
            <Maximize2 size={14} />
          </button>
        </div>
      </div>

      <div className="map-legend">
        {LINES.filter((l) => visibleLines[l.id] !== false).map((l) => (
          <span key={l.id}>
            <span className="map-legend-line" style={{ background: l.color }} />
            {l.colorName}
          </span>
        ))}
        <span>◎ Double ring = interchange</span>
      </div>

      <div className="map-attribution">
        Map data © OpenStreetMap contributors (ODbL) · Station names: Wikipedia (CC BY-SA 4.0)
        <br />
        Dashed lines are under construction in the modelled dataset.
      </div>
    </div>
  );
}
