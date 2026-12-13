"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { COASTLINE } from "@/data/landmarks";
import { projectToScene } from "@/lib/geo";
import { SCENE_THEME } from "@/scene/theme";

const FAR_EAST_M = 60_000;
const SAND_WIDTH_M = 210;

/**
 * Stylised Bay of Bengal shoreline: a water plane east of the published coast
 * and a sand band on the land side. Buildings are kept off the water by
 * CityTiles, so the beach reads as an edge of the city rather than a texture.
 */
export function Coastline() {
  const { water, sand } = useMemo(() => buildCoastGeometry(), []);
  return (
    <group>
      <mesh geometry={water} position={[0, -0.14, 0]} receiveShadow={false}>
        <meshStandardMaterial
          color={SCENE_THEME.water}
          roughness={0.24}
          metalness={0.42}
        />
      </mesh>
      <mesh geometry={sand} position={[0, 0.02, 0]} receiveShadow={false}>
        <meshStandardMaterial color={SCENE_THEME.sand} roughness={0.98} metalness={0} />
      </mesh>
    </group>
  );
}

function buildCoastGeometry(): { water: THREE.BufferGeometry; sand: THREE.BufferGeometry } {
  const points = COASTLINE.map((point) => projectToScene(point));
  const waterPositions: number[] = [];
  const sandPositions: number[] = [];

  const pushTriangle = (array: number[], a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    array.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };

  for (let i = 1; i < points.length; i += 1) {
    const previous = points[i - 1] as { x: number; z: number };
    const current = points[i] as { x: number; z: number };

    // Water: coast point → far east. Winding keeps the normal pointing up.
    const a = new THREE.Vector3(previous.x, 0, previous.z);
    const b = new THREE.Vector3(current.x, 0, current.z);
    const c = new THREE.Vector3(current.x + FAR_EAST_M, 0, current.z);
    const d = new THREE.Vector3(previous.x + FAR_EAST_M, 0, previous.z);
    pushTriangle(waterPositions, a, b, d);
    pushTriangle(waterPositions, b, c, d);

    // Sand: a narrow band west of the coast line.
    const sa = new THREE.Vector3(previous.x - SAND_WIDTH_M, 0, previous.z);
    const sb = new THREE.Vector3(current.x - SAND_WIDTH_M, 0, current.z);
    const sc = new THREE.Vector3(current.x, 0, current.z);
    const sd = new THREE.Vector3(previous.x, 0, previous.z);
    pushTriangle(sandPositions, sa, sb, sd);
    pushTriangle(sandPositions, sb, sc, sd);
  }

  const water = new THREE.BufferGeometry();
  water.setAttribute("position", new THREE.Float32BufferAttribute(waterPositions, 3));
  water.computeVertexNormals();

  const sand = new THREE.BufferGeometry();
  sand.setAttribute("position", new THREE.Float32BufferAttribute(sandPositions, 3));
  sand.computeVertexNormals();

  return { water, sand };
}
