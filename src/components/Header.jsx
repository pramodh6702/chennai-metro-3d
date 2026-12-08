import { LayoutDashboard, Compass, Armchair, Map, Video, TrainFront, Settings2, X, Gauge, Footprints } from 'lucide-react';
import { STATS } from '../lib/metro.js';

export const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'explore', label: 'Explore', icon: Compass },
  { id: 'simulator', label: 'Simulator', icon: Gauge },
  { id: 'walk', label: 'Walk', icon: Footprints },
  { id: 'passenger', label: 'Passenger', icon: Armchair },
  { id: 'map', label: 'Map', icon: Map },
  { id: 'cameras', label: 'Live Cameras', icon: Video },
];

export default function Header({ tab, setTab, settingsOpen, onToggleSettings }) {
  return (
    <header className="app-header">
      <div className="brand">
        <div className="brand-mark">
          <TrainFront size={17} strokeWidth={2.2} />
        </div>
        <div className="brand-name">
          CHENNAI METRO <span>3D · Digital Twin</span>
        </div>
      </div>

      <nav className="tab-nav" aria-label="Views">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            className={`tab-btn${tab === id ? ' active' : ''}`}
            onClick={() => setTab(id)}
            title={label}
          >
            <Icon size={14} />
            <span className="tab-label">{label}</span>
          </button>
        ))}
      </nav>

      <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
        <div className="header-stats" title="Network totals from the modelled dataset">
          <span className="pulse-dot" />
          <span>
            {STATS.operationalStations} stations in service · {STATS.interchangeCount} interchanges
          </span>
        </div>

        <button
          className={`iconbtn${settingsOpen ? ' active' : ''}`}
          onClick={onToggleSettings}
          title="Display & graphics settings"
          aria-label="Display and graphics settings"
        >
          {settingsOpen ? <X size={16} /> : <Settings2 size={16} />}
        </button>
      </div>
    </header>
  );
}
