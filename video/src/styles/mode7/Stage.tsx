import React from "react";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { CREATOR_CLAMP, MODE7_COLORS } from "./theme";

/** Hybrid light graph-paper / dark IDE stage with vignette and fine grain. */
export const CreatorStage: React.FC<{
  dark: boolean;
  accent?: string;
  children: React.ReactNode;
}> = ({ dark, accent = MODE7_COLORS.blueBrush, children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const drift = Math.sin(frame / (fps * 2.4)) * 6;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: dark ? MODE7_COLORS.ide : MODE7_COLORS.paper,
        overflow: "hidden",
      }}
    >
      {dark ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `radial-gradient(circle at 50% 34%, rgba(59,130,246,0.07), transparent 58%), linear-gradient(180deg, rgba(0,0,0,0.16), rgba(0,0,0,0.42))`,
          }}
        />
      ) : (
        <>
          <div
            style={{
              position: "absolute",
              inset: -20,
              backgroundImage: `linear-gradient(${MODE7_COLORS.paperGrid} 1px, transparent 1px), linear-gradient(90deg, ${MODE7_COLORS.paperGrid} 1px, transparent 1px)`,
              backgroundSize: `44px 44px`,
              backgroundPosition: `${drift}px ${drift}px`,
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "radial-gradient(ellipse at 50% 42%, transparent 48%, rgba(15, 23, 42, 0.13) 100%)",
            }}
          />
        </>
      )}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: `url(${staticFile("grain.png")})`,
          opacity: dark ? 0.09 : 0.06,
          mixBlendMode: dark ? "screen" : "multiply",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 5,
          background: accent,
          opacity: 0.85,
        }}
      />
      {children}
    </AbsoluteFill>
  );
};

/** Horizontal whip-in / whip-out with a dynamic motion-blur burst during transition frames. */
export const MotionBlurSwipe: React.FC<{
  children: React.ReactNode;
  enterFrames?: number;
  exitFrames?: number;
  style?: React.CSSProperties;
}> = ({ children, enterFrames = 11, exitFrames = 9, style }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const enter = interpolate(frame, [0, enterFrames], [1, 0], CREATOR_CLAMP);
  const exit = interpolate(frame, [Math.max(enterFrames + 1, durationInFrames - exitFrames), durationInFrames], [0, 1], CREATOR_CLAMP);
  const burst = Math.max(enter, exit);
  const tx = enter * -260 + exit * 260;
  const blurPx = burst * 18;
  const opacity = interpolate(burst, [0, 0.95], [1, 0.82], CREATOR_CLAMP);

  return (
    <div
      style={{
        opacity,
        transform: `translateX(${tx}px) scaleX(${1 + burst * 0.035})`,
        filter: blurPx > 0.4 ? `blur(${blurPx.toFixed(1)}px)` : undefined,
        willChange: "transform, filter",
        ...style,
      }}
    >
      {children}
    </div>
  );
};
