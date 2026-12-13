"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { CameraBar } from "@/components/hud/CameraBar";
import { EnvironmentPanel } from "@/components/hud/EnvironmentPanel";
import { HelpOverlay } from "@/components/hud/HelpOverlay";
import { MobileDock, type MobileTab } from "@/components/hud/MobileDock";
import { NetworkMapOverlay } from "@/components/hud/NetworkMapOverlay";
import { NetworkPanel } from "@/components/hud/NetworkPanel";
import { TicketPanel } from "@/components/hud/TicketPanel";
import { TopBar } from "@/components/hud/TopBar";
import { TrainPanel } from "@/components/hud/TrainPanel";
import { Icon } from "@/components/hud/ui";
import { useMetroStore, useSimulationStore } from "@/store/useMetroStore";

const MetroCanvas = dynamic(
  () => import("@/components/MetroCanvas").then((module) => module.MetroCanvas),
  {
    ssr: false,
    loading: () => <SceneFallback />,
  },
);

const TIME_SCALES = [1, 30, 120, 600];

function SceneFallback() {
  return (
    <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_60%_30%,#12263a,#050a14_60%)]">
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="h-9 w-9 animate-spin rounded-full border-2 border-sky-400/30 border-t-sky-400" />
        <p className="text-sm font-medium text-slate-200">Building the 3D city…</p>
        <p className="max-w-xs text-[11px] text-slate-500">
          Five corridors, 900 m city tiles and six three-car trains are being prepared.
        </p>
      </div>
    </div>
  );
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.tagName === "INPUT" ||
    target.tagName === "SELECT" ||
    target.tagName === "TEXTAREA" ||
    target.isContentEditable
  );
}

const MOBILE_TITLES: Record<MobileTab, string> = {
  camera: "Camera",
  network: "Network",
  train: "Train service",
  ticket: "Ticket & gate",
  env: "Time & weather",
};

export function SimulatorApp() {
  const [helpOpen, setHelpOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileTab | null>(null);
  const mode = useMetroStore((state) => state.mode);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return;

      if (event.key === "?") {
        event.preventDefault();
        setHelpOpen((value) => !value);
        return;
      }
      if (event.key === "Escape") {
        setHelpOpen(false);
        setMapOpen(false);
        setMobileTab(null);
        return;
      }
      if (helpOpen) return;

      if (event.key.toLowerCase() === "m") {
        event.preventDefault();
        setMapOpen((value) => !value);
        return;
      }

      if (["1", "2", "3", "4"].includes(event.key)) {
        const mode = (["aerial", "driver", "passenger", "walk"] as const)[Number(event.key) - 1];
        if (mode) {
          useMetroStore.getState().setMode(mode);
          setMobileTab(null);
          event.preventDefault();
        }
        return;
      }
      if (event.code === "Space") {
        event.preventDefault();
        useSimulationStore.getState().togglePaused();
        return;
      }
      if (event.key === "[" || event.key === "]") {
        const simulation = useSimulationStore.getState();
        const index = TIME_SCALES.indexOf(simulation.timeScale);
        const nextIndex = Math.max(
          0,
          Math.min(TIME_SCALES.length - 1, (index < 0 ? 1 : index) + (event.key === "]" ? 1 : -1)),
        );
        simulation.setTimeScale(TIME_SCALES[nextIndex] as number);
        event.preventDefault();
        return;
      }
      if (event.key.toLowerCase() === "n") {
        const state = useMetroStore.getState();
        const simulation = useSimulationStore.getState();
        const lineTrains = simulation.trains.filter((train) => train.lineId === state.focusedLineId);
        if (lineTrains.length === 0) return;
        const index = lineTrains.findIndex((train) => train.id === state.activeTrainId);
        const next = lineTrains[(index + 1) % lineTrains.length];
        if (next) state.setActiveTrain(next.id);
        event.preventDefault();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [helpOpen]);

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-slate-950 text-slate-100">
      <div className="absolute inset-0">
        <MetroCanvas />
      </div>

      <TopBar onOpenHelp={() => setHelpOpen(true)} onOpenMap={() => setMapOpen(true)} />

      {/* Cockpit / window framing for the two on-board cameras. Pointer
          events pass through so the scene stays draggable. */}
      {mode === "driver" ? (
        <div aria-hidden className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-slate-950/85 to-transparent" />
          <div className="absolute inset-y-0 left-0 w-5 bg-gradient-to-r from-slate-950/80 to-transparent" />
          <div className="absolute inset-y-0 right-0 w-5 bg-gradient-to-l from-slate-950/80 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-slate-950 via-slate-950/70 to-transparent" />
          <div className="absolute bottom-0 left-1/2 h-20 w-[38%] -translate-x-1/2 rounded-t-[28px] border-t-2 border-slate-600/50 bg-slate-950/85" />
          <div className="absolute bottom-5 left-1/2 h-1.5 w-[22%] -translate-x-1/2 rounded-full bg-sky-400/25" />
        </div>
      ) : null}
      {mode === "passenger" ? (
        <div aria-hidden className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          <div className="absolute inset-y-0 left-0 w-[12%] bg-gradient-to-r from-slate-950 via-slate-950/80 to-transparent" />
          <div className="absolute inset-y-0 right-0 w-[12%] bg-gradient-to-l from-slate-950 via-slate-950/80 to-transparent" />
          <div className="absolute inset-x-0 top-0 h-[17%] bg-gradient-to-b from-slate-950/85 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-[15%] bg-gradient-to-t from-slate-950/80 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-br from-sky-200/5 via-transparent to-sky-500/5" />
        </div>
      ) : null}

      {/* Desktop workspace */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 top-16 z-20 hidden gap-3 px-3 pb-3 pt-3 lg:flex">
        <NetworkPanel className="pointer-events-auto w-[332px] shrink-0" />

        <div className="flex min-w-0 flex-1 flex-col justify-end gap-2">
          <CameraBar className="pointer-events-auto w-full max-w-xl" />
          <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg border border-slate-800/70 bg-slate-950/60 px-3 py-1.5 text-[10px] text-slate-500 backdrop-blur">
            <span>
              Drag to orbit · scroll to zoom · <kbd className="font-mono text-slate-400">1–4</kbd>{" "}
              camera · <kbd className="font-mono text-slate-400">Space</kbd> pause ·{" "}
              <kbd className="font-mono text-slate-400">?</kbd> help
            </span>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <a
                className="underline decoration-slate-600 underline-offset-2 hover:text-slate-300"
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noreferrer"
              >
                © OpenStreetMap contributors (ODbL)
              </a>
              <a
                className="underline decoration-slate-600 underline-offset-2 hover:text-slate-300"
                href="https://en.wikipedia.org/wiki/Chennai_Metro"
                target="_blank"
                rel="noreferrer"
              >
                Wikipedia / CMRL (CC BY-SA)
              </a>
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="underline decoration-slate-600 underline-offset-2 transition hover:text-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                Data notes
              </button>
            </span>
          </div>
        </div>

        <div className="glass-scroll pointer-events-auto flex w-[354px] shrink-0 flex-col gap-3 overflow-y-auto pb-1 pr-0.5">
          <TrainPanel />
          <TicketPanel />
          <EnvironmentPanel />
        </div>
      </div>

      {/* Mobile dock + sheet */}
      <div className="lg:hidden">
        {mobileTab ? (
          <div
            id="mobile-sheet"
            className="pointer-events-auto absolute inset-x-0 bottom-[70px] top-16 z-20 flex flex-col px-2"
          >
            <div className="mb-1 flex items-center justify-between rounded-lg border border-slate-800/80 bg-slate-950/85 px-2.5 py-1.5 backdrop-blur">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-300">
                {MOBILE_TITLES[mobileTab]}
              </span>
              <button
                type="button"
                onClick={() => setMobileTab(null)}
                className="grid h-7 w-7 place-items-center rounded-md text-slate-400 transition hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                aria-label="Close panel"
              >
                <Icon name="close" className="h-4 w-4" />
              </button>
            </div>
            <div className="glass-scroll min-h-0 flex-1 overflow-y-auto pb-2">
              {mobileTab === "network" ? (
                <NetworkPanel className="h-full" />
              ) : (
                <div className="space-y-2">
                  {mobileTab === "camera" ? <CameraBar /> : null}
                  {mobileTab === "train" ? <TrainPanel /> : null}
                  {mobileTab === "ticket" ? <TicketPanel /> : null}
                  {mobileTab === "env" ? <EnvironmentPanel /> : null}
                </div>
              )}
            </div>
          </div>
        ) : null}
        <MobileDock tab={mobileTab} onTab={setMobileTab} />
      </div>

      <HelpOverlay open={helpOpen} onClose={() => setHelpOpen(false)} />
      <NetworkMapOverlay open={mapOpen} onClose={() => setMapOpen(false)} />
    </main>
  );
}
