import Header from './components/layout/Header'
import Sidebar from './components/layout/Sidebar'
import BottomControls from './components/layout/BottomControls'
import CameraDock from './components/layout/CameraDock'
import Scene from './components/three/Scene'
import NetworkMap from './components/dashboard/NetworkMap'
import PassengerView from './components/dashboard/PassengerView'
import CameraView from './components/dashboard/CameraView'
import Overview from './components/dashboard/Overview'
import Settings from './components/dashboard/Settings'
import StationInformation from './components/dashboard/StationInformation'
import LineInfoCard from './components/dashboard/LineInfoCard'
import { useStore } from './store/useStore'
import { useCityData } from './hooks/useCityData'

function CityStatus() {
  const { city, error } = useCityData()
  if (error) return <div className="absolute bottom-3 left-3 z-20 rounded border border-signal-red/30 bg-ink-900/90 px-2 py-1 text-[9px] text-signal-red">{error}</div>
  return (
    <div className="pointer-events-none absolute bottom-3 left-3 z-20 flex items-center gap-1.5 rounded-full border border-white/[0.07] bg-ink-900/80 px-2.5 py-1 text-[9px] text-mist-500 backdrop-blur">
      <span className={`h-1 w-1 rounded-full ${city ? 'bg-signal-green' : 'bg-signal-yellow pulse-dot'}`} />
      {city ? 'OSM city layers loaded' : 'Loading city layers…'}
    </div>
  )
}

function ExploreOverlay() {
  const stationId = useStore((s) => s.selectedStationId)
  return (
    <>
      <LineInfoCard />
      {stationId && (
        <div className="absolute bottom-3 right-3 z-20">
          <StationInformation />
        </div>
      )}
    </>
  )
}

export default function App() {
  const tab = useStore((s) => s.tab)
  const isCityTab = tab === 'overview' || tab === 'explore' || tab === 'cameras'

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-ink-950">
      <Header />
      <div className="flex min-h-0 flex-1">
        {isCityTab && <Sidebar />}
        <main className="relative flex min-w-0 flex-1 flex-col">
          <div className="relative min-h-0 flex-1 overflow-hidden">
            {tab === 'map' ? (
              <NetworkMap />
            ) : tab === 'passenger' ? (
              <PassengerView />
            ) : (
              <>
                <Scene />
                <CameraDock />
                {tab === 'overview' && <Overview />}
                {tab === 'explore' && <ExploreOverlay />}
                {tab === 'cameras' && <CameraView />}
                <CityStatus />
              </>
            )}
            <Settings />
          </div>
          {isCityTab && <BottomControls />}
        </main>
      </div>
    </div>
  )
}
