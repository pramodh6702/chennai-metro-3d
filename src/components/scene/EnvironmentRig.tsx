"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Stars } from "@react-three/drei";
import * as THREE from "three";
import { computeEnvironment, type Weather } from "@/sim/environment";
import { useSimulationStore } from "@/store/useMetroStore";

export function EnvironmentRig() {
  const timeMinutes = useSimulationStore((state) => state.timeMinutes);
  const weather = useSimulationStore((state) => state.weather) as Weather;
  const scene = useThree((state) => state.scene);

  const env = useMemo(() => computeEnvironment(timeMinutes, weather), [timeMinutes, weather]);

  useEffect(() => {
    const background = new THREE.Color(env.skyColor);
    scene.background = background;
    scene.fog = new THREE.FogExp2(env.fogColor, env.fogDensity);
    return () => {
      scene.fog = null;
    };
  }, [env.skyColor, env.fogColor, env.fogDensity, scene]);

  return (
    <>
      <hemisphereLight args={[env.skyColor, "#1a2029", env.ambientIntensity]} />
      <ambientLight intensity={0.18 + env.dayFactor * 0.12} />
      <directionalLight
        position={[
          env.sunPosition.x,
          Math.max(120, env.sunPosition.y),
          env.sunPosition.z,
        ]}
        intensity={env.sunIntensity}
        color={env.sunColor}
      />
      {env.nightFactor > 0.35 ? (
        <Stars radius={9000} depth={1200} count={1400} factor={5} saturation={0} fade speed={0.4} />
      ) : null}
      {weather === "storm" ? <Lightning /> : null}
    </>
  );
}

/** Occasional lightning flash during thunderstorms. */
function Lightning() {
  const light = useRef<THREE.PointLight>(null);
  const nextFlash = useRef(4);

  useFrame((_, delta) => {
    if (!light.current) return;
    nextFlash.current -= delta;
    if (nextFlash.current <= 0) {
      light.current.intensity = 55;
      nextFlash.current = 6 + Math.random() * 9;
    } else {
      light.current.intensity = Math.max(0, light.current.intensity - delta * 220);
    }
  });

  return <pointLight ref={light} position={[500, 700, -800]} color="#cfe6ff" intensity={0} distance={9000} />;
}
