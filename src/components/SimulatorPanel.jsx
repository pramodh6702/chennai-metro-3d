import { useMemo } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  ArrowDownUp,
  Gauge,
  Video,
  TrainFront,
  Armchair,
  Compass,
  MessageSquare,
} from 'lucide-react';
import { ROUTES, STATION_BY_ID, buildRouteJourney } from '../lib/metro.js';

const CAMERAS = [
  { id: 'cinematic', label: 'Cinematic', icon: Video },
  { id: 'driver', label: 'Driver', icon: TrainFront },
  { id: 'passenger', label: 'Passenger', icon: Armchair },
  { id: 'free', label: 'Free', icon: Compass },
];

export default function SimulatorPanel({
  routeId,
  onRouteChange,
  fromId,
  toId,
  onFromChange,
  onToChange,
  onSwap,
  playing,
  onTogglePlaying,
  speed,
  onSpeedChange,
  simCamera,
  onSimCameraChange,
  simState,
  onRestart,
}) {
  const route = ROUTES.find((r) => r.id === routeId) || ROUTES[0];
  const journey = useMemo(
    () => (route && fromId && toId ? buildRouteJourney(route.id, fromId, toId) : null),
    [route, fromId, toId],
  );

  const stationOptions = (route?.stationIds || []).map((id) => STATION_BY_ID.get(id)).filter(Boolean);
  const stateLabel = {
    boarding: 'Boarding',
    'dwell-settle': 'Arriving',
    opening: 'Doors opening',
    'dwell-open': 'Doors open',
    closing: 'Doors closing',
    running: 'Running',
    finished: 'Journey complete',
  };
  const doorsPct = Math.round((simState?.doorsOpen || 0) * 100);
  const nextStation = journey?.stations?.find((s) => s.localM > (simState?.distanceM || 0) && s.stop);

  return (
    <div className="panel simulator-panel scroll-thin">
      <div className="journey-head">
        <div className="journey-title">
          <Gauge size={13} style={{ color: 'var(--signal-cyan)' }} />
          Train Simulator
        </div>
        <span
          className={`status-pill ${route?.status === 'open' ? 'open' : 'partial'}`}
          style={{ marginLeft: 'auto' }}
        >
          {route?.status === 'open' ? 'In service' : 'Preview · under construction'}
        </span>
      </div>

      <div className="journey-body">
        <label className="station-select-label" style={{ color: 'var(--mist-400)' }}>
          Route
        </label>
        <select
          className="sim-select"
          value={routeId}
          onChange={(e) => onRouteChange(e.target.value)}
          aria-label="Simulator route"
        >
          {ROUTES.map((r) => (
            <option key={r.id} value={r.id}>
              {r.title} ({r.lengthKm} km{r.status !== 'open' ? ' · preview' : ''})
            </option>
          ))}
        </select>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10, position: 'relative' }}>
          <div>
            <label className="station-select-label" style={{ color: 'var(--signal-cyan)' }}>
              From
            </label>
            <select className="sim-select" value={fromId} onChange={(e) => onFromChange(e.target.value)} aria-label="Origin station">
              {stationOptions.map((s) => (
                <option key={s.id} value={s.id} disabled={s.service === 'pass'}>
                  {s.name}
                  {s.service === 'pass' ? ' (passes — no stop)' : ''}
                </option>
              ))}
            </select>
          </div>
          <button
            className="iconbtn swap-btn"
            style={{ width: 24, height: 24 }}
            onClick={onSwap}
            title="Swap origin and destination"
            aria-label="Swap origin and destination"
          >
            <ArrowDownUp size={12} />
          </button>
          <div>
            <label className="station-select-label" style={{ color: 'var(--signal-yellow)' }}>
              To
            </label>
            <select className="sim-select" value={toId} onChange={(e) => onToChange(e.target.value)} aria-label="Destination station">
              {stationOptions.map((s) => (
                <option key={s.id} value={s.id} disabled={s.service === 'pass'}>
                  {s.name}
                  {s.service === 'pass' ? ' (passes — no stop)' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="sim-transport">
          <button className="play-btn" onClick={onTogglePlaying} title={playing ? 'Pause train' : 'Resume train'} aria-label={playing ? 'Pause train' : 'Resume train'}>
            {playing ? <Pause size={15} /> : <Play size={15} />}
          </button>
          <button className="iconbtn" onClick={onRestart} title="Restart journey from origin" aria-label="Restart journey">
            <RotateCcw size={14} />
          </button>
          <div className="speed-group" role="group" aria-label="Simulation speed">
            {[1, 2, 4, 8].map((s) => (
              <button key={s} className={`speed-btn${speed === s ? ' active' : ''}`} onClick={() => onSpeedChange(s)}>
                {s}×
              </button>
            ))}
          </div>
        </div>

        <div className="segmented" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }} role="group" aria-label="Simulator camera">
          {CAMERAS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={`segmented-btn${simCamera === id ? ' active' : ''}`}
              onClick={() => onSimCameraChange(id)}
              title={`${label} camera`}
            >
              <Icon size={11} />
              <span className="sim-cam-label">{label}</span>
            </button>
          ))}
        </div>

        {simState && journey ? (
          <>
            <div className="sim-telemetry">
              <div>
                <div className="stat-card-value" style={{ fontSize: 20, marginTop: 0 }}>
                  {simState.speedKmh}
                  <span style={{ fontSize: 11, color: 'var(--mist-500)', fontWeight: 500 }}> km/h</span>
                </div>
                <div className="fact-label" style={{ marginTop: 3 }}>
                  {stateLabel[simState.state] || simState.state}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--mist-100)' }}>
                  {simState.doorsOpen > 0.05 ? `Doors open ${doorsPct}%` : 'Doors closed'}
                </div>
                <div className="fact-label" style={{ marginTop: 3, justifyContent: 'flex-end' }}>
                  {(simState.distanceM / 1000).toFixed(1)} / {(simState.totalM / 1000).toFixed(1)} km
                </div>
              </div>
            </div>

            <div className="sim-progress" aria-hidden="true">
              <div className="sim-progress-fill" style={{ width: `${Math.round((simState.progress || 0) * 100)}%` }} />
            </div>
            <div className="sim-next">
              <span>
                {simState.currentStation ? (
                  <>
                    At <strong>{simState.currentStation}</strong>
                  </>
                ) : (
                  '—'
                )}
                {nextStation && (
                  <>
                    {' · Next: '}
                    <strong>{nextStation.name}</strong>
                    {nextStation.tamil ? <span style={{ color: 'var(--mist-500)' }}> · {nextStation.tamil}</span> : null}
                  </>
                )}
              </span>
            </div>

            {simState.announcement && (
              <div className="sim-announcement">
                <MessageSquare size={12} style={{ color: 'var(--signal-cyan)', flexShrink: 0 }} />
                <span>{simState.announcement}</span>
              </div>
            )}
          </>
        ) : (
          <div className="journey-empty">Loading journey…</div>
        )}

        <div className="sim-stations scroll-thin" aria-label="Journey stations">
          {(journey?.stations || []).map((s, i) => {
            const isCurrent = simState && i === simState.stopIndex + 0 && Math.abs((simState.distanceM || 0) - s.localM) < 60;
            const isDone = simState && s.localM < (simState.distanceM || 0) - 1;
            return (
              <div key={s.id} className="sim-station-row" style={{ opacity: s.stop ? 1 : 0.5 }}>
                <span
                  className="station-dot"
                  style={{
                    position: 'static',
                    boxShadow: 'none',
                    background: isDone ? 'var(--signal-green)' : s.stop ? (journey?.line?.color || '#888') : 'var(--mist-600)',
                  }}
                />
                <span className="station-row-name" style={{ fontWeight: isCurrent ? 700 : 500 }}>
                  {s.name}
                </span>
                {!s.stop && <span style={{ fontSize: 9.5, color: 'var(--mist-500)' }}>passes</span>}
                <span style={{ fontSize: 9.5, color: 'var(--mist-500)', fontVariantNumeric: 'tabular-nums' }}>
                  {(s.localM / 1000).toFixed(1)} km
                </span>
              </div>
            );
          })}
        </div>

        <div style={{ fontSize: 9.5, color: 'var(--mist-500)', lineHeight: 1.55, marginTop: 8 }}>
          {journey?.preview
            ? 'Preview ride: this section is under construction — every station is a stop and timings are illustrative.'
            : 'Acceleration, braking and dwell (1.0 / 0.85 m/s², 22 s) are assumed typical values, not CMRL-published figures. Line 4 speed limit Porur Junction–Vadapalani 40 km/h is reported; elsewhere 80 km/h operating speed.'}
        </div>
      </div>
    </div>
  );
}
