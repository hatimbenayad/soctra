import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { THEME, type ThemePalette } from "../theme";

interface CodeCardProps {
  title: string;
  code?: string;
  language?: string;
  palette: ThemePalette;
}

export const CodeCard: React.FC<CodeCardProps> = ({
  title,
  code = "",
  language = "txt",
  palette,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({ frame, fps, config: { damping: 16, stiffness: 140 } });
  const scale = interpolate(enter, [0, 1], [0.95, 1]);
  const opacity = interpolate(enter, [0, 1], [0, 1]);

  return (
    <div
      style={{
        width: "100%",
        backgroundColor: palette.panelBg,
        border: `2px solid ${palette.panelBorder}`,
        borderRadius: THEME.radius,
        overflow: "hidden",
        transform: `scale(${scale})`,
        opacity,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "24px 36px",
          borderBottom: `2px solid ${palette.panelBorder}`,
        }}
      >
        <span
          style={{
            fontFamily: THEME.fonts.sans,
            fontSize: 34,
            fontWeight: 700,
            color: palette.textPrimary,
          }}
        >
          {title}
        </span>
        <span
          style={{
            fontFamily: THEME.fonts.mono,
            fontSize: 24,
            fontWeight: 700,
            color: palette.accentText,
            backgroundColor: palette.accent,
            padding: "8px 18px",
            borderRadius: 999,
            textTransform: "uppercase",
          }}
        >
          {language}
        </span>
      </div>

      <pre
        style={{
          margin: 0,
          padding: "36px",
          backgroundColor: palette.codeBg,
          fontFamily: THEME.fonts.mono,
          fontSize: 30,
          lineHeight: 1.5,
          color: palette.textPrimary,
          whiteSpace: "pre-wrap",
          wordBreak: "break-word",
        }}
      >
        {code}
      </pre>
    </div>
  );
};
