import React from "react";
import { noise2D } from "@remotion/noise";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { CameraFocusSpec } from "../types";
import { EASE_IN_OUT_CUBIC, MOTION_CLAMP } from "./physics";

/**
 * Virtual 2D/2.5D camera rig combining continuous push-in, optional focal pan/zoom,
 * and organic `@remotion/noise` micro-drift (replaces rigid sine-only background wiggle).
 */
export const CameraStage: React.FC<{
  focus?: CameraFocusSpec;
  pushFrom?: number;
  pushTo?: number;
  driftPx?: number;
  seed?: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({
  focus,
  pushFrom = 0.99,
  pushTo = 1.032,
  driftPx = 7,
  seed = "soctra-cam",
  children,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / Math.max(1, fps);
  const progress = interpolate(frame, [0, Math.max(1, durationInFrames)], [0, 1], MOTION_CLAMP);

  const effDrift = focus?.drift ?? driftPx;
  const nx = noise2D(`${seed}-x`, t * 0.35, 0.13) * effDrift;
  const ny = noise2D(`${seed}-y`, 0.27, t * 0.31) * effDrift;
  const nr = noise2D(`${seed}-r`, t * 0.22, 0.71) * (effDrift > 0 ? 0.35 : 0);

  const baseScale = interpolate(progress, [0, 1], [pushFrom, pushTo], MOTION_CLAMP);
  const targetZoom = focus?.zoom ?? 1;
  const focusEase = interpolate(progress, [0.1, 0.55], [0, 1], { ...MOTION_CLAMP, easing: EASE_IN_OUT_CUBIC });
  const zoom = baseScale * interpolate(focusEase, [0, 1], [1, targetZoom], MOTION_CLAMP);

  const fx = (focus?.x ?? 0.5) - 0.5;
  const fy = (focus?.y ?? 0.5) - 0.5;
  const panX = -fx * 220 * focusEase;
  const panY = -fy * 260 * focusEase;

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        transform: `translate3d(${(nx + panX).toFixed(2)}px, ${(ny + panY).toFixed(2)}px, 0) rotate(${nr.toFixed(2)}deg) scale(${zoom.toFixed(4)})`,
        transformOrigin: "center center",
        willChange: "transform",
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/**
 * Depth-aware 2.5D parallax wrapper driven by deterministic noise2D + subtle CSS 3D tilt.
 * Keep depth within [-1, 1] and travel subtle (3–6%) to avoid edge tearing.
 */
export const ParallaxDepthLayer: React.FC<{
  depth?: number; // -1 (far) .. +1 (near)
  travelPx?: number;
  tiltDeg?: number;
  seed?: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({
  depth = 0.5,
  travelPx = 22,
  tiltDeg = 3.5,
  seed = "layer",
  children,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / Math.max(1, fps);
  const prog = interpolate(frame, [0, Math.max(1, durationInFrames)], [-1, 1], {
    ...MOTION_CLAMP,
    easing: EASE_IN_OUT_CUBIC,
  });

  const d = Math.max(-1, Math.min(1, depth));
  const shiftX = (prog * travelPx * 0.65 + noise2D(`${seed}-px`, t * 0.4, 0) * travelPx * 0.35) * d;
  const shiftY = (noise2D(`${seed}-py`, 0, t * 0.36) * travelPx * 0.45 - prog * travelPx * 0.25) * d;
  const rotY = prog * tiltDeg * d;
  const rotX = noise2D(`${seed}-rx`, t * 0.3, 1.1) * (tiltDeg * 0.5) * d;

  return (
    <div
      style={{
        perspective: 1100,
        transformStyle: "preserve-3d",
        ...style,
      }}
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transform: `translate3d(${shiftX.toFixed(2)}px, ${shiftY.toFixed(2)}px, ${(d * 28).toFixed(1)}px) rotateY(${rotY.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg)`,
          willChange: "transform",
        }}
      >
        {children}
      </div>
    </div>
  );
};

/** Fast directional velocity-blur wrapper that resolves cleanly to crisp 0px blur at rest. */
export const MotionBlurBurst: React.FC<{
  enterFrames?: number;
  exitFrames?: number;
  axis?: "x" | "y";
  travelPx?: number;
  maxBlurPx?: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({
  enterFrames = 9,
  exitFrames = 7,
  axis = "y",
  travelPx = 36,
  maxBlurPx = 10,
  children,
  style,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const enter = interpolate(frame, [0, Math.max(1, enterFrames)], [1, 0], MOTION_CLAMP);
  const exitStart = Math.max(enterFrames + 1, durationInFrames - exitFrames);
  const exit = exitFrames > 0 ? interpolate(frame, [exitStart, durationInFrames], [0, 1], MOTION_CLAMP) : 0;
  const burst = Math.max(enter * enter, exit * exit);
  const offset = enter * travelPx - exit * travelPx * 0.7;
  const blur = burst * maxBlurPx;

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        transform: axis === "x" ? `translate3d(${offset.toFixed(1)}px, 0, 0)` : `translate3d(0, ${offset.toFixed(1)}px, 0)`,
        filter: blur > 0.35 ? `blur(${blur.toFixed(1)}px)` : undefined,
        willChange: "transform, filter",
        ...style,
      }}
    >
      {children}
    </div>
  );
};
