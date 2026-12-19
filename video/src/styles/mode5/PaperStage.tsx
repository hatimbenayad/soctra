import React from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { DESK_COLORS } from "./theme";

/**
 * Warm ivory graph-paper desk background with subtle square engineering grid,
 * gentle paper grain, and an optional bottom-right custom presenter slot (off by default).
 */
export const PaperStage: React.FC<{
  presenterImage?: string;
  children?: React.ReactNode;
}> = ({ presenterImage, children }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const gridDriftX = interpolate(frame, [0, Math.max(1, durationInFrames)], [0, -18], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const gridDriftY = interpolate(frame, [0, Math.max(1, durationInFrames)], [0, -12], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const bobY = Math.sin(frame / 18) * 5;

  const presenterSrc = presenterImage
    ? presenterImage.startsWith("http://") || presenterImage.startsWith("https://")
      ? presenterImage
      : staticFile(presenterImage)
    : null;

  return (
    <AbsoluteFill style={{ backgroundColor: DESK_COLORS.paper, overflow: "hidden" }}>
      {/* Subtle 28px square engineering graph-paper grid */}
      <AbsoluteFill
        style={{
          backgroundImage: `
            linear-gradient(to right, ${DESK_COLORS.gridLine} 1px, transparent 1px),
            linear-gradient(to bottom, ${DESK_COLORS.gridLine} 1px, transparent 1px)
          `,
          backgroundSize: "28px 28px",
          backgroundPosition: `${gridDriftX}px ${gridDriftY}px`,
        }}
      />

      {/* Tactile fine paper grain texture */}
      <AbsoluteFill
        style={{
          backgroundImage: `url(${staticFile("grain.png")})`,
          backgroundSize: 256,
          opacity: 0.055,
          mixBlendMode: "multiply",
          pointerEvents: "none",
        }}
      />

      {/* Soft warm desk vignette */}
      <AbsoluteFill
        style={{
          background: "radial-gradient(ellipse at 50% 42%, transparent 56%, rgba(80, 68, 50, 0.10) 100%)",
          pointerEvents: "none",
        }}
      />

      {children}

      {/* Optional user-supplied custom presenter avatar (hidden by default) */}
      {presenterSrc ? (
        <div
          style={{
            position: "absolute",
            right: 26,
            bottom: 0,
            width: 340,
            transform: `translateY(${bobY}px)`,
            pointerEvents: "none",
            zIndex: 25,
          }}
        >
          <Img
            src={presenterSrc}
            alt="Presenter"
            style={{ width: "100%", height: "auto", display: "block", filter: "drop-shadow(0 16px 28px rgba(0,0,0,0.18))" }}
          />
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
