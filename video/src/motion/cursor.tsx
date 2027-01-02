import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import {
  cubicBezierPoint,
  EASE_IN_OUT_QUART,
  MOTION_CLAMP,
  pressScaleForTarget,
} from "./physics";

export interface CursorWaypoint {
  x: number;
  y: number;
  frame: number;
  click?: boolean;
  arcOffset?: number;
}

/** Computes smooth cubic Bézier cursor coordinates + velocity tilt + click state across waypoints. */
export function sampleCursorWaypoints(
  waypoints: ReadonlyArray<CursorWaypoint>,
  frame: number,
): { x: number; y: number; tiltDeg: number; activeClickFrame?: number } {
  if (!waypoints.length) {
    return { x: 0, y: 0, tiltDeg: 0 };
  }
  if (waypoints.length === 1 || frame <= waypoints[0].frame) {
    return {
      x: waypoints[0].x,
      y: waypoints[0].y,
      tiltDeg: 0,
      activeClickFrame: waypoints[0].click ? waypoints[0].frame : undefined,
    };
  }

  let activeClickFrame: number | undefined;
  for (const wp of waypoints) {
    if (wp.click && frame >= wp.frame && frame <= wp.frame + 18) {
      activeClickFrame = wp.frame;
    }
  }

  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    if (frame >= a.frame && frame <= b.frame) {
      const span = Math.max(1, b.frame - a.frame);
      const rawT = (frame - a.frame) / span;
      const easedT = EASE_IN_OUT_QUART(Math.max(0, Math.min(1, rawT)));

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      // Perpendicular normal for organic arc motion (never straight robotic line).
      const nx = -dy / dist;
      const ny = dx / dist;
      const arc = a.arcOffset ?? Math.min(90, Math.max(-90, dist * 0.16 * (i % 2 === 0 ? 1 : -1)));

      const p1 = { x: a.x + dx * 0.28 + nx * arc, y: a.y + dy * 0.28 + ny * arc };
      const p2 = { x: a.x + dx * 0.72 + nx * arc * 0.65, y: a.y + dy * 0.72 + ny * arc * 0.65 };
      const pos = cubicBezierPoint(easedT, a, p1, p2, b);
      const ahead = cubicBezierPoint(Math.min(1, easedT + 0.04), a, p1, p2, b);
      const vx = ahead.x - pos.x;
      const tiltDeg = Math.max(-10, Math.min(10, vx * 0.35));
      return { x: pos.x, y: pos.y, tiltDeg, activeClickFrame };
    }
  }

  const last = waypoints[waypoints.length - 1];
  return { x: last.x, y: last.y, tiltDeg: 0, activeClickFrame };
}

/**
 * Tactile minimalist cursor with curved Bézier travel, velocity lean, synchronized
 * press compression, and expanding click ripple ring.
 */
export const BezierCursor: React.FC<{
  x: number;
  y: number;
  clickFrame?: number;
  tiltDeg?: number;
  rippleColor?: string;
  size?: number;
}> = ({
  x,
  y,
  clickFrame,
  tiltDeg = 0,
  rippleColor = "#1D4ED8",
  size = 44,
}) => {
  const frame = useCurrentFrame();
  const isClicking = clickFrame !== undefined && frame >= clickFrame && frame <= clickFrame + 18;
  const pressScale = pressScaleForTarget(frame, clickFrame);
  const rippleProgress = isClicking
    ? interpolate(frame, [clickFrame!, clickFrame! + 18], [0, 1], MOTION_CLAMP)
    : 0;
  const secondaryRipple = isClicking
    ? interpolate(frame, [clickFrame! + 3, clickFrame! + 18], [0, 1], MOTION_CLAMP)
    : 0;

  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        pointerEvents: "none",
        zIndex: 50,
      }}
    >
      {isClicking ? (
        <>
          <div
            style={{
              position: "absolute",
              left: -30,
              top: -30,
              width: 60,
              height: 60,
              borderRadius: "50%",
              border: `3px solid ${rippleColor}`,
              opacity: (1 - rippleProgress) * 0.9,
              transform: `scale(${0.35 + rippleProgress * 1.45})`,
            }}
          />
          <div
            style={{
              position: "absolute",
              left: -24,
              top: -24,
              width: 48,
              height: 48,
              borderRadius: "50%",
              backgroundColor: rippleColor,
              opacity: (1 - secondaryRipple) * 0.16,
              transform: `scale(${0.3 + secondaryRipple * 1.15})`,
            }}
          />
        </>
      ) : null}

      <svg
        width={size}
        height={Math.round(size * 1.09)}
        viewBox="0 0 28 32"
        fill="none"
        style={{
          transform: `rotate(${tiltDeg.toFixed(1)}deg) scale(${pressScale})`,
          transformOrigin: "4px 4px",
          filter: "drop-shadow(0 6px 14px rgba(15, 23, 42, 0.28))",
        }}
      >
        <path
          d="M3 2L24 14.5L14.5 17.5L10.5 27.5L3 2Z"
          fill="#111318"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};
