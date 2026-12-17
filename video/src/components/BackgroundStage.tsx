import React from "react";
import { AbsoluteFill, interpolate, random, useCurrentFrame, useVideoConfig } from "remotion";
import { pad2 } from "../anim";
import { THEME, type ThemePalette } from "../theme";

interface BackgroundStageProps {
  palette: ThemePalette;
  title: string;
  sceneIndex: number;
  sceneCount: number;
  children?: React.ReactNode;
}

const PARTICLES = 14;

export const BackgroundStage: React.FC<BackgroundStageProps> = ({
  palette,
  title,
  sceneIndex,
  sceneCount,
  children,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const progress = interpolate(frame, [0, Math.max(1, durationInFrames - 1)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const drift = (frame * 0.35) % 64;
  const glowX = 50 + Math.sin(frame / 90) * 20;
  const glowY = 36 + Math.cos(frame / 130) * 10;
  const glow2X = 78 + Math.cos(frame / 110) * 12;
  const glow2Y = 72 + Math.sin(frame / 80) * 8;

  const gridMask = "radial-gradient(ellipse at 50% 42%, black 20%, transparent 72%)";

  return (
    <AbsoluteFill style={{ backgroundColor: palette.bg }}>
      {/* Slow-moving colored glows */}
      <AbsoluteFill
        style={{
          backgroundImage: `radial-gradient(circle at ${glowX}% ${glowY}%, ${palette.glow} 0%, transparent 52%), radial-gradient(circle at ${glow2X}% ${glow2Y}%, ${palette.glow} 0%, transparent 42%)`,
        }}
      />

      {/* Drifting grid, faded toward the edges */}
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${palette.gridLine} 1px, transparent 1px), linear-gradient(90deg, ${palette.gridLine} 1px, transparent 1px)`,
          backgroundSize: "64px 64px",
          backgroundPosition: `${drift}px ${drift}px`,
          maskImage: gridMask,
          WebkitMaskImage: gridMask,
        }}
      />

      {/* Floating particles */}
      {Array.from({ length: PARTICLES }).map((_, i) => {
        const x = random(`px-${i}`) * THEME.width;
        const size = 4 + random(`ps-${i}`) * 7;
        const speed = 0.8 + random(`pv-${i}`) * 1.6;
        const y0 = random(`py-${i}`) * THEME.height;
        const y = (((y0 - frame * speed) % THEME.height) + THEME.height) % THEME.height;
        const opacity = 0.12 + random(`po-${i}`) * 0.28;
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
              backgroundColor: i % 3 === 0 ? palette.accent2 : palette.accent,
              opacity,
            }}
          />
        );
      })}

      {/* Top progress bar */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 8,
          backgroundColor: palette.gridLine,
        }}
      >
        <div
          style={{
            width: `${progress * 100}%`,
            height: "100%",
            backgroundImage: `linear-gradient(90deg, ${palette.accent}, ${palette.accent2})`,
            boxShadow: `0 0 18px ${palette.glowStrong}`,
          }}
        />
      </div>

      {/* Header: title + scene counter */}
      <div
        style={{
          position: "absolute",
          top: 70,
          left: THEME.safeZone.horizontal,
          right: THEME.safeZone.horizontal,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <span
          style={{
            fontFamily: THEME.fonts.mono,
            fontSize: 26,
            fontWeight: 800,
            color: palette.accent,
            letterSpacing: 2,
            textTransform: "uppercase",
          }}
        >
          {title}
        </span>
        <span
          style={{
            fontFamily: THEME.fonts.mono,
            fontSize: 24,
            fontWeight: 700,
            color: palette.textSecondary,
            border: `2px solid ${palette.panelBorder}`,
            backgroundColor: palette.panelBg,
            borderRadius: 999,
            padding: "8px 20px",
          }}
        >
          <span style={{ color: palette.textPrimary }}>{pad2(sceneIndex + 1)}</span>
          {" / "}
          {pad2(sceneCount)}
        </span>
      </div>

      {children}
    </AbsoluteFill>
  );
};
