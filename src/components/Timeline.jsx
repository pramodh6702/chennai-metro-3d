import { Play, Pause, RotateCcw, Clock3, Sun, Moon } from 'lucide-react';
import { formatHour } from '../lib/metro.js';

const SPEEDS = [1, 2, 4, 8];

export default function Timeline({ playing, onTogglePlaying, speed, onSpeedChange, hour, onHourChange, onReset }) {
  const isDay = hour >= 6 && hour < 18.5;
  return (
    <div className="timeline-bar">
      <button
        className="play-btn"
        onClick={onTogglePlaying}
        title={playing ? 'Pause simulation' : 'Resume simulation'}
        aria-label={playing ? 'Pause simulation' : 'Resume simulation'}
      >
        {playing ? <Pause size={15} /> : <Play size={15} />}
      </button>

      <button
        className="iconbtn"
        onClick={onReset}
        title="Reset simulation speed and time"
        aria-label="Reset simulation speed and time"
      >
        <RotateCcw size={14} />
      </button>

      <div className="speed-group" role="group" aria-label="Simulation speed">
        {SPEEDS.map((s) => (
          <button
            key={s}
            className={`speed-btn${speed === s ? ' active' : ''}`}
            onClick={() => onSpeedChange(s)}
            title={`Simulation speed ${s}×`}
          >
            {s}×
          </button>
        ))}
      </div>

      <div className="time-block">
        <Clock3 size={13} style={{ color: 'var(--mist-400)' }} />
        <span className="time-label">Time of day</span>
        <input
          className="timeline-slider"
          type="range"
          min={0}
          max={24}
          step={0.1}
          value={hour}
          onChange={(e) => onHourChange(parseFloat(e.target.value))}
          aria-label="Time of day"
        />
        <span className="time-value">{formatHour(hour)}</span>
        {isDay ? (
          <Sun size={13} style={{ color: 'var(--signal-yellow)' }} />
        ) : (
          <Moon size={13} style={{ color: 'var(--signal-cyan)' }} />
        )}
      </div>

      <div className="timeline-note">
        <div style={{ minWidth: 0 }}>
          <div className="timeline-note-title">{playing ? 'Simulation running' : 'Simulation paused'}</div>
          <div className="timeline-note-sub">Timeline controls environment lighting · not live data</div>
        </div>
      </div>

      <div className="timeline-clock">
        <span className="kbd-hint">Drag · orbit</span>
        <span className="kbd-hint">Scroll · zoom</span>
        <span className="kbd-hint">Right-drag · pan</span>
        <span>Click a station to inspect it</span>
      </div>
    </div>
  );
}
