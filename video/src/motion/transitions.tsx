import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { EASE_IN_CUBIC, EASE_OUT_CUBIC, MOTION_CLAMP, SPRING_CARD, springWithPreset } from "./physics";

/**
 * Velocity-matched scene enter/exit transition wrapper:
 * enter decelerates cleanly (`easeOut`) from blur + slight scale-in;
 * exit accelerates smoothly (`easeIn`) with subtle upward drift + blur.
 */
export const SceneTransitionShell: React.FC<{
  children: React.ReactNode;
  enterFrames?: number;
  exitFrames?: number;
  pushFrom?: number;
  pushTo?: number;
  maxBlurPx?: number;
  direction?: "up" | "left";
}> = ({
  children,
  enterFrames = 10,
  exitFrames = 7,
  pushFrom = 0.985,
  pushTo = 1.032,
  maxBlurPx = 7,
  direction = "up",
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const enterP = springWithPreset(frame, fps, 0, SPRING_CARD);
  const enterBlur = interpolate(frame, [0, Math.max(1, enterFrames)], [maxBlurPx, 0], {
    ...MOTION_CLAMP,
    easing: EASE_OUT_CUBIC,
  });
  const enterShift = interpolate(enterP, [0, 1], [26, 0], MOTION_CLAMP);
  const enterOpacity = interpolate(frame, [0, Math.max(1, Math.round(enterFrames * 0.6))], [0, 1], {
    ...MOTION_CLAMP,
    easing: EASE_OUT_CUBIC,
  });

  const exitStart = Math.max(enterFrames + 2, durationInFrames - exitFrames);
  const exitProgress =
    exitFrames > 0
      ? interpolate(frame, [exitStart, durationInFrames], [0, 1], {
          ...MOTION_CLAMP,
          easing: EASE_IN_CUBIC,
        })
      : 0;
  const exitShift = interpolate(exitProgress, [0, 1], [0, -18], MOTION_CLAMP);
  const exitBlur = exitProgress * maxBlurPx * 0.85;
  const exitOpacity = 1 - exitProgress;

  const scale = interpolate(frame, [0, Math.max(1, durationInFrames)], [pushFrom, pushTo], MOTION_CLAMP);
  const totalBlur = Math.max(enterBlur, exitBlur);
  const totalShift = enterShift + exitShift;
  const transform =
    direction === "left"
      ? `translate3d(${totalShift.toFixed(1)}px, 0, 0) scale(${scale.toFixed(4)})`
      : `translate3d(0, ${totalShift.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        opacity: enterOpacity * exitOpacity,
        transform,
        filter: totalBlur > 0.35 ? `blur(${totalBlur.toFixed(1)}px)` : undefined,
        transformOrigin: "center center",
        willChange: "transform, opacity, filter",
      }}
    >
      {children}
    </div>
  );
};

/**
 * Circular iris `clip-path` transition used when `invert` flips light <-> dark,
 * replacing harsh 1-frame background snaps with a crisp editorial sweep.
 */
export const ThemeFlipIris: React.FC<{
  activeFlip: boolean;
  startFrame: number;
  durationFrames?: number;
  children: React.ReactNode;
}> = ({ activeFlip, startFrame, durationFrames = 14, children }) => {
  const frame = useCurrentFrame();
  if (!activeFlip) {
    return <>{children}</>;
  }
  const p = interpolate(frame, [startFrame, startFrame + Math.max(1, durationFrames)], [0, 1], {
    ...MOTION_CLAMP,
    easing: EASE_OUT_CUBIC,
  });
  const radius = interpolate(p, [0, 1], [8, 155], MOTION_CLAMP);
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        clipPath: p >= 0.995 ? undefined : `circle(${radius.toFixed(1)}% at 50% 42%)`,
      }}
    >
      {children}
    </div>
  );
};
