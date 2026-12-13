"use client";

import { useEffect, useMemo, useRef, type ComponentRef } from "react";
import { OrbitControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { LINE_BY_ID } from "@/data/lines";
import {
  aerialPose,
  blendPose,
  dampingAlpha,
  driverPose,
  passengerPose,
  type CameraPose,
} from "@/sim/camera";
import { fleet } from "@/sim/fleet";
import { TRAIN_LENGTH_M } from "@/sim/physics";
import { offsetSample } from "@/sim/route";
import {
  createWalkState,
  lookWalk,
  normaliseAngle,
  stepWalk,
  walkCameraPosition,
  type WalkBounds,
  type WalkState,
} from "@/sim/walk";
import { findPlacement } from "@/scene/stationLayout";
import { useMetroStore } from "@/store/useMetroStore";

type OrbitRef = ComponentRef<typeof OrbitControls>;

const WALK_START_ALONG_M = -40;
const WALK_HALF_LENGTH_M = 48;
const WALK_HALF_WIDTH_M = 2.55;
const LOOK_SENSITIVITY = 0.0028;

function canvasElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || target.isContentEditable;
}

export function CameraRig() {
  const camera = useThree((state) => state.camera) as THREE.PerspectiveCamera;
  const gl = useThree((state) => state.gl);
  const controlsRef = useRef<OrbitRef>(null);
  const mode = useMetroStore((state) => state.mode);
  const selectedStationId = useMetroStore((state) => state.selectedStationId);
  const focusedLineId = useMetroStore((state) => state.focusedLineId);
  const activeTrainId = useMetroStore((state) => state.activeTrainId);

  const poseRef = useRef<CameraPose | null>(null);
  const lookRef = useRef(new THREE.Vector3());
  const walkRef = useRef<WalkState | null>(null);
  const boundsRef = useRef<WalkBounds | null>(null);
  const keysRef = useRef(new Set<string>());
  const draggingRef = useRef(false);
  const lastPointer = useRef({ x: 0, y: 0 });
  const fovRef = useRef(50);

  const placement = useMemo(
    () => findPlacement(selectedStationId, focusedLineId),
    [selectedStationId, focusedLineId],
  );

  // Aerial: place the orbit rig around the selected station whenever the user
  // switches back to the aerial camera or picks another station.
  useEffect(() => {
    if (mode !== "aerial" || !placement) return;
    const pose = aerialPose({
      x: placement.track.x,
      z: placement.track.z,
      y: placement.platformY,
    });
    camera.position.set(pose.position.x, pose.position.y, pose.position.z);
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
    fovRef.current = pose.fov;
    poseRef.current = pose;
    lookRef.current.set(pose.target.x, pose.target.y, pose.target.z);
    const controls = controlsRef.current;
    if (controls) {
      controls.target.set(pose.target.x, pose.target.y, pose.target.z);
      controls.update();
    }
  }, [mode, placement, camera]);

  // Walking: start on the platform, a short walk from the fare gates.
  useEffect(() => {
    if (mode !== "walk" || !placement) return;
    const along = WALK_START_ALONG_M;
    const cos = Math.cos(placement.heading);
    const sin = Math.sin(placement.heading);
    const x = placement.platformRight.x + cos * along;
    const z = placement.platformRight.z + sin * along;
    walkRef.current = createWalkState(x, z, placement.platformY, placement.heading);
    boundsRef.current = {
      originX: placement.platformRight.x,
      originZ: placement.platformRight.z,
      heading: placement.heading,
      halfLength: WALK_HALF_LENGTH_M,
      halfWidth: WALK_HALF_WIDTH_M,
    };
    camera.fov = 68;
    camera.updateProjectionMatrix();
    fovRef.current = 68;
  }, [mode, placement, camera]);

  // Walk controls: drag to look, WASD to move, arrow keys to turn.
  useEffect(() => {
    if (mode !== "walk") return;
    const element = gl.domElement;
    const keys = keysRef.current;
    element.style.touchAction = "none";

    const onPointerDown = (event: PointerEvent) => {
      draggingRef.current = true;
      lastPointer.current = { x: event.clientX, y: event.clientY };
      element.setPointerCapture(event.pointerId);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!draggingRef.current || !walkRef.current) return;
      const dx = event.clientX - lastPointer.current.x;
      const dy = event.clientY - lastPointer.current.y;
      lastPointer.current = { x: event.clientX, y: event.clientY };
      walkRef.current = lookWalk(
        walkRef.current,
        -dx * LOOK_SENSITIVITY,
        -dy * LOOK_SENSITIVITY,
      );
    };
    const onPointerUp = (event: PointerEvent) => {
      draggingRef.current = false;
      if (element.hasPointerCapture(event.pointerId)) element.releasePointerCapture(event.pointerId);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (canvasElement(event.target)) return;
      if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "ShiftLeft", "ShiftRight"].includes(event.code)) {
        keysRef.current.add(event.code);
        event.preventDefault();
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      keysRef.current.delete(event.code);
    };
    const onBlur = () => keysRef.current.clear();

    element.addEventListener("pointerdown", onPointerDown);
    element.addEventListener("pointermove", onPointerMove);
    element.addEventListener("pointerup", onPointerUp);
    element.addEventListener("pointercancel", onPointerUp);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);

    return () => {
      element.removeEventListener("pointerdown", onPointerDown);
      element.removeEventListener("pointermove", onPointerMove);
      element.removeEventListener("pointerup", onPointerUp);
      element.removeEventListener("pointercancel", onPointerUp);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      keys.clear();
    };
  }, [mode, gl]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);

    if (mode === "walk") {
      const state = walkRef.current;
      const bounds = boundsRef.current;
      if (!state || !bounds) return;

      const keys = keysRef.current;
      const forward = (keys.has("KeyW") ? 1 : 0) - (keys.has("KeyS") ? 1 : 0);
      const strafe = (keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0);
      const sprint = keys.has("ShiftLeft") || keys.has("ShiftRight");
      const turned = lookWalk(
        state,
        ((keys.has("ArrowLeft") ? 1 : 0) - (keys.has("ArrowRight") ? 1 : 0)) * 1.9 * dt,
        ((keys.has("ArrowUp") ? 1 : 0) - (keys.has("ArrowDown") ? 1 : 0)) * 1.5 * dt,
      );
      walkRef.current = stepWalk(turned, { forward, strafe, sprint }, bounds, dt);

      const position = walkCameraPosition(walkRef.current);
      camera.position.set(position.x, position.y, position.z);
      camera.rotation.order = "YXZ";
      camera.rotation.set(walkRef.current.pitch, walkRef.current.yaw, 0);
      if (Math.abs(camera.fov - 68) > 0.01) {
        camera.fov = 68;
        camera.updateProjectionMatrix();
        fovRef.current = 68;
      }
      return;
    }

    if (mode === "aerial") return;

    // Driver / passenger follow the live mutable fleet every frame.
    const train = (activeTrainId ? fleet.getTrain(activeTrainId) : undefined)
      ?? fleet.trains.find((entry) => entry.lineId === focusedLineId);
    if (!train) return;
    const line = LINE_BY_ID[train.lineId];
    if (!line) return;

    const centre = offsetSample(
      line.route,
      train.s,
      train.direction === 1 ? 0.95 : -0.95,
    );
    const motionHeading = train.direction === 1 ? centre.heading : normaliseAngle(centre.heading + Math.PI);
    const railY = line.deckHeight + 0.55;

    const target =
      mode === "driver"
        ? driverPose({
            x: centre.x,
            z: centre.z,
            heading: motionHeading,
            railY,
            direction: 1,
            trainLengthM: TRAIN_LENGTH_M,
          })
        : passengerPose({
            x: centre.x,
            z: centre.z,
            heading: motionHeading,
            railY,
            direction: 1,
          });

    const previous = poseRef.current;
    const alpha = previous ? dampingAlpha(9, dt) : 1;
    const blended = previous ? blendPose(previous, target, alpha) : target;
    poseRef.current = blended;

    camera.position.set(blended.position.x, blended.position.y, blended.position.z);
    lookRef.current.lerp(
      new THREE.Vector3(blended.target.x, blended.target.y, blended.target.z),
      previous ? dampingAlpha(11, dt) : 1,
    );
    camera.up.set(0, 1, 0);
    camera.lookAt(lookRef.current);

    if (Math.abs(fovRef.current - blended.fov) > 0.15) {
      fovRef.current = blended.fov;
      camera.fov = blended.fov;
      camera.updateProjectionMatrix();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={mode === "aerial"}
      enableDamping
      dampingFactor={0.08}
      minDistance={90}
      maxDistance={4200}
      maxPolarAngle={Math.PI / 2.06}
      screenSpacePanning={false}
    />
  );
}
