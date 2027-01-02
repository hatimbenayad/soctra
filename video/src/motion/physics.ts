import { Easing, interpolate, spring } from "remotion";

export const MOTION_CLAMP = {
  extrapolateLeft: "clamp" as const,
  extrapolateRight: "clamp" as const,
};

/** Mass-differentiated spring presets following tactile UI motion physics. */
export const SPRING_HEAVY = { stiffness: 120, damping: 24, mass: 1.35 } as const;
export const SPRING_CARD = { stiffness: 175, damping: 22, mass: 1.0 } as const;
export const SPRING_SNAPPY = { stiffness: 220, damping: 20, mass: 0.8 } as const;
export const SPRING_CHIP = { stiffness: 260, damping: 16, mass: 0.65 } as const;
export const SPRING_SLAM = { stiffness: 300, damping: 14, mass: 0.9 } as const;

export const EASE_OUT_CUBIC = Easing.out(Easing.cubic);
export const EASE_IN_CUBIC = Easing.in(Easing.cubic);
export const EASE_OUT_EXPO = Easing.out(Easing.exp);
export const EASE_IN_OUT_QUART = Easing.inOut(Easing.poly(4));
export const EASE_IN_OUT_CUBIC = Easing.inOut(Easing.cubic);

export function springWithPreset(
  frame: number,
  fps: number,
  delayFrames: number,
  preset: { stiffness: number; damping: number; mass: number } = SPRING_CARD,
): number {
  return spring({
    frame: Math.max(0, frame - delayFrames),
    fps,
    config: preset,
  });
}

/** Deterministic pure pseudo-random float in [0, 1) (zero Math.random). */
export function seededUnit(seed: number, index = 0): number {
  let n = (Math.imul(seed | 0, 374761393) + Math.imul(index | 0, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** Smooth cubic Bézier point interpolation for curved cursor & prop arcs. */
export function cubicBezierPoint(
  tRaw: number,
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  p3: { x: number; y: number },
): { x: number; y: number } {
  const t = Math.max(0, Math.min(1, tRaw));
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
  };
}

/**
 * Variable-cadence deterministic typing simulating real human keystrokes:
 * slightly varied per-character timing plus brief pauses after punctuation and spaces.
 */
export function typedTextAtFrame(
  text: string,
  frame: number,
  startFrame: number,
  fps: number,
  charsPerSec = 18,
  seed = 7,
): string {
  if (!text) return "";
  const elapsed = Math.max(0, (frame - startFrame) / Math.max(1, fps));
  if (elapsed <= 0) return "";
  const baseStep = 1 / Math.max(4, charsPerSec);

  let acc = 0;
  let visible = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const jitter = (seededUnit(seed, i) - 0.5) * 0.48 * baseStep;
    let extraPause = 0;
    if (ch === "." || ch === "!" || ch === "?" || ch === "\n") extraPause = baseStep * 3.1;
    else if (ch === "," || ch === ";" || ch === ":") extraPause = baseStep * 1.9;
    else if (ch === " " || ch === "/" || ch === "-") extraPause = baseStep * 0.55;
    acc += Math.max(baseStep * 0.42, baseStep + jitter) + extraPause;
    if (elapsed >= acc) {
      visible = i + 1;
    } else {
      break;
    }
  }
  return text.slice(0, visible);
}

/** Realistic bursty progress curve (quick start, micro-pause, surge, crisp settle). */
export function steppedProgress(tRaw: number): number {
  const t = Math.max(0, Math.min(1, tRaw));
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  // Smooth piecewise cubic segments mimicking real installer/scanner telemetry.
  if (t < 0.28) return interpolate(t, [0, 0.28], [0, 0.34], { ...MOTION_CLAMP, easing: EASE_OUT_CUBIC });
  if (t < 0.42) return interpolate(t, [0.28, 0.42], [0.34, 0.40], { ...MOTION_CLAMP, easing: EASE_IN_OUT_CUBIC });
  if (t < 0.78) return interpolate(t, [0.42, 0.78], [0.40, 0.87], { ...MOTION_CLAMP, easing: EASE_OUT_EXPO });
  return interpolate(t, [0.78, 1.0], [0.87, 1.0], { ...MOTION_CLAMP, easing: EASE_OUT_CUBIC });
}

/** Synchronized press compression scale for clicked buttons/targets. */
export function pressScaleForTarget(frame: number, clickFrame: number | undefined): number {
  if (clickFrame === undefined || frame < clickFrame || frame > clickFrame + 14) {
    return 1;
  }
  return interpolate(
    frame,
    [clickFrame, clickFrame + 3, clickFrame + 7, clickFrame + 14],
    [1, 0.91, 1.035, 1],
    { ...MOTION_CLAMP, easing: EASE_OUT_CUBIC },
  );
}
