import { X, Monitor, Sun, Moon, Building2, Tag, CloudRain, Cloud, Volume2, Languages } from 'lucide-react';

function ToggleRow({ icon: Icon, label, hint, value, onChange }) {
  return (
    <div className="settings-row">
      <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
        <Icon size={13} style={{ color: 'var(--mist-400)' }} />
        <span>
          {label}
          {hint && <span style={{ display: 'block', fontSize: 9.5, color: 'var(--mist-500)' }}>{hint}</span>}
        </span>
      </span>
      <button
        className={`switch${value ? ' on' : ''}`}
        role="switch"
        aria-checked={value}
        aria-label={label}
        onClick={() => onChange(!value)}
      />
    </div>
  );
}

export default function SettingsPanel({
  onClose,
  quality,
  onQualityChange,
  showLabels,
  onShowLabelsChange,
  showCity,
  onShowCityChange,
  hour,
  onHourChange,
  weather,
  onWeatherChange,
  soundOn,
  onSoundOnChange,
  soundVolume,
  onSoundVolumeChange,
  tamilAnnouncements,
  onTamilAnnouncementsChange,
}) {
  const isDay = hour >= 6 && hour < 18.5;
  return (
    <div className="panel settings-panel" role="dialog" aria-label="Display and graphics settings">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div className="eyebrow">Display &amp; Graphics</div>
        </div>
        <button className="iconbtn" style={{ width: 26, height: 26 }} onClick={onClose} aria-label="Close settings">
          <X size={13} />
        </button>
      </div>

      <div className="settings-section">
        <div className="eyebrow" style={{ marginBottom: 2, display: 'flex', alignItems: 'center', gap: 5 }}>
          <Monitor size={10} /> Graphics quality
        </div>
        <div className="segmented">
          {[
            ['low', 'Low'],
            ['medium', 'Medium'],
            ['high', 'High'],
          ].map(([id, label]) => (
            <button
              key={id}
              className={`segmented-btn${quality === id ? ' active' : ''}`}
              onClick={() => onQualityChange(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <div style={{ fontSize: 9.5, color: 'var(--mist-500)', marginTop: 5, lineHeight: 1.5 }}>
          Controls pixel ratio. On weaker devices pick Low for a smoother frame rate.
        </div>
      </div>

      <div className="settings-section">
        <ToggleRow icon={Tag} label="Station labels" value={showLabels} onChange={onShowLabelsChange} />
        <ToggleRow
          icon={Building2}
          label="City layers"
          hint="Procedural blocks around the alignment"
          value={showCity}
          onChange={onShowCityChange}
        />
      </div>

      <div className="settings-section">
        <div className="eyebrow" style={{ marginBottom: 4 }}>Lighting mode</div>
        <div className="segmented" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <button className={`segmented-btn${isDay ? ' active' : ''}`} onClick={() => onHourChange(10.5)}>
            <Sun size={11} /> Day
          </button>
          <button className={`segmented-btn${!isDay ? ' active' : ''}`} onClick={() => onHourChange(20.5)}>
            <Moon size={11} /> Night
          </button>
        </div>
        <div style={{ fontSize: 9.5, color: 'var(--mist-500)', marginTop: 5 }}>
          The timeline slider at the bottom scrubs the exact time of day.
        </div>
      </div>

      <div className="settings-section">
        <div className="eyebrow" style={{ marginBottom: 4 }}>Weather</div>
        <div className="segmented" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
          <button className={`segmented-btn${weather === 'clear' ? ' active' : ''}`} onClick={() => onWeatherChange('clear')}>
            <Sun size={11} /> Clear
          </button>
          <button className={`segmented-btn${weather === 'cloudy' ? ' active' : ''}`} onClick={() => onWeatherChange('cloudy')}>
            <Cloud size={11} /> Cloudy
          </button>
          <button className={`segmented-btn${weather === 'rain' ? ' active' : ''}`} onClick={() => onWeatherChange('rain')}>
            <CloudRain size={11} /> Rain
          </button>
        </div>
      </div>

      <div className="settings-section">
        <div className="eyebrow" style={{ marginBottom: 2 }}>Sound &amp; announcements</div>
        <ToggleRow icon={Volume2} label="Sound on" hint="Simulator hum, door chimes, announcements" value={soundOn} onChange={onSoundOnChange} />
        <ToggleRow icon={Languages} label="Tamil announcements" hint="Spoken only if a Tamil voice is available; Tamil text always shown" value={tamilAnnouncements} onChange={onTamilAnnouncementsChange} />
        <div className="settings-row" style={{ paddingTop: 2 }}>
          <span style={{ fontSize: 11.5, color: 'var(--mist-200)' }}>Volume</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={soundVolume}
            disabled={!soundOn}
            onChange={(e) => onSoundVolumeChange(parseFloat(e.target.value))}
            style={{ width: 110, opacity: soundOn ? 1 : 0.35 }}
            aria-label="Sound volume"
          />
        </div>
        <div style={{ fontSize: 9.5, color: 'var(--mist-500)', lineHeight: 1.5 }}>
          All audio is generated in your browser (no recordings, no autoplay — it starts when you enable it here).
        </div>
      </div>
    </div>
  );
}
