import React from "react";
import { AbsoluteFill, random, useCurrentFrame } from "remotion";
import { THEME, type ThemePalette } from "../theme";

interface BackgroundStageProps {
  palette: ThemePalette;
  children?: React.ReactNode;
}

const PARTICLES = 22;

export const BackgroundStage: React.FC<BackgroundStageProps> = ({ palette, children }) => {
  const frame = useCurrentFrame();

  // Parallax drift & slow organic glow movement (no slide-deck counters, logos, or progress bars)
  const driftX = (frame * 0.55) % 64;
  const driftY = (frame * 0.42) % 64;
  const glow1X = 45 + Math.sin(frame / 42) * 26;
  const glow1Y = 30 + Math.cos(frame / 55) * 14;
  const glow2X = 72 + Math.cos(frame / 48) * 20;
  const glow2Y = 66 + Math.sin(frame / 36) * 14;

  const gridMask = "radial-gradient(ellipse at 50% 44%, black 25%, transparent 78%)";

  return (
    <AbsoluteFill style={{ backgroundColor: palette.bg, overflow: "hidden" }}>
      {/* Slow-moving ambient gradient mesh */}
      <AbsoluteFill
        style={{
          backgroundImage: `radial-gradient(circle at ${glow1X}% ${glow1Y}%, ${palette.glow} 0%, transparent 56%), radial-gradient(circle at ${glow2X}% ${glow2Y}%, rgba(168, 85, 247, 0.16) 0%, transparent 48%)`,
        }}
      />

      {/* Parallax drifting grid */}
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${palette.gridLine} 1.5px, transparent 1.5px), linear-gradient(90deg, ${palette.gridLine} 1.5px, transparent 1.5px)`,
          backgroundSize: "64px 64px",
          backgroundPosition: `${driftX}px ${driftY}px`,
          maskImage: gridMask,
          WebkitMaskImage: gridMask,
        }}
      />

      {/* Floating ambient particles */}
      {Array.from({ length: PARTICLES }).map((_, i) => {
        const xBase = random(`px-${i}`) * THEME.width;
        const x = xBase + Math.sin(frame / 28 + i) * 18;
        const size = 5 + random(`ps-${i}`) * 8;
        const speed = 1.4 + random(`pv-${i}`) * 2.2;
        const y0 = random(`py-${i}`) * THEME.height;
        const y = (((y0 - frame * speed) % THEME.height) + THEME.height) % THEME.height;
        const opacity = 0.16 + random(`po-${i}`) * 0.34;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: size,
              height: size,
              borderRadius: "50%",
              backgroundColor: i % 2 === 0 ? palette.accent : palette.accent2,
              boxShadow: `0 0 12px ${palette.glowStrong}`,
              opacity,
            }}
          />
        );
      })}

      {children}
    </AbsoluteFill>
  );
};
