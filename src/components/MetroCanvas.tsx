"use client";

import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { SceneRoot } from "@/components/scene/SceneRoot";

/**
 * The WebGL viewport. Loaded with `ssr: false` by SimulatorApp so that
 * `window`, canvas textures and WebGL are never touched during prerendering.
 */
export function MetroCanvas() {
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [8200, 1500, 2600], fov: 48, near: 1.5, far: 80000 }}
      gl={{
        antialias: true,
        powerPreference: "high-performance",
        alpha: false,
        stencil: false,
      }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.08;
        gl.outputColorSpace = THREE.SRGBColorSpace;
      }}
    >
      <Suspense fallback={null}>
        <SceneRoot />
      </Suspense>
    </Canvas>
  );
}
