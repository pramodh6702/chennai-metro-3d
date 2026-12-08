import { TrainFront, MapPin, GitMerge, Ruler, Clock3 } from 'lucide-react';
import { LINES, STATIONS, STATION_BY_ID, STATS, statusLabel, isOpen, formatHour } from '../lib/metro.js';

export function StatsRow() {
  const cards = [
    {
      label: 'Metro lines',
      value: String(STATS.lines),
      icon: TrainFront,
      hint: `${LINES.filter((l) => l.status === 'operational').length} operational · ${
        LINES.filter((l) => l.status === 'partial').length
      } partial · ${LINES.filter((l) => l.status === 'under_construction').length} u/c`,
    },
    {
      label: 'Stations',
      value: String(STATS.stations),
      icon: MapPin,
      hint: `${STATS.operationalStations} in service`,
    },
    {
      label: 'Interchanges',
      value: String(STATS.interchangeCount),
      icon: GitMerge,
      hint: 'Multi-line hubs',
    },
    {
      label: 'Track modelled',
      value: `${Math.round(STATS.routeKm)} km`,
      icon: Ruler,
      hint: 'OSM alignment',
    },
  ];
  return (
    <div className="stats-row">
      {cards.map(({ label, value, icon: Icon, hint }) => (
        <div key={label} className="panel stat-card">
          <div className="stat-card-top">
            <span className="stat-card-label">{label}</span>
            <span className="stat-card-icon">
              <Icon size={14} />
            </span>
          </div>
          <div className="stat-card-value">{value}</div>
          <div className="stat-card-hint">{hint}</div>
        </div>
      ))}
    </div>
  );
}

export function LineStatusPanel({ onSelectLine }) {
  return (
    <div className="panel" style={{ overflow: 'hidden' }}>
      <div className="journey-head">
        <div className="journey-title">Line status</div>
        <span style={{ fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--mist-500)' }}>
          Modelled dataset
        </span>
      </div>
      <div style={{ padding: 6 }}>
        {LINES.map((line) => (
          <button key={line.id} className="line-status-row" onClick={() => onSelectLine?.(line.id)}>
            <span className="line-swatch" style={{ background: line.color }} />
            <span style={{ minWidth: 0 }}>
              <span className="line-name" style={{ display: 'block' }}>
                {line.name}
              </span>
              <span className="line-meta">
                {STATION_BY_ID.get(line.stationIds[0])?.name} →{' '}
                {STATION_BY_ID.get(line.stationIds[line.stationIds.length - 1])?.name} · {line.lengthKm} km
              </span>
            </span>
            <span
              className={`status-pill ${isOpen(line.status) && line.status === 'operational' ? 'open' : line.status === 'partial' ? 'partial' : 'uc'}`}
            >
              {statusLabel(line.status)}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function pseudoTime(baseMinutes, salt) {
  const mins = (baseMinutes + salt * 7) % (24 * 60);
  return formatHour(mins / 60);
}

export function SimulatedDepartures({ hour }) {
  const rows = [];
  LINES.filter((l) => isOpen(l.status)).forEach((line, li) => {
    for (let t = 0; t < 2; t += 1) {
      const idx = (li * 5 + t * 7 + Math.floor(hour)) % line.stationIds.length;
      const station = STATION_BY_ID.get(line.stationIds[idx]);
      const next = STATION_BY_ID.get(line.stationIds[Math.min(line.stationIds.length - 1, idx + 1)]);
      rows.push({
        key: `${line.id}-${t}`,
        line,
        station,
        next,
        time: pseudoTime(Math.floor(hour * 60) + 4 + t * 6, li * 3 + t + 1),
      });
    }
  });

  return (
    <div className="panel" style={{ overflow: 'hidden' }}>
      <div className="journey-head">
        <div className="journey-title">
          <Clock3 size={13} style={{ color: 'var(--signal-cyan)' }} /> Simulated departures
        </div>
        <span style={{ fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--mist-500)' }}>
          Not live
        </span>
      </div>
      <div className="overview-trains scroll-thin" style={{ maxHeight: 260, overflowY: 'auto' }}>
        {rows.map((r) => (
          <div key={r.key} className="train-row">
            <span className="line-swatch" style={{ background: r.line.color }} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ color: 'var(--mist-100)', fontWeight: 600 }}>{r.station?.name}</span>{' '}
              <span style={{ color: 'var(--mist-500)' }}>→ {r.next?.name}</span>
              <span style={{ display: 'block', fontSize: 9.5, color: 'var(--mist-500)' }}>
                {r.line.name} · {STATIONS.filter((s) => s.lines.includes(r.line.id)).length} stations on line
              </span>
            </span>
            <span style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--signal-yellow)', fontWeight: 600 }}>
              {r.time}
            </span>
          </div>
        ))}
        <div style={{ fontSize: 9.5, color: 'var(--mist-600)', padding: '6px 8px', lineHeight: 1.5 }}>
          Departure times are generated from the simulation clock to illustrate the interface — they are not
          real Chennai Metro timetables.
        </div>
      </div>
    </div>
  );
}
