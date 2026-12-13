"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { LINES, LINE_BY_ID, STATION_BY_ID, type MetroLine } from "@/data/lines";
import { offsetSample } from "@/sim/route";
import { getLabelTexture } from "@/scene/labels";
import {
  CANOPY_HEIGHT_OFFSET_M,
  PLATFORM_LATERAL_OFFSET_M,
  PLATFORM_LENGTH_M,
  PLATFORM_WIDTH_M,
  findPlacement,
  placementFor,
  type StationPlacement,
} from "@/scene/stationLayout";
import { SCENE_THEME } from "@/scene/theme";
import { useMetroStore } from "@/store/useMetroStore";

interface LineStationSet {
  line: MetroLine;
  operational: boolean;
  placements: StationPlacement[];
}

const PLATFORM_FLOOR_OFFSET = 1.5;

function composeMatrix(
  x: number,
  z: number,
  y: number,
  heading: number,
  sx: number,
  sy: number,
  sz: number,
): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -heading),
    new THREE.Vector3(sx, sy, sz),
  );
}

function Instances({
  matrices,
  color,
  opacity = 1,
  emissive,
  metalness = 0.1,
  roughness = 0.8,
  children,
}: {
  matrices: THREE.Matrix4[];
  color: string;
  opacity?: number;
  emissive?: string;
  metalness?: number;
  roughness?: number;
  children: React.ReactNode;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [matrices]);

  if (matrices.length === 0) return null;

  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, matrices.length]}
      frustumCulled={false}
    >
      {children}
      <meshStandardMaterial
        color={color}
        opacity={opacity}
        transparent={opacity < 1}
        emissive={emissive ?? "#000000"}
        emissiveIntensity={emissive ? 0.9 : 0}
        metalness={metalness}
        roughness={roughness}
      />
    </instancedMesh>
  );
}

function StationSet({ set }: { set: LineStationSet }) {
  const opacity = set.line.status === "under-construction" ? 0.34 : set.operational ? 1 : 0.46;

  const slabs = useMemo(() => {
    const matrices: THREE.Matrix4[] = [];
    for (const placement of set.placements) {
      for (const sign of [1, -1]) {
        const point = offsetSample(
          set.line.route,
          set.line.route.stationS[placement.index] ?? 0,
          sign * PLATFORM_LATERAL_OFFSET_M,
        );
        matrices.push(
          composeMatrix(
            point.x,
            point.z,
            placement.deckHeight + PLATFORM_FLOOR_OFFSET / 2,
            point.heading,
            PLATFORM_LENGTH_M,
            PLATFORM_FLOOR_OFFSET,
            PLATFORM_WIDTH_M,
          ),
        );
      }
    }
    return matrices;
  }, [set]);

  const edges = useMemo(() => {
    const matrices: THREE.Matrix4[] = [];
    for (const placement of set.placements) {
      for (const sign of [1, -1]) {
        const inset = sign * (PLATFORM_LATERAL_OFFSET_M - PLATFORM_WIDTH_M / 2 + 0.18);
        const point = offsetSample(
          set.line.route,
          set.line.route.stationS[placement.index] ?? 0,
          inset,
        );
        matrices.push(
          composeMatrix(
            point.x,
            point.z,
            placement.platformY + 0.03,
            point.heading,
            PLATFORM_LENGTH_M,
            0.07,
            0.34,
          ),
        );
      }
    }
    return matrices;
  }, [set]);

  const canopies = useMemo(
    () =>
      set.placements.map((placement) =>
        composeMatrix(
          placement.track.x,
          placement.track.z,
          placement.deckHeight + CANOPY_HEIGHT_OFFSET_M,
          placement.heading,
          PLATFORM_LENGTH_M + 4,
          0.38,
          17,
        ),
      ),
    [set],
  );

  const columns = useMemo(() => {
    const matrices: THREE.Matrix4[] = [];
    const height = CANOPY_HEIGHT_OFFSET_M - PLATFORM_FLOOR_OFFSET;
    for (const placement of set.placements) {
      for (const along of [-PLATFORM_LENGTH_M / 2 + 5, PLATFORM_LENGTH_M / 2 - 5]) {
        for (const lateral of [-7.6, 7.6]) {
          const cos = Math.cos(placement.heading);
          const sin = Math.sin(placement.heading);
          const x = placement.track.x + cos * along - sin * lateral;
          const z = placement.track.z + sin * along + cos * lateral;
          matrices.push(
            composeMatrix(
              x,
              z,
              placement.platformY + height / 2,
              placement.heading,
              1,
              height,
              1,
            ),
          );
        }
      }
    }
    return matrices;
  }, [set]);

  return (
    <group>
      <Instances
        matrices={slabs}
        color={SCENE_THEME.platform}
        opacity={opacity}
        metalness={0.12}
        roughness={0.82}
      >
        <boxGeometry args={[1, 1, 1]} />
      </Instances>
      <Instances
        matrices={edges}
        color={SCENE_THEME.platformEdge}
        opacity={opacity}
        emissive="#f1c445"
        metalness={0.1}
        roughness={0.6}
      >
        <boxGeometry args={[1, 1, 1]} />
      </Instances>
      <Instances matrices={canopies} color={SCENE_THEME.canopy} opacity={opacity * 0.95} metalness={0.3} roughness={0.65}>
        <boxGeometry args={[1, 1, 1]} />
      </Instances>
      <Instances matrices={columns} color={SCENE_THEME.pillar} opacity={opacity} metalness={0.35} roughness={0.6}>
        <cylinderGeometry args={[0.24, 0.24, 1, 6]} />
      </Instances>
    </group>
  );
}

function stationSets(): LineStationSet[] {
  const sets: LineStationSet[] = [];
  for (const line of LINES) {
    if (line.status === "partially-operational") {
      const operational = line.stations
        .map((station, index) => ({ station, index }))
        .filter(({ station }) => station.status === "operational")
        .map(({ index }) => placementFor(line, index))
        .filter((entry): entry is StationPlacement => entry !== null);
      const planned = line.stations
        .map((station, index) => ({ station, index }))
        .filter(({ station }) => station.status !== "operational")
        .map(({ index }) => placementFor(line, index))
        .filter((entry): entry is StationPlacement => entry !== null);
      sets.push({ line, operational: true, placements: operational });
      sets.push({ line, operational: false, placements: planned });
      continue;
    }
    const placements = line.stations
      .map((_, index) => placementFor(line, index))
      .filter((entry): entry is StationPlacement => entry !== null);
    sets.push({ line, operational: line.status !== "under-construction", placements });
  }
  return sets;
}

const SETS = stationSets();

function StationLabel({
  placement,
  text,
  accent,
  muted,
  interchange,
}: {
  placement: StationPlacement;
  text: string;
  accent: string;
  muted: boolean;
  interchange: boolean;
}) {
  const { texture, aspect } = useMemo(
    () => getLabelTexture(text, { accent, muted, badge: interchange ? "⇄" : undefined }),
    [text, accent, muted, interchange],
  );
  const baseHeight = interchange ? 4.4 : 4;
  const spriteRef = useRef<THREE.Sprite>(null);

  // Keep station names legible in the aerial view without making them huge
  // when the camera is standing on the platform.
  useFrame(({ camera }) => {
    const sprite = spriteRef.current;
    if (!sprite) return;
    const distance = camera.position.distanceTo(sprite.position);
    const height = THREE.MathUtils.clamp(distance * 0.0155, baseHeight, 54);
    sprite.scale.set(height * aspect, height, 1);
  });

  return (
    <sprite
      ref={spriteRef}
      position={[
        placement.track.x,
        placement.platformY + CANOPY_HEIGHT_OFFSET_M + 4.2,
        placement.track.z,
      ]}
      scale={[baseHeight * aspect, baseHeight, 1]}
      renderOrder={12}
    >
      <spriteMaterial
        map={texture}
        transparent
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
      />
    </sprite>
  );
}

function StationLabels() {
  const mode = useMetroStore((state) => state.mode);
  const focusedLineId = useMetroStore((state) => state.focusedLineId);
  const selectedStationId = useMetroStore((state) => state.selectedStationId);

  const labels = useMemo(() => {
    // One label per station: an interchange has a platform on each line, and
    // drawing both would stack duplicate text at the same map position.
    const entries = new Map<
      string,
      {
        id: string;
        placement: StationPlacement;
        text: string;
        accent: string;
        muted: boolean;
        interchange: boolean;
      }
    >();
    for (const line of LINES) {
      const isFocused = line.id === focusedLineId;
      line.stations.forEach((station, index) => {
        const meta = STATION_BY_ID[station.stationId];
        const interchange = (meta?.lines.length ?? 0) > 1;
        const selected = station.stationId === selectedStationId;
        const open = station.status === "operational" && line.status !== "under-construction";
        if (!open && !selected) return;
        if (entries.has(station.stationId) && !isFocused) return;
        const placement = placementFor(line, index);
        if (!placement) return;
        entries.set(station.stationId, {
          id: station.stationId,
          placement,
          text: station.shortName,
          accent: selected ? "#38bdf8" : isFocused ? line.color : "#94a3b8",
          muted: !isFocused,
          interchange,
        });
      });
    }
    return [...entries.values()];
  }, [focusedLineId, selectedStationId]);

  if (mode !== "aerial") return null;

  return (
    <group>
      {labels.map((label) => (
        <StationLabel
          key={label.id}
          placement={label.placement}
          text={label.text}
          accent={label.accent}
          muted={label.muted}
          interchange={label.interchange}
        />
      ))}
    </group>
  );
}

function InterchangePylons() {
  const matrices = useMemo(() => {
    const list: THREE.Matrix4[] = [];
    for (const station of Object.values(STATION_BY_ID)) {
      if (station.lines.length < 2) continue;
      for (const lineId of station.lines) {
        const line = LINE_BY_ID[lineId];
        const index = line.stations.findIndex((entry) => entry.stationId === station.id);
        const placement = index >= 0 ? placementFor(line, index) : null;
        if (!placement) continue;
        const point = offsetSample(line.route, line.route.stationS[index] ?? 0, 9.2);
        list.push(
          composeMatrix(
            point.x,
            point.z,
            placement.platformY + 4.5,
            point.heading,
            1,
            9,
            1,
          ),
        );
      }
    }
    return list;
  }, []);

  return (
    <Instances matrices={matrices} color="#e2e8f0" emissive="#64748b" metalness={0.5} roughness={0.4}>
      <cylinderGeometry args={[0.32, 0.42, 1, 6]} />
    </Instances>
  );
}

function SelectedStation() {
  const selectedStationId = useMetroStore((state) => state.selectedStationId);
  const focusedLineId = useMetroStore((state) => state.focusedLineId);
  const ringRef = useRef<THREE.Mesh>(null);

  const placement = useMemo(
    () => findPlacement(selectedStationId, focusedLineId),
    [selectedStationId, focusedLineId],
  );

  useFrame(({ clock }) => {
    if (!ringRef.current) return;
    const pulse = 1 + Math.sin(clock.elapsedTime * 2.4) * 0.06;
    ringRef.current.scale.setScalar(pulse);
    const material = ringRef.current.material as THREE.MeshStandardMaterial;
    material.emissiveIntensity = 1.6 + Math.sin(clock.elapsedTime * 2.4) * 0.6;
  });

  if (!placement) return null;

  return (
    <group>
      <mesh
        ref={ringRef}
        position={[placement.platformRight.x, placement.platformY + 0.12, placement.platformRight.z]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <torusGeometry args={[4.6, 0.14, 8, 48]} />
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#0ea5e9"
          emissiveIntensity={1.8}
          metalness={0.4}
          roughness={0.3}
        />
      </mesh>
      <mesh position={[placement.track.x, placement.platformY + 11, placement.track.z]}>
        <cylinderGeometry args={[0.45, 0.45, 22, 8, 1, true]} />
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#0ea5e9"
          emissiveIntensity={0.9}
          transparent
          opacity={0.16}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

/** Fare gates, ticket machine and benches at the selected station. */
function StationFacilities() {
  const selectedStationId = useMetroStore((state) => state.selectedStationId);
  const focusedLineId = useMetroStore((state) => state.focusedLineId);
  const gateOpen = useMetroStore((state) => state.gateOpen);

  const placement = useMemo(
    () => findPlacement(selectedStationId, focusedLineId),
    [selectedStationId, focusedLineId],
  );

  if (!placement) return null;

  const gates = [-14, -12.55, -11.1, -9.65];

  return (
    <group
      position={[placement.platformRight.x, placement.platformY, placement.platformRight.z]}
      rotation={[0, -placement.heading, 0]}
    >
      {gates.map((x, index) => (
        <group key={x} position={[x, 0, 2.15]}>
          <mesh position={[0, 0.58, 0]}>
            <boxGeometry args={[1.15, 1.16, 0.46]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.45} roughness={0.35} />
          </mesh>
          <mesh position={[0, 1.19, 0]}>
            <boxGeometry args={[0.82, 0.08, 0.5]} />
            <meshStandardMaterial
              color={gateOpen ? "#22c55e" : "#ef4444"}
              emissive={gateOpen ? "#16a34a" : "#b91c1c"}
              emissiveIntensity={2}
            />
          </mesh>
          <mesh position={[0, 1.19, 0]}>
            <boxGeometry args={[0.04, 0.14, 0.52]} />
            <meshStandardMaterial color="#0f172a" roughness={0.8} />
          </mesh>
          <mesh position={[0, 1.48, -0.18]} rotation={[0, 0, 0.35]}>
            <boxGeometry args={[0.1, 0.55, 0.08]} />
            <meshStandardMaterial
              color={gateOpen ? "#22c55e" : "#f97316"}
              emissive={gateOpen ? "#16a34a" : "#ea580c"}
              emissiveIntensity={0.9}
              transparent
              opacity={0.85}
            />
          </mesh>
          <sprite position={[0, 1.85, 0]} scale={[1.6, 0.5, 1]}>
            <spriteMaterial map={getLabelTexture(`GATE ${index + 1}`, { accent: gateOpen ? "#22c55e" : "#f97316" }).texture} transparent depthWrite={false} />
          </sprite>
        </group>
      ))}

      {/* Ticket vending machine */}
      <group position={[14, 0, 2.1]}>
        <mesh position={[0, 1.05, 0]}>
          <boxGeometry args={[1.0, 2.1, 0.62]} />
          <meshStandardMaterial color="#1e293b" metalness={0.4} roughness={0.45} />
        </mesh>
        <mesh position={[0, 1.55, -0.32]}>
          <boxGeometry args={[0.68, 0.5, 0.03]} />
          <meshStandardMaterial color="#0ea5e9" emissive="#0284c7" emissiveIntensity={1.2} />
        </mesh>
        <mesh position={[0, 0.72, -0.33]}>
          <boxGeometry args={[0.5, 0.14, 0.03]} />
          <meshStandardMaterial color="#f8fafc" emissive="#e2e8f0" emissiveIntensity={0.4} />
        </mesh>
      </group>

      {[-30, 4].map((x) => (
        <group key={x} position={[x, 0, -0.3]}>
          <mesh position={[0, 0.46, 0]}>
            <boxGeometry args={[5, 0.12, 0.62]} />
            <meshStandardMaterial color="#7c5a3a" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <boxGeometry args={[4.6, 0.08, 0.5]} />
            <meshStandardMaterial color="#334155" metalness={0.4} roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.7, 0.38]} rotation={[0.18, 0, 0]}>
            <boxGeometry args={[5, 0.55, 0.08]} />
            <meshStandardMaterial color="#7c5a3a" roughness={0.8} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function StationLayer() {
  return (
    <group>
      {SETS.map((set, index) => (
        <StationSet key={`${set.line.id}:${set.operational ? "live" : "planned"}:${index}`} set={set} />
      ))}
      <InterchangePylons />
      <StationLabels />
      <StationFacilities />
      <SelectedStation />
    </group>
  );
}
