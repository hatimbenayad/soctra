import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { activeIndex, clamp, springAt } from "../anim";
import { THEME, type ThemePalette } from "../theme";
import { VisualIcon } from "./VisualIcon";

interface KineticTextSceneProps {
  title: string;
  badge?: string;
  icon?: string;
  body?: string[];
  palette: ThemePalette;
}

export const KineticTextScene: React.FC<KineticTextSceneProps> = ({
  title,
  badge,
  icon = "zap",
  body = [],
  palette,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const words = title.split(" ");
  const wordsWindow = Math.max(12, Math.round(durationInFrames * 0.42));
  const wordStep = Math.max(2, Math.floor(wordsWindow / Math.max(1, words.length)));
  const barStart = Math.round(durationInFrames * 0.45);
  const barWidth = interpolate(frame, [barStart, barStart + 12], [0, 1], clamp);
  const t = frame / Math.max(1, durationInFrames);
  const activeBody = activeIndex(t, body.length, 0.55, 0.96);

  return (
    <div
      style={{
        width: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 34,
        padding: "12px 0",
        boxSizing: "border-box",
      }}
    >
      {/* Top icon + optional badge row */}
      <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
        <VisualIcon name={icon} palette={palette} size={64} boxSize={124} delay={0} />
        {badge && (
          <div
            style={{
              fontFamily: THEME.fonts.mono,
              fontSize: 30,
              fontWeight: 900,
              letterSpacing: 2,
              color: palette.accent,
              backgroundColor: palette.codeBg,
              border: `3px solid ${palette.accent}`,
              borderRadius: 999,
              padding: "14px 30px",
              boxShadow: `0 0 28px ${palette.glow}`,
              opacity: Math.min(1, springAt(frame, fps, 4, 12, 180)),
              transform: `scale(${interpolate(springAt(frame, fps, 4, 12, 180), [0, 1], [0.6, 1])})`,
            }}
          >
            {badge}
          </div>
        )}
      </div>

      {/* Giant kinetic headline slamming in word-by-word */}
      <div
        style={{
          fontFamily: THEME.fonts.sans,
          fontSize: 90,
          fontWeight: 900,
          lineHeight: 1.05,
          letterSpacing: -2,
          color: palette.textPrimary,
          display: "flex",
          flexWrap: "wrap",
          gap: "10px 22px",
        }}
      >
        {words.map((word, idx) => {
          const p = springAt(frame, fps, 2 + idx * wordStep, 11, 200);
          return (
            <span
              key={idx}
              style={{
                display: "inline-block",
                opacity: Math.min(1, p * 1.4),
                transform: `translateY(${interpolate(p, [0, 1], [54, 0])}px) scale(${interpolate(p, [0, 1], [1.28, 1])})`,
              }}
            >
              {word}
            </span>
          );
        })}
      </div>

      {/* Sweeping accent bar */}
      <div
        style={{
          height: 10,
          width: `${barWidth * 100}%`,
          borderRadius: 999,
          backgroundImage: `linear-gradient(90deg, ${palette.accent}, ${palette.accent2})`,
          boxShadow: `0 0 24px ${palette.glowStrong}`,
        }}
      />

      {/* Bold animated takeaway pills */}
      {body.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 18, marginTop: 8 }}>
          {body.map((line, idx) => {
            const delay = Math.round(durationInFrames * (0.55 + (idx * 0.32) / Math.max(1, body.length)));
            const p = springAt(frame, fps, delay, 13, 170);
            const isActive = idx === activeBody;
            return (
              <div
                key={idx}
                style={{
                  backgroundColor: palette.panelBg,
                  border: `3px solid ${isActive ? palette.accent : palette.panelBorder}`,
                  borderRadius: 24,
                  padding: "24px 30px",
                  boxShadow: isActive ? `0 0 32px ${palette.glowStrong}` : "0 12px 30px rgba(0,0,0,0.3)",
                  fontFamily: THEME.fonts.sans,
                  fontSize: 40,
                  fontWeight: 800,
                  lineHeight: 1.25,
                  color: isActive ? palette.textPrimary : palette.textSecondary,
                  opacity: Math.min(1, p * 1.3),
                  transform: `translateX(${interpolate(p, [0, 1], [-80, 0])}px) scale(${isActive ? 1.02 : 1})`,
                }}
              >
                {line}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
