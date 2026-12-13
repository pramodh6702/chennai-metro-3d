"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { WEATHER_PRESETS, type Weather } from "@/sim/environment";
import { useSimulationStore } from "@/store/useMetroStore";

const MAX_DROPS = 3200;
const AREA = 520;
const TOP = 190;
const FALL_SPEED = 46;

/**
 * Monsoon rain rendered as a single Points cloud that follows the camera. The
 * three.js draw call count stays at one regardless of intensity.
 */
export function WeatherLayer() {
  const weather = useSimulationStore((state) => state.weather) as Weather;
  const camera = useThree((state) => state.camera);
  const groupRef = useRef<THREE.Group>(null);
  const pointsRef = useRef<THREE.Points>(null);
  const positionsRef = useRef<Float32Array | null>(null);
  const velocitiesRef = useRef<Float32Array | null>(null);

  const preset =
    WEATHER_PRESETS.find((entry) => entry.id === weather) ??
    (WEATHER_PRESETS[0] as (typeof WEATHER_PRESETS)[number]);

  const geometry = useMemo(() => {
    const positions = new Float32Array(MAX_DROPS * 3);
    const velocities = new Float32Array(MAX_DROPS);
    for (let i = 0; i < MAX_DROPS; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * AREA;
      positions[i * 3 + 1] = Math.random() * TOP;
      positions[i * 3 + 2] = (Math.random() - 0.5) * AREA;
      velocities[i] = FALL_SPEED * (0.75 + Math.random() * 0.55);
    }
    positionsRef.current = positions;
    velocitiesRef.current = velocities;
    const buffer = new THREE.BufferGeometry();
    buffer.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return buffer;
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  const active = preset.rainIntensity > 0;
  const count = Math.floor(MAX_DROPS * Math.max(0.3, preset.rainIntensity));

  useEffect(() => {
    geometry.setDrawRange(0, active ? count : 0);
  }, [active, count, geometry]);

  useFrame((_, delta) => {
    if (!active) return;
    const group = groupRef.current;
    if (group) {
      group.position.x = camera.position.x;
      group.position.z = camera.position.z;
      group.position.y = Math.max(0, camera.position.y - 45);
    }

    const points = pointsRef.current;
    const positions = positionsRef.current;
    const velocities = velocitiesRef.current;
    if (!points || !positions || !velocities) return;

    const dt = Math.min(delta, 0.05);
    const drift = preset.rainIntensity > 0.8 ? 9 : 4;
    for (let i = 0; i < count; i += 1) {
      const index = i * 3;
      const fall = (velocities[i] as number) * dt;
      let y = (positions[index + 1] as number) - fall;
      let x = (positions[index] as number) + drift * dt;
      if (y < -8) {
        y += TOP + 8;
        x = (Math.random() - 0.5) * AREA;
        positions[index + 2] = (Math.random() - 0.5) * AREA;
      }
      if (x > AREA / 2) x -= AREA;
      positions[index] = x;
      positions[index + 1] = y;
    }
    const attribute = points.geometry.getAttribute("position") as THREE.BufferAttribute;
    attribute.needsUpdate = true;
  });

  if (!active) return null;

  return (
    <group ref={groupRef}>
      <points ref={pointsRef} geometry={geometry} frustumCulled={false}>
        <pointsMaterial
          color="#d7e8ff"
          size={preset.rainIntensity > 0.8 ? 1.35 : 1.05}
          transparent
          opacity={preset.rainIntensity > 0.8 ? 0.62 : 0.46}
          depthWrite={false}
          sizeAttenuation
        />
      </points>
    </group>
  );
}
