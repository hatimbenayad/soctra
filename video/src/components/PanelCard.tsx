import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { THEME, type ThemePalette } from "../theme";

interface PanelCardProps {
  title: string;
  body?: string[];
  palette: ThemePalette;
}

export const PanelCard: React.FC<PanelCardProps> = ({ title, body = [], palette }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({ frame, fps, config: { damping: 16, stiffness: 140 } });
  const translateY = interpolate(enter, [0, 1], [40, 0]);
  const opacity = interpolate(enter, [0, 1], [0, 1]);

  return (
    <div
      style={{
        width: "100%",
        backgroundColor: palette.panelBg,
        border: `2px solid ${palette.panelBorder}`,
        borderRadius: THEME.radius,
        padding: "56px 48px",
        transform: `translateY(${translateY}px)`,
        opacity,
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          fontFamily: THEME.fonts.sans,
          fontSize: 54,
          fontWeight: 800,
          lineHeight: 1.15,
          color: palette.textPrimary,
          marginBottom: body.length > 0 ? 36 : 0,
        }}
      >
        {title}
      </div>

      {body.map((line, idx) => (
        <div
          key={idx}
          style={{
            fontFamily: THEME.fonts.sans,
            fontSize: 36,
            fontWeight: 500,
            lineHeight: 1.4,
            color: palette.textSecondary,
            marginTop: idx > 0 ? 22 : 0,
            display: "flex",
            gap: 18,
            alignItems: "flex-start",
          }}
        >
          <span style={{ color: palette.accent, fontWeight: 700 }}>•</span>
          <span>{line}</span>
        </div>
      ))}
    </div>
  );
};
