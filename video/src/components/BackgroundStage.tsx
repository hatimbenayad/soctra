import React from "react";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { Palette } from "../theme";

interface BackgroundStageProps {
  palette: Palette;
  ghost?: string;
  children?: React.ReactNode;
}

export const BackgroundStage: React.FC<BackgroundStageProps> = ({ palette, ghost, children }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const t = frame / Math.max(1, durationInFrames);

  const x = interpolate(t, [0, 1], [15, 80]);
  const y = interpolate(Math.sin(frame / 90), [-1, 1], [22, 42]);
  const gx = (Math.floor(frame / 2) * 37) % 256;
  const gy = (Math.floor(frame / 2) * 91) % 256;

  return (
    <AbsoluteFill style={{ background: palette.bg, overflow: "hidden" }}>
      {/* Primary drifting spotlight */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(900px 900px at ${x}% ${y}%, ${palette.spot}, transparent 70%)`,
        }}
      />
      {/* Secondary counterpoint spot */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(700px 700px at ${100 - x}% ${80 - y / 2}%, ${palette.spot2}, transparent 70%)`,
        }}
      />

      {/* Parallax ghost typography at 5% opacity */}
      {ghost ? (
        <div
          style={{
            position: "absolute",
            left: 40 - frame * 0.45,
            top: 480,
            fontSize: 660,
            fontWeight: 900,
            fontFamily: palette.fonts.display,
            color: palette.text,
            opacity: 0.05,
            letterSpacing: -28,
            lineHeight: 0.8,
            whiteSpace: "nowrap",
            userSelect: "none",
          }}
        >
          {ghost}
        </div>
      ) : null}

      {/* Pre-made 256px tileable grain PNG (fast, no SVG feTurbulence) */}
      <AbsoluteFill
        style={{
          backgroundImage: `url(${staticFile("grain.png")})`,
          backgroundSize: 256,
          backgroundPosition: `${gx}px ${gy}px`,
          opacity: palette.grain,
          mixBlendMode: "overlay",
        }}
      />

      {/* Subtle edge vignette */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse at center, transparent 55%, ${palette.vignette} 100%)`,
        }}
      />

      {children}
    </AbsoluteFill>
  );
};
