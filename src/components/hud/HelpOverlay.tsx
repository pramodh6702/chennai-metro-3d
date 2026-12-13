"use client";

import { useEffect, useRef } from "react";
import { CAMERA_MODES } from "@/sim/camera";
import { Icon } from "@/components/hud/ui";

const SHORTCUTS: { keys: string; action: string }[] = [
  { keys: "1 / 2 / 3 / 4", action: "Aerial, driver cab, passenger, walk" },
  { keys: "Space", action: "Pause or resume the simulation" },
  { keys: "[ / ]", action: "Slower / faster simulation clock" },
  { keys: "N", action: "Next train service on the focused line" },
  { keys: "M", action: "Open or close the network map" },
  { keys: "W A S D", action: "Walk around the selected platform" },
  { keys: "Arrow keys", action: "Look around while walking" },
  { keys: "Shift", action: "Sprint while walking" },
  { keys: "Drag mouse", action: "Orbit (aerial) or look (walk)" },
  { keys: "?", action: "Open or close this panel" },
];

export function HelpOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-3 backdrop-blur-sm sm:items-center"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-title"
        className="panel glass-scroll max-h-[88dvh] w-full max-w-2xl overflow-y-auto p-4 sm:p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="help-title" className="text-lg font-semibold text-slate-50">
              Controls &amp; data notes
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              A simulation of the five-corridor Chennai Metro network, built from published station
              data.
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="icon-button"
            aria-label="Close controls and data notes"
          >
            <Icon name="close" />
          </button>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <section>
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
              Keyboard
            </h3>
            <dl className="mt-2 space-y-1.5">
              {SHORTCUTS.map((shortcut) => (
                <div key={shortcut.keys} className="flex items-baseline justify-between gap-3 text-xs">
                  <dt className="shrink-0 rounded border border-slate-700/70 bg-slate-900/70 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                    {shortcut.keys}
                  </dt>
                  <dd className="text-right text-slate-400">{shortcut.action}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section>
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
              Camera modes
            </h3>
            <ul className="mt-2 space-y-2">
              {CAMERA_MODES.map((mode) => (
                <li key={mode.id} className="flex gap-2 text-xs">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded bg-slate-800 font-mono text-[10px] text-sky-300">
                    {mode.key}
                  </span>
                  <span>
                    <span className="font-semibold text-slate-200">{mode.label}</span>
                    <span className="block text-slate-400">{mode.description}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="mt-4 rounded-lg border border-slate-700/60 bg-slate-900/50 p-3 text-[11px] leading-relaxed text-slate-400">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-300">
            What is simulated
          </h3>
          <ul className="mt-1.5 list-disc space-y-1 pl-4">
            <li>
              Five corridors with published station order: Blue and Green are in passenger service,
              Yellow is open between Poonamallee Bypass and Vadapalani, and Purple and Red are shown
              as under construction.
            </li>
            <li>
              Six three-car trains (one per direction on each open corridor) with acceleration,
              cruising, braking, exact platform stops, door cycles and terminus turnbacks.
            </li>
            <li>
              Day/night cycle, monsoon rain, storm lightning, fog and a deterministic 900 m city tile
              generator; city geometry is illustrative rather than surveyed.
            </li>
            <li>
              Fares, tickets and QR codes are simulated for demonstration and are not valid for
              travel. Aerial, cab, passenger and walking cameras are provided for exploration.
            </li>
          </ul>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-slate-500">
          <a
            className="underline decoration-slate-600 underline-offset-2 hover:text-slate-300"
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
          >
            Map data © OpenStreetMap contributors (ODbL)
          </a>
          <a
            className="underline decoration-slate-600 underline-offset-2 hover:text-slate-300"
            href="https://en.wikipedia.org/wiki/Chennai_Metro"
            target="_blank"
            rel="noreferrer"
          >
            Station data from Wikipedia / CMRL (CC BY-SA)
          </a>
          <span>Simulation, not an official CMRL product.</span>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full rounded-lg bg-sky-500 px-3 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
        >
          Back to the simulator
        </button>
      </div>
    </div>
  );
}
