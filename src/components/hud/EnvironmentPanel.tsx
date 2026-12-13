"use client";

import { computeEnvironment, formatClock, WEATHER_PRESETS, type Weather } from "@/sim/environment";
import { useSimulationStore } from "@/store/useMetroStore";
import { Chip, Icon, Panel, PanelHeading } from "@/components/hud/ui";

const TIME_PRESETS = [
  { label: "Dawn", minutes: 6 * 60 },
  { label: "Noon", minutes: 12 * 60 + 30 },
  { label: "Dusk", minutes: 18 * 60 + 15 },
  { label: "Night", minutes: 22 * 60 },
] as const;

const SPEEDS = [1, 30, 120, 600] as const;

function weatherIcon(weather: Weather) {
  if (weather === "rain") return "rain" as const;
  if (weather === "storm") return "storm" as const;
  if (weather === "fog") return "fog" as const;
  return "sun" as const;
}

export function EnvironmentPanel({ className = "" }: { className?: string }) {
  const timeMinutes = useSimulationStore((state) => state.timeMinutes);
  const timeScale = useSimulationStore((state) => state.timeScale);
  const paused = useSimulationStore((state) => state.paused);
  const weather = useSimulationStore((state) => state.weather) as Weather;
  const setTimeMinutes = useSimulationStore((state) => state.setTimeMinutes);
  const setTimeScale = useSimulationStore((state) => state.setTimeScale);
  const setWeather = useSimulationStore((state) => state.setWeather);
  const togglePaused = useSimulationStore((state) => state.togglePaused);

  const env = computeEnvironment(timeMinutes, weather);
  const daylight = env.isNight ? "Night" : env.dayFactor > 0.55 ? "Daylight" : "Dusk / dawn";

  return (
    <Panel className={`p-3.5 ${className}`}>
      <PanelHeading
        title="Time & weather"
        hint="One clock drives the sun, sky, fog, rain and station lighting."
        action={<Chip tone={env.isNight ? "planned" : "info"}>{daylight}</Chip>}
      />

      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon name={env.isNight ? "moon" : "sun"} className="h-4 w-4 text-amber-300" />
          <span className="font-mono text-lg tabular-nums text-slate-50">{formatClock(timeMinutes)}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Chip tone="neutral">{timeScale}× time</Chip>
          <button
            type="button"
            onClick={togglePaused}
            aria-pressed={paused}
            className="icon-button h-8 w-8"
            aria-label={paused ? "Resume simulation" : "Pause simulation"}
          >
            <Icon name={paused ? "play" : "pause"} className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <label htmlFor="time-of-day" className="mt-2 block text-[10px] uppercase tracking-wider text-slate-500">
        Time of day
      </label>
      <input
        id="time-of-day"
        type="range"
        min={0}
        max={1439}
        step={1}
        value={Math.round(timeMinutes)}
        onChange={(event) => setTimeMinutes(Number(event.target.value))}
        className="mt-1 w-full accent-sky-400"
        aria-valuetext={formatClock(timeMinutes)}
      />
      <div className="mt-1 grid grid-cols-4 gap-1">
        {TIME_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => setTimeMinutes(preset.minutes)}
            className="rounded-md border border-slate-700/60 bg-slate-900/45 px-1 py-1 text-[10px] font-medium text-slate-300 transition hover:border-slate-500 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="mt-2">
        <p className="text-[10px] uppercase tracking-wider text-slate-500">Clock speed</p>
        <div className="mt-1 grid grid-cols-4 gap-1" role="group" aria-label="Simulation clock speed">
          {SPEEDS.map((speed) => (
            <button
              key={speed}
              type="button"
              onClick={() => setTimeScale(speed)}
              aria-pressed={timeScale === speed}
              className={`rounded-md border px-1 py-1 font-mono text-[10px] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                timeScale === speed
                  ? "border-sky-400/60 bg-sky-500/15 text-sky-100"
                  : "border-slate-700/60 bg-slate-900/45 text-slate-400 hover:border-slate-500"
              }`}
            >
              {speed}×
            </button>
          ))}
        </div>
      </div>

      <div className="mt-2">
        <p className="text-[10px] uppercase tracking-wider text-slate-500">Weather</p>
        <div className="mt-1 grid grid-cols-2 gap-1">
          {WEATHER_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => setWeather(preset.id)}
              aria-pressed={weather === preset.id}
              title={preset.description}
              className={`flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-[11px] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                weather === preset.id
                  ? "border-sky-400/60 bg-sky-500/15 text-sky-100"
                  : "border-slate-700/60 bg-slate-900/45 text-slate-300 hover:border-slate-500"
              }`}
            >
              <Icon name={weatherIcon(preset.id)} className="h-3.5 w-3.5" />
              <span className="truncate">{preset.label}</span>
            </button>
          ))}
        </div>
      </div>

      <p className="mt-2 text-[10px] leading-snug text-slate-500">
        Chennai is warm and humid year-round; the monsoon preset models northeast-monsoon rain.
        Fog density and cloud cover are simulation parameters, not a weather forecast.
      </p>
    </Panel>
  );
}
