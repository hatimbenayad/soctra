import React from "react";
import { noise2D } from "@remotion/noise";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { sampleAudioEnergy } from "../../utils/audioEnvelope";
import { VISUAL_THEME, type VisualAccentTokens } from "./theme";

/**
 * Cinematic ambient backdrop for Mode 6 (Nano Banana Visual Storyteller):
 * - Deep studio canvas (or warm ivory on inverted scenes)
 * - Slow noise2D-drifting, audio-reactive studio radial glow tied to the active scene accent
 * - Subtle hairline grid & film grain
 */
export const VisualStage: React.FC<{
  accent: VisualAccentTokens;
  inverted?: boolean;
  audioEnvelope?: number[];
  children?: React.ReactNode;
}> = ({ accent, inverted = false, audioEnvelope, children }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = VISUAL_THEME[inverted ? "light" : "dark"];
  const sec = frame / Math.max(1, fps);
  const energy = sampleAudioEnergy(audioEnvelope, frame, 0);

  const glowX = 50 + noise2D("m6-gx", sec * 0.22, 0.1) * 10;
  const glowY = 44 + noise2D("m6-gy", 0.4, sec * 0.18) * 8;
  const glowStop = 34 + energy * 14;
  const gridShift = interpolate(frame, [0, Math.max(1, durationInFrames)], [0, -28], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: t.bg, overflow: "hidden" }}>
      {/* Audio-reactive ambient accent studio spotlight */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at ${glowX.toFixed(1)}% ${glowY.toFixed(1)}%, ${accent.glow} 0%, ${accent.soft} ${glowStop.toFixed(1)}%, transparent 74%)`,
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
