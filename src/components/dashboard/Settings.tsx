import { Check, Info, Moon, Sun, X } from 'lucide-react'
import { useStore, type Quality } from '../../store/useStore'

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!value)} className="flex w-full items-center justify-between py-1.5 text-left">
      <span className="text-[11px] text-mist-300">{label}</span>
      <span className={`relative h-[15px] w-[26px] rounded-full transition-colors ${value ? 'bg-signal-blue' : 'bg-white/10'}`}>
        <span
          className={`absolute top-[2px] h-[11px] w-[11px] rounded-full bg-white transition-all ${value ? 'left-[13px]' : 'left-[2px]'}`}
        />
      </span>
    </button>
  )
}

export default function Settings() {
  const open = useStore((s) => s.settingsOpen)
  const toggle = useStore((s) => s.toggleSettings)
  const quality = useStore((s) => s.quality)
  const setQuality = useStore((s) => s.setQuality)
  const showLabels = useStore((s) => s.showLabels)
  const setShowLabels = useStore((s) => s.setShowLabels)
  const showCity = useStore((s) => s.showCity)
  const setShowCity = useStore((s) => s.setShowCity)
  const xray = useStore((s) => s.xray)
  const setXray = useStore((s) => s.setXray)
  const timeMode = useStore((s) => s.timeMode)
  const setTimeMode = useStore((s) => s.setTimeMode)
  const hour = useStore((s) => s.hourOfDay)
  const setHour = useStore((s) => s.setHour)

  if (!open) return null
  return (
    <div className="fade-in absolute right-3 top-3 z-40 w-[264px]">
      <div className="panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/[0.06] px-3 py-2">
          <span className="font-display text-[12px] font-semibold text-mist-100">Display & Graphics</span>
          <button onClick={toggle} className="text-mist-500 hover:text-mist-100"><X size={13} /></button>
        </div>
        <div className="p-3">
          <div className="eyebrow mb-1.5">Graphics quality</div>
          <div className="grid grid-cols-3 gap-1">
            {(['low', 'medium', 'high'] as Quality[]).map((q) => (
              <button
                key={q}
                onClick={() => setQuality(q)}
                className={`flex items-center justify-center gap-1 rounded-md border py-1.5 text-[10.5px] capitalize transition-colors ${
                  quality === q
                    ? 'border-signal-blue/50 bg-signal-blue/15 text-signal-cyan'
                    : 'border-white/[0.07] text-mist-400 hover:bg-white/[0.04]'
                }`}
              >
                {quality === q && <Check size={9} />}
                {q}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[9px] leading-snug text-mist-500">
            Controls resolution, shadows and city detail density. Low targets integrated graphics.
          </p>

          <div className="my-2 h-px bg-white/[0.06]" />
          <Toggle label="Station labels" value={showLabels} onChange={setShowLabels} />
          <Toggle label="Procedural city" value={showCity} onChange={setShowCity} />
          <Toggle label="X-ray ground" value={xray} onChange={setXray} />

          <div className="my-2 h-px bg-white/[0.06]" />
          <div className="eyebrow mb-1.5">Environment</div>
          <div className="flex gap-1">
            <button
              onClick={() => setTimeMode('day')}
              className={`flex flex-1 items-center justify-center gap-1 rounded-md border py-1.5 text-[10.5px] ${timeMode === 'day' ? 'border-signal-yellow/40 bg-signal-yellow/10 text-signal-yellow' : 'border-white/[0.07] text-mist-400'}`}
            >
              <Sun size={10} /> Day
            </button>
            <button
              onClick={() => setTimeMode('night')}
              className={`flex flex-1 items-center justify-center gap-1 rounded-md border py-1.5 text-[10.5px] ${timeMode === 'night' ? 'border-signal-blue/40 bg-signal-blue/10 text-signal-cyan' : 'border-white/[0.07] text-mist-400'}`}
            >
              <Moon size={10} /> Night
            </button>
          </div>
          <input
            type="range"
            min={0}
            max={23.99}
            step={0.05}
            value={hour}
            onChange={(e) => setHour(parseFloat(e.target.value))}
            className="slider mt-2.5 w-full"
            style={{ '--fill': `${(hour / 24) * 100}%` } as React.CSSProperties}
          />
          <div className="mt-1 flex justify-between text-[8.5px] text-mist-500">
            <span>00:00</span><span>{Math.floor(hour).toString().padStart(2, '0')}:{Math.floor((hour % 1) * 60).toString().padStart(2, '0')}</span><span>24:00</span>
          </div>

          <div className="my-2 h-px bg-white/[0.06]" />
          <div className="flex items-start gap-1.5 text-[9px] leading-snug text-mist-500">
            <Info size={10} className="mt-0.5 shrink-0" />
            <span>
              Data: OpenStreetMap (ODbL) + Wikipedia (CC BY-SA 4.0). Under-construction station locations may be
              approximate and are labelled. Not affiliated with CMRL.
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
