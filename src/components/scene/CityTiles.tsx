"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  BUILDING_COLORS,
  ROOF_COLORS,
  loadTile,
  tilesAround,
  worldToTile,
  type TileData,
} from "@/sim/tiles";
import { coastLonAt, LANDMARKS } from "@/data/landmarks";
import { projectToScene, unprojectFromScene } from "@/lib/geo";
import { LINES, LINE_BY_ID, STATION_BY_ID } from "@/data/lines";
import { fleet } from "@/sim/fleet";
import { sampleAtDistance } from "@/sim/route";
import { useMetroStore } from "@/store/useMetroStore";

const TILE_RADIUS_M = 1750;

const TREE_COLORS = [0x1f4d2b, 0x275e33, 0x1a4024, 0x2f6b3a];

const CLEARANCE_BY_KIND: Record<string, number> = {
  park: 78,
  beach: 72,
  port: 52,
  temple: 34,
  civic: 42,
  lighthouse: 26,
  memorial: 40,
};

const LANDMARK_CLEARANCE = LANDMARKS.map((landmark) => ({
  point: projectToScene({ lat: landmark.lat, lon: landmark.lon }),
  radius: CLEARANCE_BY_KIND[landmark.kind] ?? 36,
}));

function insideLandmarkClearance(x: number, z: number): boolean {
  return LANDMARK_CLEARANCE.some(
    (entry) => Math.hypot(x - entry.point.x, z - entry.point.z) < entry.radius,
  );
}

/** Coarse spatial hash of every line's route, used to keep buildings and
 * trees out of the elevated metro corridor. */
const ROUTE_CELL_M = 80;
const ROUTE_GRID = new Map<string, { x: number; z: number }[]>();
{
  const cell = (value: number) => Math.floor(value / ROUTE_CELL_M);
  for (const line of LINES) {
    for (const point of line.route.points) {
      const key = `${cell(point.x)}:${cell(point.z)}`;
      const bucket = ROUTE_GRID.get(key);
      if (bucket) bucket.push({ x: point.x, z: point.z });
      else ROUTE_GRID.set(key, [{ x: point.x, z: point.z }]);
    }
  }
}

function insideRouteClearance(x: number, z: number, radius: number): boolean {
  const minX = Math.floor((x - radius) / ROUTE_CELL_M);
  const maxX = Math.floor((x + radius) / ROUTE_CELL_M);
  const minZ = Math.floor((z - radius) / ROUTE_CELL_M);
  const maxZ = Math.floor((z + radius) / ROUTE_CELL_M);
  for (let cx = minX; cx <= maxX; cx += 1) {
    for (let cz = minZ; cz <= maxZ; cz += 1) {
      const bucket = ROUTE_GRID.get(`${cx}:${cz}`);
      if (!bucket) continue;
      for (const point of bucket) {
        if (Math.hypot(x - point.x, z - point.z) < radius) return true;
      }
    }
  }
  return false;
}

function isLandTile(tx: number, ty: number): boolean {
  const x = tx * 900 + 450;
  const z = ty * 900 + 450;
  const geo = unprojectFromScene({ x, z });
  return geo.lon < coastLonAt(geo.lat) - 0.0012;
}

interface TileSet {
  key: string;
  tiles: TileData[];
}

function useTiles(centre: { tx: number; ty: number }): TileSet {
  const key = `${centre.tx}:${centre.ty}`;
  return useMemo(() => {
    const originX = centre.tx * 900 + 450;
    const originZ = centre.ty * 900 + 450;
    const tiles = tilesAround(originX, originZ, TILE_RADIUS_M)
      .filter((tile) => isLandTile(tile.tx, tile.ty))
      .map((tile) => loadTile(tile.tx, tile.ty));
    return { key, tiles };
  }, [centre.tx, centre.ty, key]);
}

function Buildings({ tiles }: { tiles: TileData[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);

  const instances = useMemo(() => {
    const list: {
      x: number;
      z: number;
      width: number;
      depth: number;
      height: number;
      rotation: number;
      color: THREE.Color;
    }[] = [];
    for (const tile of tiles) {
      const originX = tile.tx * 900;
      const originZ = tile.ty * 900;
      for (const building of tile.buildings) {
        const x = originX + building.xDm / 10;
        const z = originZ + building.zDm / 10;
        if (insideLandmarkClearance(x, z)) continue;
        if (insideRouteClearance(x, z, 9 + Math.hypot(building.widthM, building.depthM) / 2)) continue;
        const palette = BUILDING_COLORS[building.colorIndex % BUILDING_COLORS.length] ?? 0xb9b3a6;
        const color = new THREE.Color(palette);
        color.offsetHSL(0, 0, ((building.colorIndex % 5) - 2) * 0.012);
        list.push({
          x,
          z,
          width: building.widthM,
          depth: building.depthM,
          height: building.heightM,
          rotation: (building.rotationDeg * Math.PI) / 180,
          color,
        });
      }
    }
    return list;
  }, [tiles]);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    instances.forEach((building, index) => {
      quaternion.setFromAxisAngle(up, building.rotation);
      position.set(building.x, building.height / 2, building.z);
      scale.set(building.width, building.height, building.depth);
      matrix.compose(position, quaternion, scale);
      mesh.setMatrixAt(index, matrix);
      mesh.setColorAt(index, building.color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [instances]);

  if (instances.length === 0) return null;

  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, instances.length]}
      frustumCulled={false}
    >
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={0.88} metalness={0.04} />
    </instancedMesh>
  );
}

function Roofs({ tiles }: { tiles: TileData[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);

  const instances = useMemo(() => {
    const list: { x: number; z: number; width: number; depth: number; height: number; rotation: number; color: THREE.Color }[] = [];
    for (const tile of tiles) {
      const originX = tile.tx * 900;
      const originZ = tile.ty * 900;
      for (const building of tile.buildings) {
        const x = originX + building.xDm / 10;
        const z = originZ + building.zDm / 10;
        if (insideLandmarkClearance(x, z)) continue;
        if (insideRouteClearance(x, z, 9 + Math.hypot(building.widthM, building.depthM) / 2)) continue;
        list.push({
          x,
          z,
          width: building.widthM * 0.86,
          depth: building.depthM * 0.86,
          height: building.heightM,
          rotation: (building.rotationDeg * Math.PI) / 180,
          color: new THREE.Color(ROOF_COLORS[building.colorIndex % ROOF_COLORS.length] ?? 0x5c5c5c),
        });
      }
    }
    return list;
  }, [tiles]);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    instances.forEach((roof, index) => {
      quaternion.setFromAxisAngle(up, roof.rotation);
      position.set(roof.x, roof.height + 0.28, roof.z);
      scale.set(roof.width, 0.55, roof.depth);
      matrix.compose(position, quaternion, scale);
      mesh.setMatrixAt(index, matrix);
      mesh.setColorAt(index, roof.color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [instances]);

  if (instances.length === 0) return null;

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, instances.length]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={0.92} metalness={0.06} />
    </instancedMesh>
  );
}

function Trees({ tiles }: { tiles: TileData[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);

  const instances = useMemo(() => {
    const list: { x: number; z: number; radius: number; color: THREE.Color }[] = [];
    for (const tile of tiles) {
      const originX = tile.tx * 900;
      const originZ = tile.ty * 900;
      for (const tree of tile.trees) {
        const x = originX + tree.xDm / 10;
        const z = originZ + tree.zDm / 10;
        if (insideLandmarkClearance(x, z)) continue;
        if (insideRouteClearance(x, z, 6.5)) continue;
        const palette = TREE_COLORS[(tree.xDm + tree.zDm) % TREE_COLORS.length] ?? 0x1f4d2b;
        list.push({
          x,
          z,
          radius: tree.radiusDm / 10,
          color: new THREE.Color(palette),
        });
      }
    }
    return list;
  }, [tiles]);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    instances.forEach((tree, index) => {
      const height = Math.max(2.2, tree.radius * 1.35);
      position.set(tree.x, height * 0.82, tree.z);
      scale.set(tree.radius, height, tree.radius);
      matrix.compose(position, quaternion, scale);
      mesh.setMatrixAt(index, matrix);
      mesh.setColorAt(index, tree.color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [instances]);

  if (instances.length === 0) return null;

  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, instances.length]}
      frustumCulled={false}
    >
      <icosahedronGeometry args={[1, 0]} />
      <meshStandardMaterial roughness={0.95} metalness={0} flatShading />
    </instancedMesh>
  );
}

function Roads({ tiles }: { tiles: TileData[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const count = tiles.length * 10;

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    let index = 0;
    for (const tile of tiles) {
      const originX = tile.tx * 900;
      const originZ = tile.ty * 900;
      for (let i = 0; i <= 4; i += 1) {
        const offset = i * 225;
        position.set(originX + offset, 0.04, originZ + 450);
        scale.set(18, 0.08, 900);
        matrix.compose(position, quaternion, scale);
        mesh.setMatrixAt(index, matrix);
        index += 1;

        position.set(originX + 450, 0.04, originZ + offset);
        scale.set(900, 0.08, 18);
        matrix.compose(position, quaternion, scale);
        mesh.setMatrixAt(index, matrix);
        index += 1;
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [tiles]);

  if (count === 0) return null;

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#151d28" roughness={0.96} metalness={0.02} />
    </instancedMesh>
  );
}

export function CityTiles() {
  const mode = useMetroStore((state) => state.mode);
  const selectedStationId = useMetroStore((state) => state.selectedStationId);
  const focusedLineId = useMetroStore((state) => state.focusedLineId);
  const activeTrainId = useMetroStore((state) => state.activeTrainId);

  const stationPoint = useMemo(() => {
    const station = STATION_BY_ID[selectedStationId];
    if (station) return projectToScene({ lat: station.lat, lon: station.lon });
    const line = LINE_BY_ID[focusedLineId];
    const fallback = line?.stations[0];
    return fallback
      ? projectToScene({ lat: fallback.lat, lon: fallback.lon })
      : { x: 0, z: 0 };
  }, [selectedStationId, focusedLineId]);

  const [centre, setCentre] = useState(() => worldToTile(stationPoint.x, stationPoint.z));
  const centreKey = useRef(`${centre.tx}:${centre.ty}`);

  // Snap immediately when the user picks a station in aerial or walk mode.
  useEffect(() => {
    if (mode === "driver" || mode === "passenger") return;
    const next = worldToTile(stationPoint.x, stationPoint.z);
    const key = `${next.tx}:${next.ty}`;
    if (key !== centreKey.current) {
      centreKey.current = key;
      setCentre(next);
    }
  }, [mode, stationPoint.x, stationPoint.z]);

  useFrame(() => {
    if (mode !== "driver" && mode !== "passenger") return;
    const train = activeTrainId ? fleet.getTrain(activeTrainId) : undefined;
    const fallback = train ?? fleet.trains.find((entry) => entry.lineId === focusedLineId);
    if (!fallback) return;
    const line = LINE_BY_ID[fallback.lineId];
    if (!line) return;
    const sample = sampleAtDistance(line.route, fallback.s);

    const next = worldToTile(sample.x, sample.z);
    const key = `${next.tx}:${next.ty}`;
    if (key !== centreKey.current) {
      centreKey.current = key;
      setCentre(next);
    }
  });

  const { key, tiles } = useTiles(centre);

  return (
    <group key={key}>
      <Roads tiles={tiles} />
      <Buildings tiles={tiles} />
      <Roofs tiles={tiles} />
      <Trees tiles={tiles} />
    </group>
  );
}
