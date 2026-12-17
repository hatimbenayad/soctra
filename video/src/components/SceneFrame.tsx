import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp, springAt } from "../anim";
import { THEME } from "../theme";

const EXIT_FRAMES = 6;

/** Wraps every scene with overlapping spring enter/exit and continuous camera push-in. */
export const SceneFrame: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const enter = springAt(frame, fps, 0, 12, 200);
  const exit = interpolate(frame, [durationInFrames - EXIT_FRAMES, durationInFrames], [0, 1], clamp);
  const progress = interpolate(frame, [0, Math.max(1, durationInFrames - 1)], [0, 1], clamp);

  // Continuous camera push-in + subtle horizontal parallax drift on every scene
  const camZoom = 1 + progress * THEME.motion.cameraPushIn;
  const camDriftX = Math.sin(progress * Math.PI) * THEME.motion.cameraDriftPx;

  const opacity = Math.min(1, 0.2 + enter * 0.8) * (1 - exit);
  const translateY = interpolate(enter, [0, 1], [65, 0]) + interpolate(exit, [0, 1], [0, -65]);
  const scale = interpolate(enter, [0, 1], [0.92, 1]) * interpolate(exit, [0, 1], [1, 0.95]) * camZoom;

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        opacity,
        transform: `translate3d(${camDriftX}px, ${translateY}px, 0) scale(${scale})`,
      }}
    >
      {children}
    </div>
  );
};
