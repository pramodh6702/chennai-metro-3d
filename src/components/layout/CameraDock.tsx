import { Compass, Hand, Maximize2, Minus, Plus, RotateCcw, TrainFront, Move3d, Map } from 'lucide-react'
import { useStore } from '../../store/useStore'

function DockButton({
  title,
  active,
  onClick,
  children,
}: {
  title: string
  active?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      title={title}
      onClick={onClick}
      className={`flex h-8 w-8 items-center justify-center rounded-md transition-all ${
        active
          ? 'bg-signal-blue/20 text-signal-cyan shadow-[inset_0_0_0_1px_rgba(59,130,246,0.4)]'
          : 'text-mist-300 hover:bg-white/[0.07] hover:text-mist-100'
      }`}
    >
      {children}
    </button>
  )
}

export default function CameraDock() {
  const requestCamera = useStore((s) => s.requestCamera)
  const interactionMode = useStore((s) => s.interactionMode)
  const setInteractionMode = useStore((s) => s.setInteractionMode)
  const cameraMode = useStore((s) => s.cameraMode)
  const setCameraMode = useStore((s) => s.setCameraMode)
  const setFollowTrain = useStore((s) => s.setFollowTrain)

  return (
    <div className="pointer-events-auto absolute right-3 top-3 z-20 flex flex-col gap-1 rounded-lg border border-white/[0.07] bg-ink-900/80 p-1 shadow-panel backdrop-blur-xl">
      <DockButton title="Zoom in" onClick={() => requestCamera('zoomIn')}>
        <Plus size={15} />
      </DockButton>
      <DockButton title="Zoom out" onClick={() => requestCamera('zoomOut')}>
        <Minus size={15} />
      </DockButton>
      <div className="mx-auto my-0.5 h-px w-5 bg-white/[0.08]" />
      <DockButton
        title="Rotate with left drag"
        active={interactionMode === 'rotate'}
        onClick={() => setInteractionMode('rotate')}
      >
        <RotateCcw size={14} />
      </DockButton>
      <DockButton
        title="Pan with left drag"
        active={interactionMode === 'pan'}
        onClick={() => setInteractionMode('pan')}
      >
        <Hand size={14} />
      </DockButton>
      <div className="mx-auto my-0.5 h-px w-5 bg-white/[0.08]" />
      <DockButton title="Top view" active={cameraMode === 'top'} onClick={() => requestCamera('top')}>
        <Map size={15} />
      </DockButton>
      <DockButton
        title="Perspective view"
        active={cameraMode === 'perspective'}
        onClick={() => requestCamera('perspective')}
      >
        <Compass size={15} />
      </DockButton>
      <DockButton
        title="Follow a train"
        active={cameraMode === 'follow'}
        onClick={() => {
          if (cameraMode === 'follow') {
            setCameraMode('orbit')
            setFollowTrain(null)
          } else {
            requestCamera('follow')
          }
        }}
      >
        <TrainFront size={14} />
      </DockButton>
      <DockButton
        title="Track-level view"
        active={cameraMode === 'track'}
        onClick={() => requestCamera('track')}
      >
        <Move3d size={14} />
      </DockButton>
      <div className="mx-auto my-0.5 h-px w-5 bg-white/[0.08]" />
      <DockButton title="Reset camera" onClick={() => requestCamera('reset')}>
        <Maximize2 size={14} />
      </DockButton>
    </div>
  )
}
