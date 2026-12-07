import { Canvas } from '@react-three/fiber'
import { Suspense } from 'react'
import TrainInterior from '../three/TrainInterior'
import { useStore } from '../../store/useStore'
import { lineById, lines } from '../../data/network'
import { Armchair, Footprints, MousePointer2, Sun, Moon, Users } from 'lucide-react'

export default function PassengerView() {
  const quality = useStore((s) => s.quality)
  const selectedLineId = useStore((s) => s.selectedLineId)
  const selectLine = useStore((s) => s.selectLine)
  const timeMode = useStore((s) => s.timeMode)
  const setTimeMode = useStore((s) => s.setTimeMode)
  const line = selectedLineId !== 'all' ? lineById.get(selectedLineId) : lineById.get('blue')

  return (
    <div className="relative h-full w-full overflow-hidden bg-ink-950">
      <Canvas
        dpr={quality === 'low' ? 1 : [1, 1.75]}
        shadows={false}
        gl={{ antialias: true }}
        camera={{ position: [0.9, 1.55, 6.4], fov: 58, near: 0.05, far: 60 }}
        className="!absolute inset-0"
      >
        <Suspense fallback={null}>
          <TrainInterior />
        </Suspense>
      </Canvas>

      {/* top-left intro */}
      <div className="pointer-events-none absolute left-3 top-3 z-10 max-w-[320px]">
        <div className="panel pointer-events-auto p-3">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-signal-blue/15 text-signal-cyan">
              <Users size={13} />
            </span>
            <div>
              <div className="font-display text-[13px] font-semibold text-mist-100">Passenger Experience</div>
              <div className="text-[9.5px] uppercase tracking-wider text-mist-500">3D train interior · simulated</div>
            </div>
          </div>
          <p className="mt-2 text-[10.5px] leading-relaxed text-mist-400">
            Step inside a Chennai Metro coach. Seated and standing passengers, grab handles, doors and platform
            lighting are simulated. Drag to look around, scroll to move.
          </p>
          <div className="mt-2 flex flex-wrap gap-1">
            <span className="chip"><Armchair size={9} /> Longitudinal seating</span>
            <span className="chip"><Footprints size={9} /> {quality === 'low' ? 7 : quality === 'medium' ? 11 : 15} passengers</span>
            <span className="chip"><MousePointer2 size={9} /> Drag to look</span>
          </div>
        </div>
      </div>

      {/* line selector */}
      <div className="absolute right-3 top-3 z-10">
        <div className="panel p-1.5">
          <div className="mb-1 px-1 text-[9px] font-semibold uppercase tracking-wider text-mist-500">Interior livery</div>
          <div className="flex gap-1">
            {lines.map((l) => (
              <button
                key={l.id}
                onClick={() => selectLine(l.id)}
                title={l.name}
                className={`h-6 w-6 rounded-md border transition-transform ${
                  line?.id === l.id ? 'scale-105 border-white/60' : 'border-white/10 hover:scale-105'
                }`}
                style={{ background: `${l.color}33` }}
              >
                <span className="mx-auto block h-2 w-2 rounded-full" style={{ background: l.color }} />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* bottom hints */}
      <div className="absolute inset-x-0 bottom-3 z-10 flex items-center justify-center gap-2">
        <div className="panel flex items-center gap-3 px-3 py-1.5 text-[10px] text-mist-400">
          <span className="flex items-center gap-1"><MousePointer2 size={10} /> Drag · orbit</span>
          <span className="h-3 w-px bg-white/10" />
          <span>Scroll · move through coach</span>
          <span className="h-3 w-px bg-white/10" />
          <button onClick={() => setTimeMode(timeMode === 'night' ? 'day' : 'night')} className="flex items-center gap-1 hover:text-mist-100">
            {timeMode === 'night' ? <Moon size={10} /> : <Sun size={10} />} {timeMode === 'night' ? 'Night lighting' : 'Day lighting'}
          </button>
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-3 right-3 z-10 text-[8.5px] text-mist-600">
        Simulated interior · not live footage · low-poly passenger models
      </div>
    </div>
  )
}
