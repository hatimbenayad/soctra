import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { smoothSpring } from "./animations";

/**
 * Controlled Swiss editorial transition between scenes:
 * clean vertical settle in + smooth fade-out near end, never dizzying or bouncy.
 */
export const EditorialTransition: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const enterP = smoothSpring(frame, fps, 0);
  const enterY = interpolate(enterP, [0, 1], [24, 0]);
  const enterOpacity = interpolate(frame, [0, 7], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const fadeStart = Math.max(8, durationInFrames - 7);
  const exitOpacity = interpolate(frame, [fadeStart, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const exitY = interpolate(frame, [fadeStart, durationInFrames], [0, -14], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  // Continuous subtle editorial camera push across the scene
  const studioScale = interpolate(frame, [0, Math.max(1, durationInFrames)], [1, 1.032], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        opacity: enterOpacity * exitOpacity,
        transform: `translateY(${enterY + exitY}px) scale(${studioScale})`,
        transformOrigin: "center center",
      }}
    >
      {children}
    </div>
  );
};
