import {
  Plus,
  Minus,
  Compass,
  Layers,
  Video,
  TrainFront,
  RotateCcw,
  Play,
  Building2,
  Landmark,
  Plane,
  Map,
  MousePointer2,
  Hand,
} from 'lucide-react';
import { VIEWPOINTS } from '../lib/viewpoints.js';

const VIEWPOINT_ICONS = {
  overview: Compass,
  central: Landmark,
  platform: TrainFront,
  trainfollowing: Video,
  airport: Plane,
  network: Map,
};

export function CameraPanel({ activeId, onPick }) {
  return (
    <div className="panel cameras-panel">
      <div className="cameras-head">
        <Building2 size={13} style={{ color: 'var(--signal-cyan)' }} />
        Camera Viewpoints
        <span className="cameras-badge">Simulated · not CCTV</span>
      </div>
      <div className="cameras-grid scroll-thin">
        {VIEWPOINTS.map((vp) => {
          const Icon = VIEWPOINT_ICONS[vp.id] ?? Video;
          const active = vp.id === activeId;
          return (
            <button
              key={vp.id}
              className={`camera-tile${active ? ' active' : ''}`}
              onClick={() => onPick(vp)}
              title={vp.description}
            >
              <span className="camera-tile-icon">
                <Icon size={13} />
              </span>
              <span style={{ minWidth: 0 }}>
                <span className="camera-tile-title">
                  {vp.title}
                  {active && <Play size={9} style={{ color: 'var(--signal-cyan)' }} />}
                </span>
                <span className="camera-tile-desc" style={{ display: 'block' }}>
                  {vp.description}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function CameraToolbar({ cameraMode, onMode, onZoomIn, onZoomOut, onResetView }) {
  return (
    <>
      <div className="camera-toolbar" aria-label="Camera controls">
        <button className="iconbtn" onClick={onZoomIn} title="Zoom in" aria-label="Zoom in">
          <Plus size={15} />
        </button>
        <button className="iconbtn" onClick={onZoomOut} title="Zoom out" aria-label="Zoom out">
          <Minus size={15} />
        </button>
        <div className="toolbar-divider" />
        <button
          className={`iconbtn${cameraMode === 'perspective' ? ' active' : ''}`}
          onClick={() => onMode('perspective')}
          title="Perspective view"
          aria-label="Perspective view"
        >
          <Compass size={15} />
        </button>
        <button
          className={`iconbtn${cameraMode === 'top' ? ' active' : ''}`}
          onClick={() => onMode('top')}
          title="Top view"
          aria-label="Top view"
        >
          <Layers size={15} />
        </button>
        <button
          className={`iconbtn${cameraMode === 'follow' ? ' active' : ''}`}
          onClick={() => onMode('follow')}
          title="Follow a train"
          aria-label="Follow a train"
        >
          <Video size={15} />
        </button>
        <button
          className={`iconbtn${cameraMode === 'track' ? ' active' : ''}`}
          onClick={() => onMode('track')}
          title="Track-level view (at the selected station)"
          aria-label="Track-level view"
        >
          <TrainFront size={15} />
        </button>
        <div className="toolbar-divider" />
        <button className="iconbtn" onClick={onResetView} title="Reset camera" aria-label="Reset camera">
          <RotateCcw size={15} />
        </button>
      </div>
      <div className="mode-hint">
        <div style={{ display: 'flex', gap: 4, alignItems: 'center', justifyContent: 'flex-end' }}>
          <MousePointer2 size={9} /> Rotate with left drag
        </div>
        <div style={{ display: 'flex', gap: 4, alignItems: 'center', justifyContent: 'flex-end' }}>
          <Hand size={9} /> Pan with left drag
        </div>
      </div>
    </>
  );
}
