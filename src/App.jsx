import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  PanelLeftOpen,
  PanelLeftClose,
  Route,
  Compass,
  Armchair,
  MousePointer2,
  Hand,
  Sun,
  Moon,
} from 'lucide-react';
import Header from './components/Header.jsx';
import NetworkPanel from './components/NetworkPanel.jsx';
import JourneyPlanner from './components/JourneyPlanner.jsx';
import StationDetail from './components/StationDetail.jsx';
import Timeline from './components/Timeline.jsx';
import SettingsPanel from './components/SettingsPanel.jsx';
import { CameraPanel, CameraToolbar } from './components/CameraViews.jsx';
import MapView from './components/MapView.jsx';
import { StatsRow, LineStatusPanel, SimulatedDepartures } from './components/OverviewDashboard.jsx';
import MetroCanvas from './three/MetroCanvas.jsx';
import SimulatorPanel from './components/SimulatorPanel.jsx';
import WalkHud from './components/WalkHud.jsx';
import { LINES, STATION_BY_ID, ROUTES, findJourney } from './lib/metro.js';
import sound from './lib/sound.js';

const ALL_VISIBLE = Object.fromEntries(LINES.map((l) => [l.id, true]));

export default function App() {
  const [tab, setTab] = useState('explore');
  const [selectedStationId, setSelectedStationId] = useState('central');
  const [visibleLines, setVisibleLines] = useState(ALL_VISIBLE);
  const [networkOpen, setNetworkOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [hour, setHour] = useState(20.5);

  const [cameraMode, setCameraMode] = useState('perspective');
  const [viewpointId, setViewpointId] = useState('overview');
  const [camCommand, setCamCommand] = useState(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const [showCity, setShowCity] = useState(true);
  const [quality, setQuality] = useState('high');

  const [journeyOpen, setJourneyOpen] = useState(false);
  const [journeyFrom, setJourneyFrom] = useState(null);
  const [journeyTo, setJourneyTo] = useState(null);

  // Simulator (Phase 5): route journey with a controllable train.
  const [simConfig, setSimConfig] = useState({
    routeId: 'line-4-poonamallee-vadapalani',
    fromId: 'poonamallee-bypass',
    toId: 'vadapalani',
    nonce: 0,
  });
  const [simState, setSimState] = useState(null);
  const [simCamera, setSimCamera] = useState('cinematic');
  const handleSimState = useCallback((s) => setSimState(s), []);
  const setSimJourney = useCallback((routeId, fromId, toId) => {
    setSimConfig({ routeId, fromId, toId, nonce: Date.now() });
  }, []);

  // Environment + sound (Phase 7).
  const [weather, setWeather] = useState('clear');
  const [soundOn, setSoundOn] = useState(false);
  const [soundVolume, setSoundVolume] = useState(0.8);
  const [tamilAnnouncements, setTamilAnnouncements] = useState(true);
  useEffect(() => {
    sound.setEnabled(soundOn, soundVolume, tamilAnnouncements);
  }, [soundOn, soundVolume, tamilAnnouncements]);

  // Walk mode (Phase 6) + ticketing.
  const [walkStationId, setWalkStationId] = useState('vadapalani');
  const [walkDestinationId, setWalkDestinationId] = useState('central');
  const [walkZone, setWalkZone] = useState('street');
  const [ticketBought, setTicketBought] = useState(false);
  const [gatePassed, setGatePassed] = useState(false);
  const handleWalkZone = useCallback((z) => setWalkZone((prev) => (prev === z ? prev : z)), []);
  const handleWalkStationChange = useCallback((id) => {
    setWalkStationId(id);
    setTicketBought(false);
    setGatePassed(false);
  }, []);
  const handleBoardWalkTrain = useCallback(() => {
    const routesWithStation = ROUTES.filter((r) => r.stationIds.includes(walkStationId));
    const route =
      routesWithStation.find(
        (r) => r.stationIds.includes(walkDestinationId) && r.status === 'open',
      ) ||
      routesWithStation.find((r) => r.stationIds.includes(walkDestinationId)) ||
      routesWithStation.find((r) => r.id === simConfig.routeId) ||
      routesWithStation.find((r) => r.status === 'open') ||
      routesWithStation[0];
    if (!route) return;
    const dest = route.stationIds.includes(walkDestinationId)
      ? walkDestinationId
      : route.stationIds[route.stationIds.length - 1] === walkStationId
        ? route.stationIds[0]
        : route.stationIds[route.stationIds.length - 1];
    setSimJourney(route.id, walkStationId, dest);
    setSimCamera('passenger');
    setTab('simulator');
  }, [walkStationId, walkDestinationId, simConfig.routeId, setSimJourney]);

  const journey = useMemo(() => {
    if (!journeyFrom || !journeyTo || journeyFrom === journeyTo) return null;
    // Pass-through stations (Line 4 Arcot Road at opening) cannot be
    // origin/destination — the planner shows an explanation instead.
    if (
      STATION_BY_ID.get(journeyFrom)?.service === 'pass' ||
      STATION_BY_ID.get(journeyTo)?.service === 'pass'
    ) {
      return null;
    }
    return findJourney(journeyFrom, journeyTo);
  }, [journeyFrom, journeyTo]);

  const selectedStation = selectedStationId ? STATION_BY_ID.get(selectedStationId) : null;

  const sendCommand = useCallback((cmd) => {
    setCamCommand({ ...cmd, nonce: Date.now() + Math.random() });
  }, []);

  const handleSelectStation = useCallback(
    (id, fly = false) => {
      setSelectedStationId(id);
      if (fly) sendCommand({ kind: 'flyStation', stationId: id });
    },
    [sendCommand],
  );

  const handleToggleLine = useCallback((lineId) => {
    setVisibleLines((prev) => ({ ...prev, [lineId]: !(prev[lineId] !== false) }));
  }, []);

  const handleSoloLine = useCallback((lineId) => {
    if (!lineId) {
      setVisibleLines(ALL_VISIBLE);
    } else {
      setVisibleLines(Object.fromEntries(LINES.map((l) => [l.id, l.id === lineId])));
    }
  }, []);

  const handleResetTimeline = useCallback(() => {
    setHour(20.5);
    setSpeed(1);
    setPlaying(true);
  }, []);

  const handleCameraMode = useCallback(
    (mode) => {
      setCameraMode(mode);
      sendCommand({ kind: 'mode', mode });
    },
    [sendCommand],
  );

  const handlePickViewpoint = useCallback(
    (vp) => {
      setViewpointId(vp.id);
      if (vp.preset === 'follow') setCameraMode('follow');
      else if (vp.preset === 'top') setCameraMode('top');
      else if (vp.preset === 'platform') setCameraMode('track');
      else setCameraMode('perspective');
      sendCommand({ kind: 'viewpoint', viewpointId: vp.id });
    },
    [sendCommand],
  );

  const handlePlanFrom = useCallback(
    (id) => {
      setJourneyFrom(id);
      setJourneyOpen(true);
      if (tab !== 'overview') {
        // Keep the user on the 3D view; the planner opens beside the network panel.
      }
    },
    [tab],
  );

  const clearJourney = useCallback(() => {
    setJourneyFrom(null);
    setJourneyTo(null);
  }, []);

  const isPassenger = tab === 'passenger';
  const isMap = tab === 'map';
  const isDayHour = hour >= 6 && hour < 18.5;

  return (
    <div className="app-shell">
      <Header
        tab={tab}
        setTab={setTab}
        settingsOpen={settingsOpen}
        onToggleSettings={() => setSettingsOpen((v) => !v)}
      />

      <div className="workspace">
        {tab === 'explore' && (
          <div className="slim-rail">
            <button
              className={`iconbtn rail-btn${networkOpen ? ' active' : ''}`}
              onClick={() => setNetworkOpen((v) => !v)}
              title={networkOpen ? 'Hide network panel' : 'Open network panel'}
              aria-label={networkOpen ? 'Hide network panel' : 'Open network panel'}
            >
              {networkOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
            </button>
            <button
              className={`iconbtn rail-btn${journeyOpen ? ' active' : ''}`}
              onClick={() => setJourneyOpen((v) => !v)}
              title="Journey planner"
              aria-label="Journey planner"
            >
              <Route size={16} />
            </button>
            <div className="rail-divider" />
            <button
              className="iconbtn rail-btn"
              onClick={() => {
                handleCameraMode('perspective');
              }}
              title="Reset to perspective view"
              aria-label="Reset to perspective view"
            >
              <Compass size={16} />
            </button>
            <button
              className="iconbtn rail-btn"
              onClick={() => setTab('passenger')}
              title="Passenger experience"
              aria-label="Passenger experience"
            >
              <Armchair size={16} />
            </button>
          </div>
        )}

        {tab === 'explore' && (
          <NetworkPanel
            open={networkOpen}
            onClose={() => setNetworkOpen(false)}
            query={searchQuery}
            setQuery={setSearchQuery}
            visibleLines={visibleLines}
            onToggleLine={handleToggleLine}
            onSoloLine={handleSoloLine}
            selectedStationId={selectedStationId}
            onSelectStation={handleSelectStation}
            journeyFrom={journeyFrom ? STATION_BY_ID.get(journeyFrom) : null}
          />
        )}

        <main className="stage">
          <div className="stage-canvas-wrap">
            {isMap ? (
              <MapView
                visibleLines={visibleLines}
                selectedStationId={selectedStationId}
                onSelectStation={(id) => handleSelectStation(id, false)}
                journey={journey}
              />
            ) : (
              <>
                <MetroCanvas
                  tab={tab}
                  visibleLines={visibleLines}
                  selectedStationId={selectedStationId}
                  onSelectStation={(id) => handleSelectStation(id, false)}
                  playing={playing}
                  speed={speed}
                  hour={hour}
                  cameraMode={cameraMode}
                  camCommand={camCommand}
                  showLabels={showLabels}
                  showCity={showCity}
                  quality={quality}
                  journey={journey}
                  simConfig={simConfig}
                  simCamera={simCamera}
                  weather={weather}
                  soundOn={soundOn}
                  walkStationId={walkStationId}
                  walkGatePassed={gatePassed}
                  onSimState={handleSimState}
                  onWalkZone={handleWalkZone}
                />

                {settingsOpen && (
                  <SettingsPanel
                    onClose={() => setSettingsOpen(false)}
                    quality={quality}
                    onQualityChange={setQuality}
                    showLabels={showLabels}
                    onShowLabelsChange={setShowLabels}
                    showCity={showCity}
                    onShowCityChange={setShowCity}
                    hour={hour}
                    onHourChange={setHour}
                    weather={weather}
                    onWeatherChange={setWeather}
                    soundOn={soundOn}
                    onSoundOnChange={setSoundOn}
                    soundVolume={soundVolume}
                    onSoundVolumeChange={setSoundVolume}
                    tamilAnnouncements={tamilAnnouncements}
                    onTamilAnnouncementsChange={setTamilAnnouncements}
                  />
                )}

                {tab === 'overview' && (
                  <div className="overview-overlay scroll-thin">
                    <StatsRow />
                    <div className="overview-grid">
                      <div className="overview-col">
                        <JourneyPlanner
                          staticLayout
                          fromId={journeyFrom}
                          toId={journeyTo}
                          onFromChange={setJourneyFrom}
                          onToChange={setJourneyTo}
                          journey={journey}
                          onClear={clearJourney}
                        />
                      </div>
                      <div className="overview-col">
                        <LineStatusPanel
                          onSelectLine={(lineId) => handleSoloLine(lineId)}
                        />
                        <SimulatedDepartures hour={hour} />
                      </div>
                      <div className="overview-col">
                        <StationDetail
                          staticLayout
                          station={selectedStation}
                          onClose={() => setSelectedStationId(null)}
                          onFly={(id) => sendCommand({ kind: 'flyStation', stationId: id })}
                          onPlatform={(id) => {
                            setCameraMode('track');
                            sendCommand({ kind: 'platform', stationId: id });
                          }}
                          onPlanFrom={handlePlanFrom}
                          onSelectStation={(id) => handleSelectStation(id, false)}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {tab === 'explore' && journeyOpen && (
                  <div
                    className="scroll-thin"
                    style={{ position: 'absolute', left: 12, top: 12, zIndex: 16, maxHeight: 'calc(100% - 24px)', overflowY: 'auto' }}
                  >
                    <JourneyPlanner
                      fromId={journeyFrom}
                      toId={journeyTo}
                      onFromChange={setJourneyFrom}
                      onToChange={setJourneyTo}
                      journey={journey}
                      onClear={clearJourney}
                    />
                  </div>
                )}

                {tab === 'explore' && selectedStation && !journeyOpen && (
                  <StationDetail
                    station={selectedStation}
                    onClose={() => setSelectedStationId(null)}
                    onFly={(id) => sendCommand({ kind: 'flyStation', stationId: id })}
                    onPlatform={(id) => {
                      setCameraMode('track');
                      sendCommand({ kind: 'platform', stationId: id });
                    }}
                    onPlanFrom={handlePlanFrom}
                    onSelectStation={(id) => handleSelectStation(id, false)}
                  />
                )}

                {tab === 'cameras' && (
                  <CameraPanel activeId={viewpointId} onPick={handlePickViewpoint} />
                )}

                {tab === 'simulator' && (
                  <SimulatorPanel
                    routeId={simConfig.routeId}
                    onRouteChange={(routeId) => {
                      const r = ROUTES.find((x) => x.id === routeId);
                      if (r) setSimJourney(routeId, r.stationIds[0], r.stationIds[r.stationIds.length - 1]);
                    }}
                    fromId={simConfig.fromId}
                    toId={simConfig.toId}
                    onFromChange={(id) => id && setSimJourney(simConfig.routeId, id, simConfig.toId)}
                    onToChange={(id) => id && setSimJourney(simConfig.routeId, simConfig.fromId, id)}
                    onSwap={() => setSimJourney(simConfig.routeId, simConfig.toId, simConfig.fromId)}
                    playing={playing}
                    onTogglePlaying={() => setPlaying((v) => !v)}
                    speed={speed}
                    onSpeedChange={setSpeed}
                    simCamera={simCamera}
                    onSimCameraChange={setSimCamera}
                    simState={simState}
                    onRestart={() =>
                      setSimConfig((c) => ({ ...c, nonce: Date.now() }))
                    }
                  />
                )}

                {tab === 'walk' && (
                  <WalkHud
                    station={STATION_BY_ID.get(walkStationId)}
                    destinationId={walkDestinationId}
                    onDestinationChange={setWalkDestinationId}
                    walkStationId={walkStationId}
                    onWalkStationChange={handleWalkStationChange}
                    zone={walkZone}
                    ticketBought={ticketBought}
                    gatePassed={gatePassed}
                    onBuyTicket={() => {
                      setTicketBought(true);
                      sound.beep(990, 0.12);
                    }}
                    onScanGate={() => {
                      setGatePassed(true);
                      sound.gateBeep();
                    }}
                    onBoard={handleBoardWalkTrain}
                  />
                )}

                {isPassenger && (
                  <>
                    <div className="panel passenger-panel">
                      <div className="passenger-head">
                        <span className="passenger-icon">
                          <Armchair size={13} />
                        </span>
                        <div>
                          <div className="passenger-title">Passenger Experience</div>
                          <div className="passenger-sub">3D train interior · simulated</div>
                        </div>
                      </div>
                      <p className="passenger-copy">
                        Step inside a Chennai Metro coach. Seated and standing passengers, grab handles, doors
                        and platform lighting are simulated. Drag to look around, scroll to move.
                      </p>
                      <div className="passenger-chips">
                        <span className="chip">Longitudinal seating</span>
                        <span className="chip">Grab rails &amp; straps</span>
                        <span className="chip">Low-poly passengers</span>
                      </div>
                    </div>

                    <div className="passenger-bottom">
                      <div className="panel passenger-hintbar">
                        <span style={{ display: 'inline-flex', gap: 5, alignItems: 'center' }}>
                          <MousePointer2 size={11} /> Drag · orbit
                        </span>
                        <span style={{ width: 1, height: 12, background: 'var(--border)' }} />
                        <span>Scroll · move through coach</span>
                        <span style={{ width: 1, height: 12, background: 'var(--border)' }} />
                        <button className="btn" onClick={() => setHour(isDayHour ? 20.5 : 10.5)}>
                          {isDayHour ? <Moon size={11} /> : <Sun size={11} />}
                          {isDayHour ? 'Night lighting' : 'Day lighting'}
                        </button>
                      </div>
                    </div>
                    <div className="sim-disclaimer">
                      Simulated interior · not live footage · low-poly passenger models
                    </div>
                  </>
                )}

                {!isPassenger && tab !== 'simulator' && tab !== 'walk' && (
                  <CameraToolbar
                    cameraMode={cameraMode}
                    onMode={handleCameraMode}
                    onZoomIn={() => sendCommand({ kind: 'zoomIn' })}
                    onZoomOut={() => sendCommand({ kind: 'zoomOut' })}
                    onResetView={() => {
                      setCameraMode('perspective');
                      setViewpointId('overview');
                      sendCommand({ kind: 'resetView' });
                    }}
                  />
                )}
              </>
            )}
          </div>

          {!isMap && !isPassenger && tab !== 'simulator' && tab !== 'walk' && (
            <Timeline
              playing={playing}
              onTogglePlaying={() => setPlaying((v) => !v)}
              speed={speed}
              onSpeedChange={setSpeed}
              hour={hour}
              onHourChange={setHour}
              onReset={handleResetTimeline}
            />
          )}
        </main>
      </div>
    </div>
  );
}
