import { useMemo, useRef, useState } from 'react';
import { Ticket, DoorOpen, TrainFront, Footprints, QrCode } from 'lucide-react';
import { STATIONS, findJourney, fareForDistance, haversineKm } from '../lib/metro.js';
import { walkInput } from '../lib/walkInput.js';

/** Deterministic decorative QR-style grid (not scannable). */
function QrGrid({ seedText }) {
  const cells = useMemo(() => {
    let h = 2166136261;
    for (const ch of seedText) {
      h ^= ch.charCodeAt(0);
      h = Math.imul(h, 16777619);
    }
    const rnd = () => {
      h ^= h << 13;
      h ^= h >>> 17;
      h ^= h << 5;
      return ((h >>> 0) % 100) / 100;
    };
    return Array.from({ length: 64 }, () => rnd() > 0.52);
  }, [seedText]);
  return (
    <div className="qr-grid" aria-hidden="true">
      {cells.map((on, i) => (
        <span key={i} style={{ background: on ? '#0a101c' : '#eef3fa' }} />
      ))}
    </div>
  );
}

const ZONE_PROMPTS = {
  street: 'You are at the station entrance. Walk in (WASD / joystick, drag to look) toward the ticket counter.',
  concourse: 'Ticket hall. Buy a ticket at the counter on the west wall, then head to the entry gates.',
  ticket: 'Ticket counter — buy a single-journey ticket for the destination below.',
  gate: 'Entry gates — tap your ticket to enter the paid area.',
  escalator: 'Take the escalator up to the platform.',
  platform: 'Platform. Wait for the train, then board to ride to your destination.',
};

export default function WalkHud({
  station,
  destinationId,
  onDestinationChange,
  walkStationId,
  onWalkStationChange,
  zone,
  ticketBought,
  gatePassed,
  onBuyTicket,
  onScanGate,
  onBoard,
}) {
  const knobRef = useRef(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const dragRef = useRef(null);

  const servedElevated = useMemo(
    () => STATIONS.filter((s) => s.type === 'elevated' && s.status === 'operational' && s.service !== 'pass'),
    [],
  );
  const destination = STATIONS.find((s) => s.id === destinationId) || null;
  const journey = station && destination ? findJourney(station.id, destination.id) : null;
  const km = journey?.distanceKm ?? (station && destination ? haversineKm(station, destination) : 0);
  const fare = fareForDistance(km);

  function joystickSet(clientX, clientY) {
    const base = knobRef.current?.parentElement?.getBoundingClientRect();
    if (!base) return;
    const cx = base.left + base.width / 2;
    const cy = base.top + base.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const max = 36;
    const len = Math.hypot(dx, dy);
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    setKnob({ x: dx, y: dy });
    walkInput.x = dx / max;
    walkInput.y = dy / max;
    walkInput.active = true;
  }
  function joystickEnd() {
    dragRef.current = null;
    walkInput.x = 0;
    walkInput.y = 0;
    walkInput.active = false;
    setKnob({ x: 0, y: 0 });
  }

  return (
    <>
      <div className="panel walk-hud">
        <div className="walk-hud-head">
          <Footprints size={13} style={{ color: 'var(--signal-cyan)' }} />
          <span>Walk Mode · {station?.name || 'Station'}</span>
          <span className="eyebrow" style={{ marginLeft: 'auto' }}>Generic elevated station (procedural)</span>
        </div>

        <div className="walk-hud-controls">
          <label>
            <span className="station-select-label" style={{ color: 'var(--mist-400)' }}>Station</span>
            <select className="sim-select" value={walkStationId} onChange={(e) => onWalkStationChange(e.target.value)} aria-label="Walk-mode station">
              {servedElevated.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="station-select-label" style={{ color: 'var(--mist-400)' }}>Ticket to</span>
            <select className="sim-select" value={destinationId} onChange={(e) => onDestinationChange(e.target.value)} aria-label="Ticket destination">
              {STATIONS.filter((s) => s.service !== 'pass').map((s) => (
                <option key={s.id} value={s.id} disabled={s.id === walkStationId}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="walk-prompt">
          <strong>{ZONE_PROMPTS[zone] || ZONE_PROMPTS.concourse}</strong>
          <div style={{ fontSize: 10.5, color: 'var(--mist-500)', marginTop: 3 }}>
            Journey {station?.name} → {destination?.name}: ~{km.toFixed(1)} km
            {fare ? ` · counter fare ₹${fare.fare} (distance band, approximate)` : ''}
          </div>
        </div>

        <div className="walk-actions">
          {!ticketBought ? (
            <button className="btn btn-primary" onClick={onBuyTicket}>
              <Ticket size={12} /> Buy ticket{fare ? ` · ₹${fare.fare}` : ''}
            </button>
          ) : (
            <span className="chip" style={{ borderColor: 'rgba(74,222,128,0.35)', color: 'var(--signal-green)', background: 'rgba(74,222,128,0.08)' }}>
              Ticket purchased
            </span>
          )}
          {ticketBought && !gatePassed && (
            <button className="btn btn-primary" onClick={onScanGate}>
              <DoorOpen size={12} /> Tap ticket — enter gates
            </button>
          )}
          {zone === 'platform' && gatePassed && (
            <button className="btn btn-primary" onClick={onBoard}>
              <TrainFront size={12} /> Board the train
            </button>
          )}
        </div>
      </div>

      {ticketBought && destination && (
        <div className="panel ticket-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 600, color: 'var(--mist-100)' }}>
            <QrCode size={13} style={{ color: 'var(--signal-cyan)' }} /> Single journey
          </div>
          <QrGrid seedText={`${station?.id}-${destination.id}`} />
          <div style={{ fontSize: 10.5, color: 'var(--mist-300)', lineHeight: 1.5 }}>
            {station?.name} → {destination.name}
            <br />
            Fare ₹{fare?.fare ?? '—'} · {km.toFixed(1)} km
            <br />
            <span style={{ color: 'var(--mist-500)' }}>Demonstration ticket — not scannable. Digital tickets get 20% off (verified); counter paper tickets do not.</span>
          </div>
        </div>
      )}

      <div
        className="joystick-base"
        role="application"
        aria-label="Walk joystick — drag to move"
        onPointerDown={(e) => {
          dragRef.current = { id: e.pointerId };
          e.currentTarget.setPointerCapture(e.pointerId);
          joystickSet(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (dragRef.current) joystickSet(e.clientX, e.clientY);
        }}
        onPointerUp={joystickEnd}
        onPointerCancel={joystickEnd}
      >
        <div
          ref={knobRef}
          className="joystick-knob"
          style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
        />
      </div>

      <div className="walk-hints">
        <span className="kbd-hint">WASD / joystick · move</span>
        <span className="kbd-hint">Drag · look</span>
        <span className="kbd-hint">Shift · run</span>
      </div>
    </>
  );
}
