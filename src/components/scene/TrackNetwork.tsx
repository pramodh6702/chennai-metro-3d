"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { LINES, type MetroLine } from "@/data/lines";
import { sampleAtDistance } from "@/sim/route";
import { SCENE_THEME } from "@/scene/theme";

const VECTOR_UP = new THREE.Vector3(0, 1, 0);

function decimate(line: MetroLine): { x: number; z: number }[] {
  const stride = Math.max(1, Math.round(18 / line.route.sampleSpacing));
  const points = line.route.points.filter((_, index) => index % stride === 0);
  const last = line.route.points[line.route.points.length - 1];
  if (last) points.push(last);
  return points;
}

function offsetPolyline(points: { x: number; z: number }[], offset: number): THREE.Vector3[] {
  return points.map((point, index) => {
    const previous = points[Math.max(0, index - 1)] as { x: number; z: number };
    const next = points[Math.min(points.length - 1, index + 1)] as { x: number; z: number };
    const heading = Math.atan2(next.z - previous.z, next.x - previous.x);
    return new THREE.Vector3(
      point.x - Math.sin(heading) * offset,
      0,
      point.z + Math.cos(heading) * offset,
    );
  });
}

function LineTrack({ line }: { line: MetroLine }) {
  const dim = line.status === "under-construction";
  const pillarRef = useRef<THREE.InstancedMesh>(null);

  const { centre, leftRail, rightRail, railSegments, beamSegments } = useMemo(() => {
    const points = decimate(line);
    const centrePoints = points.map((point) => new THREE.Vector3(point.x, 0, point.z));
    const left = offsetPolyline(points, 0.95);
    const right = offsetPolyline(points, -0.95);
    const segments = Math.max(48, Math.min(1400, Math.round(line.route.length / 26)));
    return {
      centre: new THREE.CatmullRomCurve3(centrePoints, false, "centripetal", 0.5),
      leftRail: new THREE.CatmullRomCurve3(left, false, "centripetal", 0.5),
      rightRail: new THREE.CatmullRomCurve3(right, false, "centripetal", 0.5),
      railSegments: segments,
      beamSegments: Math.max(32, Math.min(900, Math.round(segments * 0.7))),
    };
  }, [line]);

  const beamColor = useMemo(() => {
    const colour = new THREE.Color(line.color);
    return colour.clone().lerp(new THREE.Color("#2b323b"), 0.45).getStyle();
  }, [line.color]);

  const pillars = useMemo(() => {
    const matrices: THREE.Matrix4[] = [];
    const pillarCount = Math.max(2, Math.floor(line.route.length / 420));
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i <= pillarCount; i += 1) {
      const distance = (line.route.length * i) / pillarCount;
      const sample = sampleAtDistance(line.route, distance);
      const height = Math.max(2, line.deckHeight - 1.6);
      matrix.compose(
        new THREE.Vector3(sample.x, height / 2, sample.z),
        quaternion.setFromAxisAngle(VECTOR_UP, -sample.heading),
        scale.set(1, height, 1),
      );
      matrices.push(matrix.clone());
    }
    return matrices;
  }, [line]);

  useLayoutEffect(() => {
    const mesh = pillarRef.current;
    if (!mesh) return;
    pillars.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [pillars]);

  return (
    <group>
      {/* Viaduct beam: a flattened tube keeps the geometry cost tiny. */}
      <mesh position={[0, line.deckHeight - 1.6, 0]} scale={[1, 0.42, 1]}>
        <tubeGeometry args={[centre, beamSegments, 4.6, 7, false]} />
        <meshStandardMaterial
          color={beamColor}
          roughness={0.85}
          metalness={0.08}
          transparent={dim}
          opacity={dim ? 0.38 : 1}
        />
      </mesh>

      {[leftRail, rightRail].map((curve, index) => (
        <mesh key={index} position={[0, line.deckHeight + 0.55, 0]}>
          <tubeGeometry args={[curve, railSegments, 0.16, 4, false]} />
          <meshStandardMaterial
            color={SCENE_THEME.rail}
            roughness={0.35}
            metalness={0.7}
            transparent={dim}
            opacity={dim ? 0.42 : 1}
          />
        </mesh>
      ))}

      <instancedMesh
        ref={pillarRef}
        args={[undefined, undefined, pillars.length]}
        frustumCulled={false}
      >
        <cylinderGeometry args={[1.15, 1.35, 1, 6]} />
        <meshStandardMaterial
          color={SCENE_THEME.pillar}
          roughness={0.9}
          transparent={dim}
          opacity={dim ? 0.3 : 1}
        />
      </instancedMesh>
    </group>
  );
}

export function TrackNetwork() {
  return (
    <group>
      {LINES.map((line) => (
        <LineTrack key={line.id} line={line} />
      ))}
    </group>
  );
}
