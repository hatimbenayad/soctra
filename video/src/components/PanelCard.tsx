import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { activeIndex, springAt } from "../anim";
import { THEME, type ThemePalette } from "../theme";

interface PanelCardProps {
  title: string;
  body?: string[];
  palette: ThemePalette;
}

export const PanelCard: React.FC<PanelCardProps> = ({ title, body = [], palette }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / Math.max(1, durationInFrames);
  const active = activeIndex(t, body.length, 0.35, 0.97);
  const titleIn = springAt(frame, fps, 0, 16, 140);

  return (
    <div
      style={{
        width: "100%",
        backgroundColor: palette.panelBg,
        border: `2px solid ${palette.panelBorder}`,
        borderRadius: THEME.radius,
        padding: "52px 44px 56px",
        boxSizing: "border-box",
        boxShadow: `0 24px 60px rgba(0, 0, 0, 0.35)`,
      }}
    >
      <div
        style={{
          fontFamily: THEME.fonts.sans,
          fontSize: 62,
          fontWeight: 900,
          lineHeight: 1.1,
          letterSpacing: -0.5,
          color: palette.textPrimary,
          marginBottom: body.length > 0 ? 40 : 0,
          opacity: Math.min(1, titleIn),
          transform: `translateY(${interpolate(titleIn, [0, 1], [30, 0])}px)`,
        }}
      >
        {title}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        {body.map((line, idx) => {
          const p = springAt(frame, fps, 10 + idx * 9, 15, 150);
          const isActive = idx === active;
          return (
            <div
              key={idx}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 26,
                padding: "22px 26px",
                borderRadius: 20,
                border: `2px solid ${isActive ? palette.accent : "transparent"}`,
                backgroundColor: isActive ? palette.glow : "rgba(255,255,255,0.02)",
                boxShadow: isActive ? `0 0 28px ${palette.glow}` : "none",
                opacity: Math.min(1, p) * (active === -1 || isActive ? 1 : 0.62),
                transform: `translateX(${interpolate(p, [0, 1], [-70, 0])}px) scale(${isActive ? 1.02 : 1})`,
              }}
            >
              <div
                style={{
                  flexShrink: 0,
                  width: 64,
                  height: 64,
                  borderRadius: 18,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: THEME.fonts.mono,
                  fontSize: 30,
                  fontWeight: 900,
                  color: isActive ? palette.accentText : palette.accent,
                  backgroundColor: isActive ? palette.accent : "transparent",
                  border: `2px solid ${palette.accent}`,
                }}
              >
                {String(idx + 1).padStart(2, "0")}
              </div>
              <div
                style={{
                  fontFamily: THEME.fonts.sans,
                  fontSize: 40,
                  fontWeight: 700,
                  lineHeight: 1.25,
                  color: isActive ? palette.textPrimary : palette.textSecondary,
                }}
              >
                {line}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
