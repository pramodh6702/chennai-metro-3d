"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { LINE_BY_ID } from "@/data/lines";
import { fleet } from "@/sim/fleet";
import { TRAIN_LENGTH_M, TRAIN_SPEC } from "@/sim/physics";
import { offsetSample } from "@/sim/route";
import { TRAIN_VISUAL } from "@/scene/theme";
import { TrainInterior } from "@/components/scene/TrainInterior";
import { useMetroStore } from "@/store/useMetroStore";

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const CAR_LENGTH = TRAIN_SPEC.carLengthM;
const CAR_WIDTH = TRAIN_SPEC.widthM;
const CAR_HEIGHT = TRAIN_SPEC.heightM;
const CAR_STEP = CAR_LENGTH + TRAIN_SPEC.carGapM;
const DOOR_CLOSED_X = 0.44;
const DOOR_SLIDE_M = 1.28;

const bodyMaterials = new Map<string, THREE.MeshStandardMaterial>();

function bodyMaterial(color: string): THREE.MeshStandardMaterial {
  const cached = bodyMaterials.get(color);
  if (cached) return cached;
  const material = new THREE.MeshStandardMaterial({
    color,
    metalness: 0.34,
    roughness: 0.32,
  });
  bodyMaterials.set(color, material);
  return material;
}

const windowMaterial = new THREE.MeshStandardMaterial({
  color: TRAIN_VISUAL.window,
  metalness: 0.55,
  roughness: 0.18,
  emissive: new THREE.Color("#8fb7d8"),
  emissiveIntensity: 0.28,
});

const roofMaterial = new THREE.MeshStandardMaterial({
  color: "#cbd5e1",
  metalness: 0.6,
  roughness: 0.42,
});

const doorMaterial = new THREE.MeshStandardMaterial({
  color: TRAIN_VISUAL.door,
  metalness: 0.25,
  roughness: 0.4,
});

const skirtMaterial = new THREE.MeshStandardMaterial({
  color: "#1e293b",
  metalness: 0.5,
  roughness: 0.55,
});

const headlightMaterial = new THREE.MeshStandardMaterial({
  color: TRAIN_VISUAL.headlight,
  emissive: new THREE.Color(TRAIN_VISUAL.headlight),
  emissiveIntensity: 2.2,
});

function TrainEntity({ trainId }: { trainId: string }) {
  const groupRef = useRef<THREE.Group>(null);
  const carRefs = useRef<(THREE.Group | null)[]>([null, null, null]);
  const panelRefs = useRef<(THREE.Mesh | null)[]>(new Array(12).fill(null));
  const mode = useMetroStore((state) => state.mode);
  const activeTrainId = useMetroStore((state) => state.activeTrainId);
  const insideThisTrain =
    (mode === "driver" || mode === "passenger") && activeTrainId === trainId;

  const color = useMemo(() => {
    const train = fleet.getTrain(trainId);
    return train ? LINE_BY_ID[train.lineId].color : "#2563eb";
  }, [trainId]);

  useFrame(() => {
    const train = fleet.getTrain(trainId);
    const group = groupRef.current;
    if (!train || !group) return;
    const line = LINE_BY_ID[train.lineId];
    if (!line) return;

    const base = offsetSample(line.route, train.s, 0);
    const heading = train.direction === 1 ? base.heading : base.heading + Math.PI;
    const lateral = train.direction === 1 ? 0.95 : -0.95;
    const floorY = line.deckHeight + 1.5;
    const progress = train.doors.progress;

    for (let car = 0; car < 3; car += 1) {
      const along = TRAIN_LENGTH_M / 2 - CAR_LENGTH / 2 - car * CAR_STEP;
      const distance = train.s + train.direction * along;
      const sample = offsetSample(line.route, distance, lateral);
      const carGroup = carRefs.current[car];
      if (carGroup) {
        carGroup.position.set(sample.x, floorY, sample.z);
        carGroup.rotation.y = -heading;
      }
    }

    for (let index = 0; index < panelRefs.current.length; index += 1) {
      const panel = panelRefs.current[index];
      if (!panel) continue;
      const pair = index % 2;
      const sign = pair === 0 ? -1 : 1;
      panel.position.x = sign * (DOOR_CLOSED_X + DOOR_SLIDE_M * progress);
    }

    group.visible = true;
  });

  return (
    <group ref={groupRef} visible={false}>
      {[0, 1, 2].map((car) => (
        <group
          key={car}
          ref={(element) => {
            carRefs.current[car] = element;
          }}
        >
          {/* Exterior shell is hidden while the camera sits inside this set. */}
          <group visible={!insideThisTrain}>
            {/* Body shell */}
            <mesh geometry={UNIT_BOX} material={bodyMaterial(color)} scale={[CAR_LENGTH, CAR_HEIGHT, CAR_WIDTH]} position={[0, CAR_HEIGHT / 2, 0]} />
            {/* Window band runs the length of the car on both sides. */}
            <mesh geometry={UNIT_BOX} material={windowMaterial} scale={[CAR_LENGTH * 0.84, 0.86, CAR_WIDTH + 0.02]} position={[0, 2.36, 0]} />
            {/* Roof and underframe */}
            <mesh geometry={UNIT_BOX} material={roofMaterial} scale={[CAR_LENGTH * 0.99, 0.22, CAR_WIDTH * 0.9]} position={[0, CAR_HEIGHT + 0.11, 0]} />
            <mesh geometry={UNIT_BOX} material={skirtMaterial} scale={[CAR_LENGTH * 0.94, 0.42, CAR_WIDTH * 0.94]} position={[0, 0.2, 0]} />

            {[1, -1].map((side) => (
              <group key={side} position={[0, 0, side * (CAR_WIDTH / 2 + 0.015)]}>
                <mesh geometry={UNIT_BOX} material={skirtMaterial} scale={[2.55, 2.2, 0.04]} position={[0, 1.16, 0]} />
                {[-1, 1].map((leaf) => {
                  const panelIndex = [0, 1, 2].indexOf(car) * 4 + (side === 1 ? 0 : 2) + (leaf === 1 ? 1 : 0);
                  return (
                    <mesh
                      key={leaf}
                      ref={(element) => {
                        panelRefs.current[panelIndex] = element;
                      }}
                      geometry={UNIT_BOX}
                      material={doorMaterial}
                      scale={[0.8, 2.18, 0.05]}
                      position={[leaf * DOOR_CLOSED_X, 1.13, 0.03]}
                    />
                  );
                })}
              </group>
            ))}

            {car === 0 ? (
              <>
                <mesh geometry={UNIT_BOX} material={headlightMaterial} scale={[0.16, 0.22, 0.34]} position={[CAR_LENGTH / 2 + 0.02, 1.22, 0.92]} />
                <mesh geometry={UNIT_BOX} material={headlightMaterial} scale={[0.16, 0.22, 0.34]} position={[CAR_LENGTH / 2 + 0.02, 1.22, -0.92]} />
              </>
            ) : null}
          </group>

          {insideThisTrain ? (
            <TrainInterior
              trainId={trainId}
              leadingCab={car === 0}
              tailWall={car === 2}
            />
          ) : null}
        </group>
      ))}
    </group>
  );
}

export function TrainLayer() {
  const trainIds = useMemo(() => fleet.trains.map((train) => train.id), []);
  return (
    <group>
      {trainIds.map((id) => (
        <TrainEntity key={id} trainId={id} />
      ))}
    </group>
  );
}
