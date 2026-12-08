import { useMemo, useState } from 'react';
import { Search, X, PanelLeftClose, Eye, EyeOff, ChevronDown, ChevronRight, Crosshair, GitMerge } from 'lucide-react';
import { LINES, STATS, searchStations, statusLabel, isOpen } from '../lib/metro.js';

export default function NetworkPanel({
  open,
  onClose,
  query,
  setQuery,
  visibleLines,
  onToggleLine,
  onSoloLine,
  selectedStationId,
  onSelectStation,
  journeyFrom,
}) {
  const [expanded, setExpanded] = useState('blue');

  const results = useMemo(() => searchStations(query, visibleLines), [query, visibleLines]);
  const visibleCount = useMemo(
    () => results.length,
    [results],
  );

  if (!open) return null;

  const searching = query.trim().length > 0;

  return (
    <aside className="network-panel" aria-label="Chennai Metro network panel">
      <div className="network-head">
        <div>
          <div className="eyebrow">Corridors</div>
          <div className="network-title">Chennai Metro Network</div>
        </div>
        <button className="iconbtn" onClick={onClose} title="Collapse panel" aria-label="Collapse network panel">
          <PanelLeftClose size={15} />
        </button>
      </div>

      <div className="network-search">
        <Search size={13} />
        <input
          className="search-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search stations…"
          aria-label="Search stations"
        />
        {query && (
          <button className="iconbtn network-clear" style={{ width: 24, height: 24 }} onClick={() => setQuery('')} aria-label="Clear search">
            <X size={12} />
          </button>
        )}
      </div>

      <div className="network-body scroll-thin">
        {searching ? (
          <div>
            {results.length === 0 && (
              <div style={{ padding: '10px 12px', fontSize: 11, color: 'var(--mist-500)' }}>No stations found</div>
            )}
            {results.map((s) => (
              <button
                key={s.id}
                className={`station-row${selectedStationId === s.id ? ' selected' : ''}`}
                onClick={() => onSelectStation(s.id, true)}
                style={{ paddingLeft: 8 }}
              >
                <span className="station-dot" style={{ background: LINES.find((l) => l.id === s.lines[0])?.color, position: 'static', boxShadow: 'none' }} />
                <span className="station-row-name">{s.name}</span>
                {s.interchange && <GitMerge size={10} className="interchange-mark" />}
                <span className="station-type-tag">{s.type}</span>
              </button>
            ))}
          </div>
        ) : (
          LINES.map((line) => {
            const isExpanded = expanded === line.id;
            const stations = line.stationIds
              .map((id) => results.find((s) => s.id === id))
              .filter(Boolean);
            const visible = visibleLines[line.id] !== false;
            const solo = visible && LINES.every((l) => l.id === line.id || visibleLines[l.id] === false);
            return (
              <div className="line-block" key={line.id}>
                <div className={`line-row${visible ? '' : ' dim'}`}>
                  <button
                    onClick={() => setExpanded(isExpanded ? null : line.id)}
                    style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, minWidth: 0, textAlign: 'left' }}
                    aria-expanded={isExpanded}
                  >
                    {isExpanded ? <ChevronDown size={13} style={{ color: 'var(--mist-500)', flexShrink: 0 }} /> : <ChevronRight size={13} style={{ color: 'var(--mist-500)', flexShrink: 0 }} />}
                    <span className="line-swatch" style={{ background: line.color }} />
                    <span style={{ minWidth: 0 }}>
                      <span className="line-name">{line.name}</span>{' '}
                      <span className="line-meta">
                        · {line.stationIds.length} stns · {line.lengthKm} km
                      </span>
                    </span>
                  </button>
                  <button
                    className="line-eye"
                    onClick={() => onToggleLine(line.id)}
                    title={visible ? `Hide ${line.name}` : `Show ${line.name}`}
                    aria-label={visible ? `Hide ${line.name}` : `Show ${line.name}`}
                  >
                    {visible ? <Eye size={13} /> : <EyeOff size={13} />}
                  </button>
                </div>

                {isExpanded && (
                  <div className="line-stations">
                    <button
                      className="focus-line-btn"
                      onClick={() => onSoloLine(solo ? null : line.id)}
                    >
                      <Crosshair size={10} />
                      {solo ? 'Clear corridor focus' : 'Focus corridor'}
                    </button>
                    {stations.map((s) => (
                      <button
                        key={s.id}
                        className={`station-row${selectedStationId === s.id ? ' selected' : ''}`}
                        onClick={() => onSelectStation(s.id, true)}
                      >
                        <span className="station-dot" style={{ background: line.color }} />
                        <span className="station-row-name">{s.name}</span>
                        {s.interchange && <GitMerge size={9} className="interchange-mark" />}
                        <span className="station-type-tag">{s.type}</span>
                      </button>
                    ))}
                    <div style={{ fontSize: 9.5, color: 'var(--mist-600)', padding: '4px 6px' }}>
                      {statusLabel(line.status)} · {line.lengthKm} km modelled
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <div className="network-foot">
        <div className="sim-running">
          <span className="pulse-dot" />
          Simulation running · {visibleCount} stations shown
        </div>
        {journeyFrom && (
          <div className="journey-origin-note">
            Journey origin: <strong>{journeyFrom.name}</strong> — pick a destination in the Journey Planner.
          </div>
        )}
        <div style={{ marginTop: 6 }}>
          {STATS.stations} stations · {STATS.routeKm.toFixed(0)} km modelled ·{' '}
          {LINES.filter((l) => isOpen(l.status)).length} of {LINES.length} lines open
        </div>
      </div>
    </aside>
  );
}
