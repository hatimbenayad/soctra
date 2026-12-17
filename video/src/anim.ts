import { spring } from "remotion";

/** Shared interpolate options: never extrapolate outside the input range. */
export const clamp = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
} as const;

/** Spring that starts after `delay` frames (0 before it starts). */
export const springAt = (
  frame: number,
  fps: number,
  delay = 0,
  damping = 16,
  stiffness = 140,
): number =>
  spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping, stiffness },
  });

/**
 * Which item of `count` should be "active" at scene progress `t` (0..1).
 * Returns -1 before `from`, so nothing is highlighted while elements are still entering.
 */
export const activeIndex = (t: number, count: number, from = 0.3, to = 0.97): number => {
  if (count <= 0 || t < from) {
    return -1;
  }
  const local = Math.min(0.9999, (t - from) / (to - from));
  return Math.min(count - 1, Math.floor(local * count));
};

export const pad2 = (n: number): string => String(n).padStart(2, "0");
