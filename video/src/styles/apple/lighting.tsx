import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { APPLE_CURVES, specularSweep } from "./motion";
import { APPLE_TOKENS, type AppleAccentTokens } from "./theme";

/**
 * Obsidian / Alabaster Apple studio stage with a single, restrained radial glow.
 * Uses pure CSS radial-gradients (no heavy SVG/Gaussian filters) for fast CPU rendering.
 */
export const AppleStudioStage: React.FC<{
  accent: AppleAccentTokens;
  inverted?: boolean;
  glowX?: number;
  glowY?: number;
  children?: React.ReactNode;
}> = ({ accent, inverted = false, glowX = 50, glowY = 38, children }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const surface = inverted ? APPLE_TOKENS.light : APPLE_TOKENS.dark;

  const driftX = interpolate(frame, [0, Math.max(1, durationInFrames)], [glowX - 5, glowX + 5], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: APPLE_CURVES.easeInOut,
  });
  const driftY = interpolate(frame, [0, Math.max(1, durationInFrames)], [glowY + 3, glowY - 3], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: APPLE_CURVES.easeInOut,
  });

  return (
    <AbsoluteFill
      style={{
        background: inverted
          ? `linear-gradient(180deg, ${surface.bg} 0%, ${surface.bgDeep} 100%)`
          : `radial-gradient(1100px 1400px at 50% 0%, #0D0E14 0%, ${surface.bg} 72%)`,
        overflow: "hidden",
      }}
    >
      {/* Single soft single-hue accent glow behind focal subject */}
      <AbsoluteFill
        style={{
          background: inverted
            ? `radial-gradient(760px 640px at ${driftX}% ${driftY}%, ${accent.glowOuter}, transparent 70%)`
            : `radial-gradient(840px 720px at ${driftX}% ${driftY}%, ${accent.glow}, ${accent.glowOuter} 45%, transparent 74%)`,
        }}
      />

      {/* Subtle studio vignette */}
      {!inverted ? (
        <AbsoluteFill
          style={{
            background: "radial-gradient(ellipse at center, transparent 48%, rgba(0,0,0,0.68) 100%)",
          }}
        />
      ) : null}

      {children}
    </AbsoluteFill>
  );
};

/**
 * Simulated Apple frosted-glass container with specular top rim and animated light sweep.
 * Avoids slow Chromium `backdrop-filter: blur()`.
 */
export const AppleGlassSurface: React.FC<{
  inverted?: boolean;
  highlighted?: boolean;
  accent?: AppleAccentTokens;
  borderRadius?: number;
  padding?: string;
  sweepDelay?: number;
  style?: React.CSSProperties;
  children: React.ReactNode;
}> = ({
  inverted = false,
  highlighted = false,
  accent,
  borderRadius = 28,
  padding = "32px 34px",
  sweepDelay = 8,
  style,
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const surface = inverted ? APPLE_TOKENS.light : APPLE_TOKENS.dark;
  const sweepPos = specularSweep(frame, fps, sweepDelay, 1.25);
  const sweepPct = sweepPos * 100;

  return (
    <div
      style={{
        position: "relative",
        borderRadius,
        padding,
        overflow: "hidden",
        background: highlighted ? surface.glassFillElevated : surface.glassFill,
        border: `1.5px solid ${highlighted && accent ? accent.border : surface.glassBorder}`,
        boxShadow:
          highlighted && accent && !inverted
            ? `${surface.shadow}, 0 0 48px ${accent.glowOuter}`
            : surface.shadow,
        ...style,
      }}
    >
      {/* Top crisp specular hairline */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: "8%",
          right: "8%",
          height: 1.5,
          background: `linear-gradient(90deg, transparent 0%, ${surface.glassTopRim} 50%, transparent 100%)`,
          pointerEvents: "none",
        }}
      />
      {/* Sweeping specular reflection sheen */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: inverted
            ? `linear-gradient(115deg, transparent ${sweepPct - 14}%, rgba(255,255,255,0.65) ${sweepPct}%, transparent ${sweepPct + 14}%)`
            : `linear-gradient(115deg, transparent ${sweepPct - 16}%, rgba(255,255,255,0.11) ${sweepPct}%, transparent ${sweepPct + 16}%)`,
          pointerEvents: "none",
        }}
      />
      <div style={{ position: "relative", zIndex: 1 }}>{children}</div>
    </div>
  );
};
