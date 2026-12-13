"use client";

import { CameraRig } from "@/components/scene/CameraRig";
import { CityTiles } from "@/components/scene/CityTiles";
import { Coastline } from "@/components/scene/Coastline";
import { EnvironmentRig } from "@/components/scene/EnvironmentRig";
import { Landmarks } from "@/components/scene/Landmarks";
import { SimulationTicker } from "@/components/scene/SimulationTicker";
import { StationLayer } from "@/components/scene/StationLayer";
import { TrackNetwork } from "@/components/scene/TrackNetwork";
import { TrainLayer } from "@/components/scene/TrainLayer";
import { WeatherLayer } from "@/components/scene/WeatherLayer";
import { SCENE_THEME } from "@/scene/theme";

export function SceneRoot() {
  return (
    <>
      <SimulationTicker />
      <EnvironmentRig />
      <CameraRig />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, 0]}>
        <planeGeometry args={[90000, 90000]} />
        <meshStandardMaterial color={SCENE_THEME.ground} roughness={1} metalness={0} />
      </mesh>

      <Coastline />
      <CityTiles />
      <TrackNetwork />
      <StationLayer />
      <TrainLayer />
      <Landmarks />
      <WeatherLayer />
    </>
  );
}
