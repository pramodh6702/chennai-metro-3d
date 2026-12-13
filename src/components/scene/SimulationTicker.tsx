"use client";

import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { advanceClock } from "@/sim/environment";
import { fleet } from "@/sim/fleet";
import { useSimulationStore } from "@/store/useMetroStore";

/**
 * Drives the whole simulation from one place: physics, doors, clock. React
 * state is refreshed at 5 Hz for the HUD while the 3D meshes read the mutable
 * fleet directly every frame.
 */
export function SimulationTicker() {
  const paused = useSimulationStore((state) => state.paused);
  const timeScale = useSimulationStore((state) => state.timeScale);
  const applyTick = useSimulationStore((state) => state.applyTick);
  const minuteFromStore = useSimulationStore((state) => state.timeMinutes);

  const minuteRef = useRef(minuteFromStore);
  const bump = useRef(0);

  useEffect(() => {
    // Keep the local clock in sync when the user scrubs the time slider.
    minuteRef.current = minuteFromStore;
  }, [minuteFromStore]);

  useFrame((_, delta) => {
    if (!paused) {
      fleet.update(delta);
      minuteRef.current = advanceClock(minuteRef.current, delta, timeScale);
    }

    bump.current += delta;
    if (bump.current >= 0.2) {
      bump.current = 0;
      applyTick(minuteRef.current, fleet.snapshot());
    }
  });

  return null;
}
