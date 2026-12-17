import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { THEME, type ThemePalette } from "../theme";

interface PopupBadgeProps {
  title: string;
  badge?: string;
  body?: string[];
  palette: ThemePalette;
}

export const PopupBadge: React.FC<PopupBadgeProps> = ({
  title,
  badge = "NOTE",
  body = [],
  palette,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const pop = spring({ frame, fps, config: { damping: 12, stiffness: 180 } });
  const scale = interpolate(pop, [0, 1], [0.85, 1]);
  const opacity = interpolate(pop, [0, 1], [0, 1]);

  return (
    <div
      style={{
        width: "100%",
        backgroundColor: palette.panelBg,
        border: `3px solid ${palette.accent}`,
        borderRadius: THEME.radius,
        padding: "48px 44px",
        transform: `scale(${scale})`,
        opacity,
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          display: "inline-block",
          fontFamily: THEME.fonts.mono,
          fontSize: 24,
          fontWeight: 800,
          color: palette.accentText,
          backgroundColor: palette.accent,
          padding: "8px 20px",
          borderRadius: 999,
          marginBottom: 24,
        }}
      >
        {badge}
      </div>

      <div
        style={{
          fontFamily: THEME.fonts.sans,
          fontSize: 50,
          fontWeight: 800,
          lineHeight: 1.2,
          color: palette.textPrimary,
        }}
      >
        {title}
      </div>

      {body.length > 0 && (
        <div
          style={{
            marginTop: 22,
            fontFamily: THEME.fonts.sans,
            fontSize: 34,
            lineHeight: 1.4,
            color: palette.textSecondary,
          }}
        >
          {body.join(" ")}
        </div>
      )}
    </div>
  );
};
