import React from "react";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { VISUAL_THEME, type VisualAccentTokens } from "./theme";

/**
 * Cinematic ambient backdrop for Mode 6 (Nano Banana Visual Storyteller):
 * - Deep studio canvas (or warm ivory on inverted scenes)
 * - Slow-drifting studio radial glow tied to the active scene accent
 * - Subtle hairline grid & film grain
 */
export const VisualStage: React.FC<{
  accent: VisualAccentTokens;
  inverted?: boolean;
  children?: React.ReactNode;
}> = ({ accent, inverted = false, children }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const t = VISUAL_THEME[inverted ? "light" : "dark"];

  const glowX = 50 + Math.sin(frame / 45) * 8;
  const glowY = 44 + Math.cos(frame / 55) * 6;
  const gridShift = interpolate(frame, [0, Math.max(1, durationInFrames)], [0, -24], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: t.bg, overflow: "hidden" }}>
      {/* Ambient accent studio spotlight */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at ${glowX}% ${glowY}%, ${accent.glow} 0%, ${accent.soft} 34%, transparent 72%)`,
        }}
      />

      {/* Fine drifting technical grid */}
      <AbsoluteFill
        style={{
          backgroundImage: `
            linear-gradient(to right, ${t.gridLine} 1px, transparent 1px),
            linear-gradient(to bottom, ${t.gridLine} 1px, transparent 1px)
          `,
          backgroundSize: "40px 40px",
          backgroundPosition: `${gridShift}px ${gridShift * 0.6}px`,
        }}
      />

      {/* Subtle film grain */}
      <AbsoluteFill
        style={{
          backgroundImage: `url(${staticFile("grain.png")})`,
          backgroundSize: 256,
          opacity: inverted ? 0.05 : 0.075,
          mixBlendMode: inverted ? "multiply" : "overlay",
          pointerEvents: "none",
        }}
      />

      {/* Edge vignette */}
      <AbsoluteFill
        style={{
          background: inverted
            ? "radial-gradient(ellipse at 50% 45%, transparent 60%, rgba(20,18,15,0.12) 100%)"
            : "radial-gradient(ellipse at 50% 45%, transparent 52%, rgba(0,0,0,0.58) 100%)",
          pointerEvents: "none",
        }}
      />

      {children}
    </AbsoluteFill>
  );
};
