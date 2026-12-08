import { useMemo, useRef, useState } from 'react';
import { Route, ArrowDownUp, X, GitMerge, Clock3, Ruler, Footprints } from 'lucide-react';
import { STATIONS, STATION_BY_ID, LINE_BY_ID, estimateJourney, stationAliases, fareForDistance } from '../lib/metro.js';

function StationSelect({ label, placeholder, valueId, onChange, accent }) {
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const inputRef = useRef(null);

  const selected = valueId ? STATION_BY_ID.get(valueId) : null;

  const suggestions = useMemo(() => {
    const q = text.trim().toLowerCase();
    const pool = q
      ? STATIONS.filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            (s.tamil ?? '').includes(q) ||
            stationAliases(s).some((a) => a.toLowerCase().includes(q)) ||
            s.lines.some((id) => LINE_BY_ID.get(id)?.name.toLowerCase().includes(q)),
        )
      : STATIONS;
    return pool.slice(0, 9);
  }, [text]);

  const showList = focused && (!selected || text.length > 0);

  function pick(station) {
    onChange(station.id);
    setText('');
    setFocused(false);
    inputRef.current?.blur();
  }

  return (
    <div className="station-select">
      <label
        className="station-select-label"
        style={{ color: accent === 'blue' ? 'var(--signal-cyan)' : 'var(--signal-yellow)' }}
      >
        {label}
      </label>
      <div style={{ position: 'relative' }}>
        <input
          ref={inputRef}
          className="search-input"
          style={{ paddingLeft: 10, paddingRight: selected ? 28 : 10 }}
          placeholder={placeholder}
          value={selected && !focused ? selected.name : text}
          onFocus={() => {
            setFocused(true);
            setText(selected?.name ?? '');
          }}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => {
            // Delay so a click on a suggestion registers first.
            setTimeout(() => setFocused(false), 140);
          }}
          aria-label={label}
        />
        {selected && (
          <button
            className="iconbtn"
            style={{ position: 'absolute', right: 3, top: 1, width: 24, height: 24 }}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onChange(null);
              setText('');
              inputRef.current?.focus();
            }}
            aria-label={`Clear ${label.toLowerCase()} station`}
          >
            <X size={12} />
          </button>
        )}
      </div>
      {showList && (
        <div className="station-select-list scroll-thin">
          {suggestions.length === 0 && <div className="station-select-empty">No stations found</div>}
          {suggestions.map((s) => (
            <button key={s.id} className="station-option" onMouseDown={() => pick(s)}>
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 999,
                  background: LINE_BY_ID.get(s.lines[0])?.color ?? '#888',
                  flexShrink: 0,
                }}
              />
              <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {s.name}
              </span>
              {s.interchange && <GitMerge size={10} style={{ color: 'var(--signal-yellow)' }} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function JourneyPlanner({
  fromId,
  toId,
  onFromChange,
  onToChange,
  journey,
  onClear,
  staticLayout = false,
}) {
  const estimate = estimateJourney(journey);
  const from = fromId ? STATION_BY_ID.get(fromId) : null;
  const to = toId ? STATION_BY_ID.get(toId) : null;
  const passStation = [from, to].find((s) => s && s.service === 'pass') || null;
  const fare = journey ? fareForDistance(journey.distanceKm) : null;
  const fareApplicable =
    journey &&
    journey.legs.every((leg) => {
      const st = LINE_BY_ID.get(leg.lineId)?.status;
      return st === 'operational' || st === 'partial';
    });

  return (
    <div className={`panel journey-panel${staticLayout ? ' journey-panel-static' : ''}`}>
      <div className="journey-head">
        <div className="journey-title">
          <Route size={13} style={{ color: 'var(--signal-cyan)' }} />
          Journey Planner
        </div>
        <span style={{ fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--mist-500)' }}>
          Shortest path
        </span>
      </div>

      <div className="journey-body">
        <div className="journey-fields">
          <StationSelect
            label="From"
            placeholder="Origin station…"
            valueId={fromId}
            onChange={onFromChange}
            accent="blue"
          />
          <button
            className="iconbtn swap-btn"
            style={{ width: 24, height: 24 }}
            onClick={() => {
              onFromChange(toId);
              onToChange(fromId);
            }}
            title="Swap origin and destination"
            aria-label="Swap origin and destination"
          >
            <ArrowDownUp size={12} />
          </button>
          <StationSelect
            label="To"
            placeholder="Destination station…"
            valueId={toId}
            onChange={onToChange}
            accent="yellow"
          />
        </div>

        {journey && estimate && journey.legs.length > 0 ? (
          <div className="journey-result">
            <div className="journey-summary">
              <span className="chip">
                <Ruler size={10} /> {journey.distanceKm.toFixed(1)} km
              </span>
              <span className="chip">
                <Footprints size={10} /> {estimate.stops} stops
              </span>
              <span className="chip">
                <Clock3 size={10} /> ~{estimate.minutes} min
              </span>
              {estimate.transfers > 0 && (
                <span className="chip chip-yellow">
                  <GitMerge size={10} /> {estimate.transfers} interchange{estimate.transfers > 1 ? 's' : ''}
                </span>
              )}
              {fareApplicable && fare ? (
                <span className="chip" title="Distance-band fare (approximate slabs — see About). Digital tickets: 20% off.">
                  Fare ~₹{fare.fare} · digital ₹{fare.digitalFare}
                </span>
              ) : (
                <span className="chip" title="This route includes sections under construction (preview). Fares are not yet applicable.">
                  Fare: preview section — not yet applicable
                </span>
              )}
            </div>

            <div>
              {journey.legs.map((leg, legIdx) => {
                const line = LINE_BY_ID.get(leg.lineId);
                return (
                  <div key={legIdx}>
                    <div className="journey-leg">
                      <div className="journey-leg-line">
                        <span className="journey-leg-dot" style={{ background: line?.color ?? '#888' }} />
                        <span className="journey-leg-bar" style={{ background: line?.color ?? '#888' }} />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="journey-leg-name">
                          {line?.name ?? leg.lineId}
                          <span style={{ color: 'var(--mist-500)', fontWeight: 400, fontSize: 10 }}>
                            {' '}
                            · {leg.stationIds.length - 1} stop{leg.stationIds.length - 1 === 1 ? '' : 's'} ·{' '}
                            {leg.km.toFixed(1)} km
                          </span>
                        </div>
                        <div className="journey-stop endpoints">
                          {STATION_BY_ID.get(leg.stationIds[0])?.name}
                        </div>
                        {leg.stationIds.slice(1, -1).map((id) => (
                          <div key={id} className="journey-stop">
                            {STATION_BY_ID.get(id)?.name}
                            {STATION_BY_ID.get(id)?.interchange && (
                              <GitMerge size={9} style={{ color: 'var(--signal-yellow)' }} />
                            )}
                            {STATION_BY_ID.get(id)?.service === 'pass' && (
                              <span style={{ fontSize: 9.5, color: 'var(--mist-500)' }}>(passes — no stop at opening)</span>
                            )}
                          </div>
                        ))}
                        <div className="journey-stop endpoints">
                          {STATION_BY_ID.get(leg.stationIds[leg.stationIds.length - 1])?.name}
                          {STATION_BY_ID.get(leg.stationIds[leg.stationIds.length - 1])?.interchange &&
                            legIdx < journey.legs.length - 1 && (
                              <span style={{ fontSize: 9.5, color: 'var(--signal-yellow)', fontWeight: 500 }}>
                                change here
                              </span>
                            )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ fontSize: 10, color: 'var(--mist-500)', lineHeight: 1.5 }}>
              Times are estimates from the modelled alignment (~38 km/h average + dwell). The route is
              highlighted in 3D and on the Map.
            </div>
          </div>
        ) : passStation ? (
          <div className="journey-empty">
            Trains pass without stopping at {passStation.name} at opening (Line 4 Arcot Road section) — please
            choose a served station as origin/destination.
          </div>
        ) : from && to && fromId !== toId ? (
          <div className="journey-empty">No metro path exists between these stations in the current network.</div>
        ) : from && to ? (
          <div className="journey-empty">You are already at {from.name} — choose a different destination.</div>
        ) : (
          <div className="journey-empty">
            Select both an origin and a destination station. {from ? `${from.name} is set as the origin.` : ''}
          </div>
        )}

        {(fromId || toId) && (
          <div className="journey-actions">
            <button className="btn" style={{ flex: 1 }} onClick={onClear}>
              <X size={12} /> Clear journey
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
