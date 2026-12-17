import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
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
  const { fps } = useVideoConfig();

  const enter = spring({ frame, fps, config: { damping: 16, stiffness: 140 } });
  const opacity = interpolate(enter, [0, 1], [0, 1]);
  const translateY = interpolate(enter, [0, 1], [30, 0]);

  return (
    <div
      style={{
        width: "100%",
        backgroundColor: palette.panelBg,
        border: `2px solid ${palette.panelBorder}`,
        borderRadius: THEME.radius,
        padding: "40px 36px",
        opacity,
        transform: `translateY(${translateY}px)`,
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          fontFamily: THEME.fonts.sans,
          fontSize: 42,
          fontWeight: 800,
          color: palette.textPrimary,
          marginBottom: 28,
        }}
      >
        {title}
      </div>

      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        {headers.length > 0 && (
          <thead>
            <tr>
              {headers.map((h, i) => (
                <th
                  key={i}
                  style={{
                    textAlign: "left",
                    padding: "16px 14px",
                    fontFamily: THEME.fonts.sans,
                    fontSize: 28,
                    fontWeight: 700,
                    color: palette.accent,
                    borderBottom: `2px solid ${palette.panelBorder}`,
                  }}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {rows.map((row, rIdx) => (
            <tr key={rIdx}>
              {row.map((cell, cIdx) => (
                <td
                  key={cIdx}
                  style={{
                    padding: "18px 14px",
                    fontFamily: THEME.fonts.sans,
                    fontSize: 30,
                    fontWeight: cIdx === 0 ? 700 : 500,
                    color: cIdx === 0 ? palette.textPrimary : palette.textSecondary,
                    borderBottom:
                      rIdx < rows.length - 1 ? `1px solid ${palette.panelBorder}` : "none",
                  }}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
