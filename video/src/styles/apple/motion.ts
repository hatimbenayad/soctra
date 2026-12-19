import { Easing, interpolate, spring } from "remotion";

const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

/** Signature Apple easing curves for deterministic time-based tracks. */
export const APPLE_CURVES = {
  easeOut: Easing.bezier(0.16, 1, 0.3, 1),
  easeInOut: Easing.bezier(0.25, 0.1, 0.25, 1),
  sharpSettle: Easing.bezier(0.22, 1, 0.36, 1),
} as const;

export type AppleSpringPreset = "ui" | "hardware" | "subtlePop";

const SPRING_CONFIGS: Record<AppleSpringPreset, { damping: number; stiffness: number; mass: number }> = {
  // Critically damped, crisp UI settle (zero cartoon bounce)
  ui: { damping: 28, stiffness: 190, mass: 0.9 },
  // Heavier inertia for devices, mockups, and focal surfaces
  hardware: { damping: 24, stiffness: 110, mass: 1.35 },
  // Minimal tactile ~3-4% overshoot for numbers and key badges
  subtlePop: { damping: 18, stiffness: 185, mass: 1.0 },
};

/** Physics-based Apple spring with delay in frames. */
export function appleSpring(
  frame: number,
  fps: number,
  options: { delay?: number; preset?: AppleSpringPreset; durationInFrames?: number } = {},
): number {
  const { delay = 0, preset = "ui", durationInFrames } = options;
  return spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: SPRING_CONFIGS[preset],
    durationInFrames,
  });
}

/** Convert millisecond stagger intervals (60-120ms) cleanly to frames at any fps. */
export function staggerFrames(index: number, stepMs = 85, fps = 30): number {
  return Math.round((index * stepMs * fps) / 1000);
}

/**
 * Apple blur-to-sharp + subtle upward rise.
 * Snaps blur strictly to `none` once settled to keep headless CPU renders fast.
 */
export function blurFocusReveal(frame: number, fps: number, delay = 0, risePx = 22) {
  const settleFrames = Math.max(8, Math.round(fps * 0.42));
  const local = Math.max(0, frame - delay);
  const p = interpolate(local, [0, settleFrames], [0, 1], {
    ...CLAMP,
    easing: APPLE_CURVES.easeOut,
  });
  const blurVal = local >= settleFrames ? 0 : interpolate(local, [0, settleFrames * 0.85], [10, 0], CLAMP);
  return {
    opacity: interpolate(p, [0, 0.42], [0, 1], CLAMP),
    y: interpolate(p, [0, 1], [risePx, 0], CLAMP),
    scale: interpolate(p, [0, 1], [0.975, 1], CLAMP),
    filter: blurVal > 0.25 ? `blur(${blurVal.toFixed(1)}px)` : "none",
    progress: p,
  };
}

/** Slow, calm keynote push-in drift over a scene's duration. */
export function cinematicPush(frame: number, durationInFrames: number, from = 0.96, to = 1.025): number {
  return interpolate(frame, [0, Math.max(1, durationInFrames)], [from, to], {
    ...CLAMP,
    easing: APPLE_CURVES.easeInOut,
  });
}

/** Subtle parallax offset for foreground vs background layers. */
export function parallaxDrift(frame: number, durationInFrames: number, distancePx = 18): number {
  return interpolate(frame, [0, Math.max(1, durationInFrames)], [distancePx * 0.5, -distancePx * 0.5], {
    ...CLAMP,
    easing: APPLE_CURVES.easeInOut,
  });
}

/** Specular highlight sweep progress (-0.4 to 1.4 across an object surface). */
export function specularSweep(frame: number, fps: number, delay = 6, durationSec = 1.15): number {
  const span = Math.max(12, Math.round(fps * durationSec));
  return interpolate(frame, [delay, delay + span], [-0.45, 1.45], {
    ...CLAMP,
    easing: APPLE_CURVES.easeInOut,
  });
}

/** Smooth count-up curve for Apple spec stats. */
export function easedCountProgress(frame: number, fps: number, delay = 4, durationSec = 1.0): number {
  const span = Math.max(12, Math.round(fps * durationSec));
  return interpolate(frame, [delay, delay + span], [0, 1], {
    ...CLAMP,
    easing: APPLE_CURVES.easeOut,
  });
}
