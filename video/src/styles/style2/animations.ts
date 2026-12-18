import { Easing, interpolate, spring } from "remotion";

const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

/** Critically damped studio spring: zero bounce or cartoon wobble. */
export function smoothSpring(frame: number, fps: number, delay = 0, durationInFrames?: number): number {
  return spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping: 200, stiffness: 120, mass: 1 },
    durationInFrames,
  });
}

/** Masked upward typography entrance. */
export function maskRise(frame: number, fps: number, delay = 0, distance = 90) {
  const p = smoothSpring(frame, fps, delay);
  return {
    y: interpolate(p, [0, 1], [distance, 0], CLAMP),
    opacity: interpolate(p, [0, 0.35], [0, 1], CLAMP),
    progress: p,
  };
}

/** Soft fade + subtle positional glide (ideal for mockups and editorial blocks). */
export function softSlideIn(frame: number, fps: number, delay = 0, dx = 0, dy = 28) {
  const p = smoothSpring(frame, fps, delay);
  return {
    x: interpolate(p, [0, 1], [dx, 0], CLAMP),
    y: interpolate(p, [0, 1], [dy, 0], CLAMP),
    scale: interpolate(p, [0, 1], [0.97, 1], CLAMP),
    opacity: interpolate(p, [0, 0.45], [0, 1], CLAMP),
  };
}

/** Subtle vertical studio float for screenshots and product mockups. */
export function gentleFloat(frame: number, speed = 28, amplitude = 7): number {
  return Math.sin(frame / speed) * amplitude;
}

/** Controlled rule/bar progress with cubic bezier settle. */
export function ruleDrawProgress(frame: number, delay = 4, spanFrames = 18): number {
  return interpolate(frame, [delay, delay + spanFrames], [0, 1], {
    ...CLAMP,
    easing: Easing.out(Easing.cubic),
  });
}
