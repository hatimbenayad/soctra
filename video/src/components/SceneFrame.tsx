import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp, springAt } from "../anim";

const EXIT_FRAMES = 10;

/** Wraps a scene with a smooth enter (slide + scale + fade) and exit (lift + fade). */
export const SceneFrame: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const enter = springAt(frame, fps, 0, 18, 120);
  const exit = interpolate(frame, [durationInFrames - EXIT_FRAMES, durationInFrames], [0, 1], clamp);

  const opacity = Math.min(1, enter) * (1 - exit);
  const translateY = interpolate(enter, [0, 1], [70, 0]) + interpolate(exit, [0, 1], [0, -60]);
  const scale = interpolate(enter, [0, 1], [0.95, 1]) * interpolate(exit, [0, 1], [1, 0.97]);

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        opacity,
        transform: `translateY(${translateY}px) scale(${scale})`,
      }}
    >
      {children}
    </div>
  );
};
