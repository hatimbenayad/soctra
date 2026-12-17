import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { activeIndex, clamp, springAt } from "../anim";
import { THEME, type ThemePalette } from "../theme";

interface TableCardProps {
  title: string;
  headers?: string[];
  rows?: string[][];
  palette: ThemePalette;
}

export const TableCard: React.FC<TableCardProps> = ({
  title,
  headers = [],
  rows = [],
  palette,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / Math.max(1, durationInFrames);
  const active = activeIndex(t, rows.length, 0.3, 0.97);
  const titleIn = springAt(frame, fps, 0, 16, 140);
  const headerIn = interpolate(frame, [8, 20], [0, 1], clamp);

  return (
    <div
      style={{
        width: "100%",
        backgroundColor: palette.panelBg,
        border: `2px solid ${palette.panelBorder}`,
        borderRadius: THEME.radius,
        padding: "48px 36px 40px",
        boxSizing: "border-box",
        boxShadow: `0 24px 60px rgba(0, 0, 0, 0.35)`,
      }}
    >
      <div
        style={{
          fontFamily: THEME.fonts.sans,
          fontSize: 54,
          fontWeight: 900,
          letterSpacing: -0.5,
          color: palette.textPrimary,
          marginBottom: 30,
          paddingLeft: 12,
          opacity: Math.min(1, titleIn),
          transform: `translateY(${interpolate(titleIn, [0, 1], [26, 0])}px)`,
        }}
      >
        {title}
      </div>

      {headers.length > 0 && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${headers.length}, 1fr)`,
            padding: "0 20px 14px",
            borderBottom: `2px solid ${palette.panelBorder}`,
            opacity: headerIn,
          }}
        >
          {headers.map((h, i) => (
            <div
              key={i}
              style={{
                fontFamily: THEME.fonts.mono,
                fontSize: 26,
                fontWeight: 800,
                letterSpacing: 1.5,
                textTransform: "uppercase",
                color: palette.accent,
              }}
            >
              {h}
            </div>
          ))}
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 16 }}>
        {rows.map((row, rIdx) => {
          const p = springAt(frame, fps, 14 + rIdx * 10, 15, 150);
          const isActive = rIdx === active;
          return (
            <div
              key={rIdx}
              style={{
                display: "grid",
                gridTemplateColumns: `repeat(${Math.max(1, row.length)}, 1fr)`,
                alignItems: "center",
                padding: "22px 20px",
                borderRadius: 18,
                border: `2px solid ${isActive ? palette.accent : "transparent"}`,
                backgroundColor: isActive ? palette.glow : "rgba(255,255,255,0.02)",
                boxShadow: isActive ? `0 0 28px ${palette.glow}` : "none",
                opacity: Math.min(1, p) * (active === -1 || isActive ? 1 : 0.65),
                transform: `translateX(${interpolate(p, [0, 1], [80, 0])}px) scale(${isActive ? 1.015 : 1})`,
              }}
            >
              {row.map((cell, cIdx) =>
                cIdx === 0 ? (
                  <div key={cIdx}>
                    <span
                      style={{
                        display: "inline-block",
                        fontFamily: THEME.fonts.sans,
                        fontSize: 32,
                        fontWeight: 800,
                        color: isActive ? palette.accentText : palette.textPrimary,
                        backgroundColor: isActive ? palette.accent : palette.codeBg,
                        border: `2px solid ${isActive ? palette.accent : palette.panelBorder}`,
                        padding: "8px 20px",
                        borderRadius: 999,
                      }}
                    >
                      {cell}
                    </span>
                  </div>
                ) : (
                  <div
                    key={cIdx}
                    style={{
                      fontFamily: THEME.fonts.sans,
                      fontSize: 34,
                      fontWeight: 700,
                      color: isActive ? palette.textPrimary : palette.textSecondary,
                    }}
                  >
                    {cell}
                  </div>
                ),
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
