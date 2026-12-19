"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { fleet } from "@/sim/fleet";
import type { DoorPhase } from "@/sim/physics";
import {
  CAR_INTERIOR,
  buildCarInterior,
  doorIndicatorColor,
  doorLeafOffset,
  interiorYaw,
  type CarInteriorLayout,
  type InteriorPart,
  type InteriorPole,
} from "@/sim/trainInterior";

/** Shared geometry so every car reuses one buffer per primitive. */
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const UNIT_CYLINDER = new THREE.CylinderGeometry(1, 1, 1, 10);

const shellMaterial = new THREE.MeshStandardMaterial({
  color: "#e7edf3",
  roughness: 0.62,
  metalness: 0.06,
});

const glassMaterial = new THREE.MeshStandardMaterial({
  color: "#a8cbdf",
  transparent: true,
  opacity: 0.22,
  roughness: 0.06,
  metalness: 0.2,
  side: THREE.DoubleSide,
});

const benchMaterial = new THREE.MeshStandardMaterial({
  color: "#1f5f8b",
  roughness: 0.72,
  metalness: 0.12,
});

const steelMaterial = new THREE.MeshStandardMaterial({
  color: "#c6d0da",
  roughness: 0.28,
  metalness: 0.86,
});

const lightMaterial = new THREE.MeshStandardMaterial({
  color: "#fff6e0",
  emissive: new THREE.Color("#fff2cf"),
  emissiveIntensity: 2.4,
  roughness: 0.4,
});

const doorMaterial = new THREE.MeshStandardMaterial({
  color: "#dfe7ee",
  roughness: 0.42,
  metalness: 0.28,
});

function partMatrix(part: InteriorPart): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(part.position[0], part.position[1], part.position[2]),
    new THREE.Quaternion(),
    new THREE.Vector3(part.size[0], part.size[1], part.size[2]),
  );
}

/** One instanced draw call for a group of axis-aligned boxes. */
function Boxes({ parts, material }: { parts: InteriorPart[]; material: THREE.Material }) {
  const ref = useRef<THREE.InstancedMesh>(null);

  const matrices = useMemo(() => parts.map(partMatrix), [parts]);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    for (let index = 0; index < matrices.length; index += 1) {
      const matrix = matrices[index];
      if (matrix) mesh.setMatrixAt(index, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [matrices]);

  if (parts.length === 0) return null;
  return (
    <instancedMesh
      ref={ref}
      args={[UNIT_BOX, material, parts.length]}
      frustumCulled={false}
    />
  );
}

/** One instanced draw call for the vertical grab poles. */
function Poles({ poles }: { poles: InteriorPole[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);

  const matrices = useMemo(
    () =>
      poles.map((pole) =>
        new THREE.Matrix4().compose(
          new THREE.Vector3(pole.x, pole.height / 2, pole.z),
          new THREE.Quaternion(),
          new THREE.Vector3(pole.radius, pole.height, pole.radius),
        ),
      ),
    [poles],
  );

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    for (let index = 0; index < matrices.length; index += 1) {
      const matrix = matrices[index];
      if (matrix) mesh.setMatrixAt(index, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [matrices]);

  if (poles.length === 0) return null;
  return (
    <instancedMesh
      ref={ref}
      args={[UNIT_CYLINDER, steelMaterial, poles.length]}
      frustumCulled={false}
    />
  );
}

export function TrainInterior({
  trainId,
  leadingCab = false,
  tailWall = false,
}: {
  trainId: string;
  leadingCab?: boolean;
  tailWall?: boolean;
}) {
  const layout: CarInteriorLayout = useMemo(
    () => buildCarInterior({ leadingCab, tailWall }),
    [leadingCab, tailWall],
  );
  const leafRefs = useRef<(THREE.Mesh | null)[]>([]);
  const groupRef = useRef<THREE.Group>(null);
  const phaseRef = useRef<DoorPhase | null>(null);

  const indicatorMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#f87171",
        emissive: new THREE.Color("#f87171"),
        emissiveIntensity: 2,
        roughness: 0.5,
      }),
    [],
  );

  useEffect(() => () => indicatorMaterial.dispose(), [indicatorMaterial]);

  useFrame(() => {
    const train = fleet.getTrain(trainId);
    const progress = train ? train.doors.progress : 0;
    const offset = doorLeafOffset(progress);

    const group = groupRef.current;
    if (group && train) group.rotation.y = interiorYaw(train.direction);

    layout.doorLeaves.forEach((leaf, index) => {
      const mesh = leafRefs.current[index];
      if (!mesh) return;
      const sign = leaf.position[0] >= 0 ? 1 : -1;
      mesh.position.x = sign * (CAR_INTERIOR.doorLeafGap + offset);
    });

    const phase: DoorPhase = train ? train.doors.phase : "closed";
    if (phaseRef.current !== phase) {
      phaseRef.current = phase;
      const color = doorIndicatorColor(phase);
      indicatorMaterial.color.set(color);
      indicatorMaterial.emissive.set(color);
    }
  });

  return (
    <group ref={groupRef}>
      <Boxes parts={layout.shells} material={shellMaterial} />
      <Boxes parts={layout.glass} material={glassMaterial} />
      <Boxes parts={layout.benches} material={benchMaterial} />
      <Boxes parts={layout.rails} material={steelMaterial} />
      <Boxes parts={layout.straps} material={steelMaterial} />
      <Boxes parts={layout.lights} material={lightMaterial} />
      <Boxes parts={layout.indicators} material={indicatorMaterial} />
      <Poles poles={layout.poles} />

      {layout.doorLeaves.map((leaf, index) => (
        <mesh
          key={leaf.id}
          ref={(element) => {
            leafRefs.current[index] = element;
          }}
          geometry={UNIT_BOX}
          material={doorMaterial}
          position={leaf.position}
          scale={leaf.size}
        />
      ))}

      {/* Warm saloon lighting, only mounted while the camera is inside. */}
      <pointLight position={[0, 2.05, 0]} intensity={9} distance={16} decay={2} color="#fff1d0" />
    </group>
  );
}
