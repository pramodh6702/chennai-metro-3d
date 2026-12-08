import { MapPin, Navigation, TrainFront, Route, X, GitMerge, Layers, CircleDot, ArrowLeft, ArrowRight, BadgeCheck } from 'lucide-react';
import { LINE_BY_ID, statusLabel, stationAliases } from '../lib/metro.js';

const TYPE_LABEL = {
  elevated: 'Elevated',
  'elevated-double-decker': 'Elevated (double-decker)',
  ground: 'Ground level',
  underground: 'Underground',
};

export default function StationDetail({ station, onClose, onFly, onPlatform, onPlanFrom, onSelectStation, staticLayout = false }) {
  if (!station) return null;

  const primaryLineId = station.lines?.[0];
  const primaryInfo = primaryLineId ? station.lineInfo?.[primaryLineId] : null;
  const primaryLine = primaryLineId ? LINE_BY_ID.get(primaryLineId) : null;
  const aliases = stationAliases(station);

  return (
    <div
      className="panel station-detail"
      style={staticLayout ? { position: 'relative', left: 0, bottom: 0, width: '100%', maxWidth: 'none' } : undefined}
    >
      <div className="station-detail-head">
        <div className="station-detail-icon">
          <MapPin size={14} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="eyebrow" style={{ marginBottom: 3 }}>
            {station.interchange ? 'Interchange station' : 'Station'}
          </div>
          <div className="station-detail-name">{station.name}</div>
          <div className="station-detail-sub">
            {station.tamil ? `${station.tamil} · ` : ''}
            {station.latitude.toFixed(4)}°, {station.longitude.toFixed(4)}°
          </div>
          {aliases.length > 0 && (
            <div className="station-detail-sub" style={{ fontSize: 10, color: 'var(--mist-500)' }}>
              Also listed as: {aliases.join(' · ')}
            </div>
          )}
        </div>
        {onClose && (
          <button className="iconbtn" onClick={onClose} title="Close station detail" aria-label="Close station detail">
            <X size={14} />
          </button>
        )}
      </div>

      <div className="station-chips">
        {(station.lines || []).map((id) => {
          const line = LINE_BY_ID.get(id);
          return (
            <span key={id} className="chip">
              <span style={{ width: 7, height: 7, borderRadius: 999, background: line?.color ?? '#888' }} />
              {line?.name ?? id}
            </span>
          );
        })}
        {station.interchange && (
          <span className="chip chip-yellow">
            <GitMerge size={10} /> Interchange
          </span>
        )}
        {station.approximate && <span className="chip">Approx. position</span>}
        {station.service === 'pass' && (
          <span className="chip chip-yellow">Trains pass without stopping at opening</span>
        )}
        {station.rawType === 'elevated-double-decker' && <span className="chip">Double-decker section</span>}
      </div>

      {primaryInfo && (
        <div style={{ display: 'flex', gap: 8, padding: '0 12px 8px' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="fact-label">
              <ArrowLeft size={9} /> Previous
            </div>
            {primaryInfo.prevName ? (
              <button
                onClick={() => onSelectStation?.(primaryInfo.prevId)}
                style={{ fontSize: 11.5, fontWeight: 500, color: 'var(--mist-100)', textAlign: 'left', padding: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}
                title={primaryInfo.prevName}
              >
                {primaryInfo.prevName}
              </button>
            ) : (
              <div className="fact-value">Terminus</div>
            )}
          </div>
          <div style={{ flex: 1, minWidth: 0, textAlign: 'right' }}>
            <div className="fact-label" style={{ justifyContent: 'flex-end' }}>
              Next <ArrowRight size={9} />
            </div>
            {primaryInfo.nextName ? (
              <button
                onClick={() => onSelectStation?.(primaryInfo.nextId)}
                style={{ fontSize: 11.5, fontWeight: 500, color: 'var(--mist-100)', textAlign: 'right', padding: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}
                title={primaryInfo.nextName}
              >
                {primaryInfo.nextName}
              </button>
            ) : (
              <div className="fact-value">Terminus</div>
            )}
          </div>
        </div>
      )}

      <div className="fact-grid">
        <div className="fact-cell">
          <div className="fact-label">
            <Layers size={9} /> Station type
          </div>
          <div className="fact-value">{TYPE_LABEL[station.type] ?? station.type}</div>
        </div>
        <div className="fact-cell">
          <div className="fact-label">
            <CircleDot size={9} /> Status
          </div>
          <div className="fact-value">{statusLabel(station.status)}</div>
        </div>
        <div className="fact-cell">
          <div className="fact-label">Lines serving</div>
          <div className="fact-value">
            {(station.lines || []).length} line{(station.lines || []).length === 1 ? '' : 's'}
            {primaryInfo && primaryLine ? (
              <span style={{ display: 'block', fontSize: 10, color: 'var(--mist-500)', marginTop: 2 }}>
                Station {primaryInfo.index + 1} of {primaryInfo.count} on {primaryLine.name}
              </span>
            ) : null}
          </div>
        </div>
        <div className="fact-cell">
          <div className="fact-label">
            <BadgeCheck size={9} /> Accuracy
          </div>
          <div className="fact-value" style={{ fontSize: 10.5, lineHeight: 1.4 }}>
            {station.accuracy || 'Approximate'}
            <span style={{ display: 'block', fontSize: 10, color: 'var(--mist-500)', fontWeight: 400 }}>
              Source: {station.source || 'OpenStreetMap'}
            </span>
          </div>
        </div>
      </div>

      <div className="station-actions">
        <button className="btn btn-primary" onClick={() => onFly?.(station.id)}>
          <Navigation size={11} /> Fly to
        </button>
        <button className="btn" onClick={() => onPlatform?.(station.id)}>
          <TrainFront size={11} /> Platform view
        </button>
        <button className="btn" onClick={() => onPlanFrom?.(station.id)} title="Use as journey origin">
          <Route size={11} /> Plan from
        </button>
      </div>
    </div>
  );
}
