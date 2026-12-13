"use client";

import { useMemo } from "react";
import { LANDMARKS, type Landmark } from "@/data/landmarks";
import { projectToScene } from "@/lib/geo";
import { getLabelTexture } from "@/scene/labels";

const PARK_TREES: { x: number; z: number; r: number }[] = [
  { x: -32, z: -18, r: 5.4 },
  { x: -18, z: -30, r: 6.2 },
  { x: -4, z: -14, r: 4.8 },
  { x: 14, z: -26, r: 6.8 },
  { x: 30, z: -12, r: 5.2 },
  { x: 38, z: 8, r: 6.4 },
  { x: 22, z: 22, r: 5.6 },
  { x: 4, z: 30, r: 6.9 },
  { x: -14, z: 24, r: 5.1 },
  { x: -34, z: 10, r: 6.3 },
  { x: -26, z: 34, r: 4.9 },
  { x: 30, z: 34, r: 5.8 },
  { x: 8, z: 2, r: 7.2 },
  { x: -10, z: 4, r: 5.5 },
];

function LandmarkLabel({ landmark, height }: { landmark: Landmark; height: number }) {
  const { texture, aspect } = useMemo(
    () => getLabelTexture(landmark.name, { accent: "#f1c445", badge: "LANDMARK" }),
    [landmark.name],
  );
  const local = projectToScene({ lat: landmark.lat, lon: landmark.lon });
  const spriteHeight = 6;
  return (
    <sprite position={[local.x, height + 8, local.z]} scale={[spriteHeight * aspect, spriteHeight, 1]}>
      <spriteMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
    </sprite>
  );
}

function Temple() {
  return (
    <group>
      <mesh position={[0, 0.8, 0]}>
        <boxGeometry args={[34, 1.6, 34]} />
        <meshStandardMaterial color="#a9794d" roughness={0.85} />
      </mesh>
      <mesh position={[0, 4, 0]}>
        <boxGeometry args={[26, 5, 26]} />
        <meshStandardMaterial color="#c98f5a" roughness={0.8} />
      </mesh>
      <mesh position={[0, 9, 0]}>
        <boxGeometry args={[19, 5, 19]} />
        <meshStandardMaterial color="#d9a36a" roughness={0.8} />
      </mesh>
      <mesh position={[0, 13.7, 0]}>
        <boxGeometry args={[12.5, 4.4, 12.5]} />
        <meshStandardMaterial color="#e3b47d" roughness={0.78} />
      </mesh>
      <mesh position={[0, 17.4, 0]}>
        <boxGeometry args={[7, 3.4, 7]} />
        <meshStandardMaterial color="#efc28e" roughness={0.75} />
      </mesh>
      <mesh position={[0, 20.2, 0]}>
        <coneGeometry args={[4.6, 4.2, 4]} />
        <meshStandardMaterial color="#b7794a" roughness={0.8} />
      </mesh>
      <mesh position={[0, 22.7, 0]}>
        <cylinderGeometry args={[0.25, 0.45, 1.6, 6]} />
        <meshStandardMaterial color="#f1c445" metalness={0.85} roughness={0.3} />
      </mesh>
      <mesh position={[0, 24, 0]}>
        <sphereGeometry args={[0.7, 10, 8]} />
        <meshStandardMaterial color="#f1c445" metalness={0.9} roughness={0.25} />
      </mesh>
    </group>
  );
}

function Civic() {
  return (
    <group>
      <mesh position={[0, 0.7, 0]}>
        <boxGeometry args={[48, 1.4, 32]} />
        <meshStandardMaterial color="#b9c4cf" roughness={0.9} />
      </mesh>
      <mesh position={[0, 6.5, 0]}>
        <boxGeometry args={[40, 11, 24]} />
        <meshStandardMaterial color="#e8e2d5" roughness={0.75} />
      </mesh>
      {[-15, -9, -3, 3, 9, 15].map((x) => (
        <mesh key={x} position={[x, 6, 12.4]}>
          <cylinderGeometry args={[0.7, 0.8, 9, 8]} />
          <meshStandardMaterial color="#f4efe3" roughness={0.7} />
        </mesh>
      ))}
      <mesh position={[0, 14, 0]}>
        <cylinderGeometry args={[7, 7, 4, 16]} />
        <meshStandardMaterial color="#ded6c6" roughness={0.7} />
      </mesh>
      <mesh position={[0, 18.2, 0]}>
        <sphereGeometry args={[7.1, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#c9d3dc" roughness={0.55} metalness={0.15} />
      </mesh>
      <mesh position={[0, 26, 0]}>
        <cylinderGeometry args={[0.35, 0.5, 3, 8]} />
        <meshStandardMaterial color="#f1c445" metalness={0.8} roughness={0.3} />
      </mesh>
    </group>
  );
}

function Port() {
  const containers = [
    { x: -18, z: -6, color: "#b45309" },
    { x: -4, z: 4, color: "#1d4ed8" },
    { x: 10, z: -4, color: "#047857" },
    { x: 22, z: 6, color: "#be123c" },
  ];
  return (
    <group>
      <mesh position={[0, 1, 0]}>
        <boxGeometry args={[56, 2, 40]} />
        <meshStandardMaterial color="#3f4753" roughness={0.9} />
      </mesh>
      {containers.map((container) => (
        <mesh key={`${container.x}:${container.z}`} position={[container.x, 4.4, container.z]}>
          <boxGeometry args={[11, 5.2, 5]} />
          <meshStandardMaterial color={container.color} roughness={0.7} metalness={0.25} />
        </mesh>
      ))}
      {[-22, 16].map((x) => (
        <group key={x} position={[x, 0, -12]}>
          <mesh position={[0, 12, 0]}>
            <boxGeometry args={[1.6, 24, 1.6]} />
            <meshStandardMaterial color="#e2b13c" metalness={0.45} roughness={0.55} />
          </mesh>
          <mesh position={[0, 23, 1]}>
            <boxGeometry args={[1.4, 1.4, 22]} />
            <meshStandardMaterial color="#e2b13c" metalness={0.45} roughness={0.55} />
          </mesh>
          <mesh position={[0, 17, -8]}>
            <boxGeometry args={[1.2, 5, 1.2]} />
            <meshStandardMaterial color="#e2b13c" metalness={0.45} roughness={0.55} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Park() {
  return (
    <group>
      <mesh position={[0, 0.08, 0]}>
        <boxGeometry args={[110, 0.16, 90]} />
        <meshStandardMaterial color="#173a22" roughness={1} />
      </mesh>
      {PARK_TREES.map((tree) => (
        <group key={`${tree.x}:${tree.z}`} position={[tree.x, 0, tree.z]}>
          <mesh position={[0, tree.r * 0.6, 0]}>
            <cylinderGeometry args={[0.5, 0.75, tree.r * 1.2, 5]} />
            <meshStandardMaterial color="#4a3520" roughness={0.95} />
          </mesh>
          <mesh position={[0, tree.r * 1.9, 0]}>
            <icosahedronGeometry args={[tree.r, 0]} />
            <meshStandardMaterial color="#235c33" roughness={0.95} flatShading />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Beach() {
  const palms = [
    { x: -26, z: -16 },
    { x: -12, z: 18 },
    { x: 10, z: -20 },
    { x: 26, z: 12 },
    { x: 38, z: -6 },
  ];
  return (
    <group>
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[120, 0.1, 46]} />
        <meshStandardMaterial color="#c8b184" roughness={0.98} />
      </mesh>
      {palms.map((palm) => (
        <group key={`${palm.x}:${palm.z}`} position={[palm.x, 0, palm.z]}>
          <mesh position={[0, 3.2, 0]}>
            <cylinderGeometry args={[0.28, 0.42, 6.4, 5]} />
            <meshStandardMaterial color="#5a4128" roughness={0.9} />
          </mesh>
          {[0, 1, 2, 3, 4].map((leaf) => (
            <mesh
              key={leaf}
              position={[Math.cos((leaf / 5) * Math.PI * 2) * 1.6, 6.6, Math.sin((leaf / 5) * Math.PI * 2) * 1.6]}
              rotation={[0.5, (leaf / 5) * Math.PI * 2, 0]}
            >
              <coneGeometry args={[1.1, 4.6, 4]} />
              <meshStandardMaterial color="#2d6a3a" roughness={0.9} flatShading />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position={[0, 1.8, -12]}>
        <boxGeometry args={[5, 3.6, 5]} />
        <meshStandardMaterial color="#e8e2d5" roughness={0.8} />
      </mesh>
      <mesh position={[0, 3.9, -12]} rotation={[0, 0, Math.PI / 4]}>
        <coneGeometry args={[4.4, 2.2, 4]} />
        <meshStandardMaterial color="#b45309" roughness={0.8} />
      </mesh>
    </group>
  );
}

function Lighthouse() {
  return (
    <group>
      <mesh position={[0, 1, 0]}>
        <cylinderGeometry args={[8, 9, 2, 10]} />
        <meshStandardMaterial color="#d7d2c6" roughness={0.9} />
      </mesh>
      <mesh position={[0, 21, 0]}>
        <cylinderGeometry args={[2.2, 3.2, 40, 10]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.65} />
      </mesh>
      {[10, 22, 34].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <cylinderGeometry args={[2.72 - (y / 40) * 0.7, 2.86 - (y / 40) * 0.7, 3.4, 10]} />
          <meshStandardMaterial color="#d23b2f" roughness={0.65} />
        </mesh>
      ))}
      <mesh position={[0, 42, 0]}>
        <cylinderGeometry args={[2.6, 2.6, 1.1, 10]} />
        <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh position={[0, 43.4, 0]}>
        <sphereGeometry args={[2, 12, 10]} />
        <meshStandardMaterial color="#fff3c4" emissive="#fde68a" emissiveIntensity={2.1} />
      </mesh>
      <mesh position={[0, 44.7, 0]}>
        <coneGeometry args={[2.8, 2.4, 10]} />
        <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.5} />
      </mesh>
      <pointLight position={[0, 43.4, 0]} color="#fef3c7" intensity={120} distance={220} />
    </group>
  );
}

function Memorial() {
  return (
    <group>
      <mesh position={[0, 0.8, 0]}>
        <boxGeometry args={[52, 1.6, 38]} />
        <meshStandardMaterial color="#b8b2a4" roughness={0.9} />
      </mesh>
      <mesh position={[0, 4.4, 0]}>
        <boxGeometry args={[40, 5.6, 28]} />
        <meshStandardMaterial color="#ddd6c7" roughness={0.8} />
      </mesh>
      <mesh position={[0, 9.6, 0]}>
        <boxGeometry args={[26, 4.8, 18]} />
        <meshStandardMaterial color="#eae4d6" roughness={0.78} />
      </mesh>
      <mesh position={[0, 13.6, 0]}>
        <sphereGeometry args={[8, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#c9bea8" roughness={0.7} />
      </mesh>
      <mesh position={[0, 21, 0]}>
        <cylinderGeometry args={[0.4, 0.6, 3, 8]} />
        <meshStandardMaterial color="#f1c445" metalness={0.8} roughness={0.3} />
      </mesh>
      {[-14, 14].map((x) => (
        <mesh key={x} position={[x, 4.6, 18]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[4.2, 0.7, 8, 18]} />
          <meshStandardMaterial color="#8c8270" roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

function LandmarkModel({ landmark }: { landmark: Landmark }) {
  switch (landmark.kind) {
    case "temple":
      return <Temple />;
    case "civic":
      return <Civic />;
    case "port":
      return <Port />;
    case "park":
      return <Park />;
    case "beach":
      return <Beach />;
    case "lighthouse":
      return <Lighthouse />;
    case "memorial":
      return <Memorial />;
    default:
      return null;
  }
}

export function Landmarks() {
  const placements = useMemo(
    () =>
      LANDMARKS.map((landmark) => ({
        landmark,
        point: projectToScene({ lat: landmark.lat, lon: landmark.lon }),
      })),
    [],
  );

  return (
    <group>
      {placements.map(({ landmark, point }) => (
        <group key={landmark.id} position={[point.x, 0, point.z]}>
          <LandmarkModel landmark={landmark} />
          <LandmarkLabel landmark={landmark} height={landmark.heightM} />
        </group>
      ))}
    </group>
  );
}
