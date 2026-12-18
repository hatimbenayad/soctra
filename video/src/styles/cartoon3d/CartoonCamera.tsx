import React, { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import type { CameraMotion, CameraShot, Vec3 } from "./types";

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

export function computeShotCamera(params: {
  shot: CameraShot;
  focusWorld: Vec3;
  motion: CameraMotion;
  beatProgress: number;
  allCharacterPositions: Vec3[];
}): { position: Vec3; lookAt: Vec3 } {
  const { shot, focusWorld, motion, beatProgress, allCharacterPositions } = params;
  const smooth = Math.max(0, Math.min(1, beatProgress));

  let target: Vec3 = [focusWorld[0], Math.max(0.7, focusWorld[1]), focusWorld[2]];
  let dist = 4.1;
  let camYOffset = 0.65;
  let angle = 0.18;

  switch (shot) {
    case "establishing":
      target = [0, 1.15, -0.3];
      dist = 6.6;
      camYOffset = 1.9;
      angle = -0.22;
      break;
    case "closeup":
      target = [focusWorld[0], 1.38, focusWorld[2]];
      dist = 2.25;
      camYOffset = 0.22;
      angle = 0.12;
      break;
    case "object_closeup":
      target = [focusWorld[0], Math.max(0.5, focusWorld[1]), focusWorld[2]];
      dist = 2.15;
      camYOffset = 0.55;
      angle = 0.34;
      break;
    case "two_shot": {
      let span = 1.6;
      if (allCharacterPositions.length >= 2) {
        const a = allCharacterPositions[0];
        const b = allCharacterPositions[1];
        target = [(a[0] + b[0]) * 0.5, 1.05, (a[2] + b[2]) * 0.5];
        span = Math.hypot(a[0] - b[0], a[2] - b[2]);
      }
      dist = Math.max(6.2, span * 3.2 + 1.5);
      camYOffset = 0.78;
      angle = 0.0;
      break;
    }
    case "reaction":
      target = [focusWorld[0], 1.28, focusWorld[2]];
      dist = 2.75;
      camYOffset = 0.28;
      angle = -0.24;
      break;
    case "medium":
    default:
      target = [focusWorld[0], 1.08, focusWorld[2]];
      dist = 3.95;
      camYOffset = 0.55;
      angle = 0.18;
      break;
  }

  // Deterministic continuous camera motion inside the shot
  if (motion === "gentle_push") {
    dist -= smooth * 0.42;
  } else if (motion === "pan_left") {
    angle -= smooth * 0.22;
  } else if (motion === "pan_right") {
    angle += smooth * 0.22;
  } else if (motion === "orbit_subtle") {
    angle += Math.sin(smooth * Math.PI) * 0.2;
  }

  const camPos: Vec3 = [
    target[0] + Math.sin(angle) * dist,
    target[1] + camYOffset,
    target[2] + Math.cos(angle) * dist,
  ];
  return { position: camPos, lookAt: target };
}

export const CartoonCamera: React.FC<{
  shot: CameraShot;
  focusWorld: Vec3;
  motion: CameraMotion;
  beatProgress: number;
  allCharacterPositions: Vec3[];
  prevCamera?: { position: Vec3; lookAt: Vec3 };
  transitionAlpha: number; // 0..1 from previous shot into current shot
}> = ({ shot, focusWorld, motion, beatProgress, allCharacterPositions, prevCamera, transitionAlpha }) => {
  const { camera } = useThree();
  const desired = computeShotCamera({ shot, focusWorld, motion, beatProgress, allCharacterPositions });

  const eased = transitionAlpha * transitionAlpha * (3 - 2 * transitionAlpha);
  const pos = prevCamera ? lerpVec3(prevCamera.position, desired.position, eased) : desired.position;
  const look = prevCamera ? lerpVec3(prevCamera.lookAt, desired.lookAt, eased) : desired.lookAt;

  // Apply synchronously on render so headless WebGL captures exact camera pose for the frame
  camera.position.set(pos[0], pos[1], pos[2]);
  camera.lookAt(look[0], look[1], look[2]);
  camera.updateMatrixWorld();

  useEffect(() => {
    camera.position.set(pos[0], pos[1], pos[2]);
    camera.lookAt(look[0], look[1], look[2]);
    camera.updateMatrixWorld();
  }, [camera, pos[0], pos[1], pos[2], look[0], look[1], look[2]]);

  return null;
};
