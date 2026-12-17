import React from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp, springAt } from "../anim";
import { THEME, type ThemePalette } from "../theme";
import type { StatItem } from "../types";

interface StatCardProps {
  title: string;
  stats?: StatItem[];
  palette: ThemePalette;
}

const formatValue = (n: number): string => (Number.isInteger(n) ? String(Math.round(n)) : n.toFixed(1));

export const StatCard: React.FC<StatCardProps> = ({ title, stats = [], palette }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const titleIn = springAt(frame, fps, 0, 16, 140);
  const max = Math.max(1, ...stats.map((s) => s.value));

  return (
    <div
      style={{
        width: "100%",
        backgroundColor: palette.panelBg,
        border: `2px solid ${palette.panelBorder}`,
        borderRadius: THEME.radius,
        padding: "50px 44px 48px",
        boxSizing: "border-box",
        boxShadow: `0 24px 60px rgba(0, 0, 0, 0.35)`,
      }}
    >
      <div
        style={{
          fontFamily: THEME.fonts.sans,
          fontSize: 56,
          fontWeight: 900,
          letterSpacing: -0.5,
          lineHeight: 1.1,
          color: palette.textPrimary,
          marginBottom: 36,
          opacity: Math.min(1, titleIn),
          transform: `translateY(${interpolate(titleIn, [0, 1], [26, 0])}px)`,
        }}
      >
        {title}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 34 }}>
        {stats.map((stat, i) => {
          const delay = 10 + i * 10;
          const enter = springAt(frame, fps, delay, 15, 150);
          const count = interpolate(frame, [delay, delay + 40], [0, 1], {
            ...clamp,
            easing: Easing.out(Easing.cubic),
          });
          return (
            <div
              key={i}
              style={{
                opacity: Math.min(1, enter),
                transform: `translateY(${interpolate(enter, [0, 1], [34, 0])}px)`,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline",
                  marginBottom: 14,
                }}
              >
                <span
                  style={{
                    fontFamily: THEME.fonts.sans,
                    fontSize: 36,
                    fontWeight: 700,
                    color: palette.textSecondary,
                  }}
                >
                  {stat.label}
                </span>
                <span
                  style={{
                    fontFamily: THEME.fonts.sans,
                    fontSize: 84,
                    fontWeight: 900,
                    letterSpacing: -2,
                    color: palette.textPrimary,
                  }}
                >
                  {stat.prefix ?? ""}
                  {formatValue(stat.value * count)}
                  <span style={{ color: palette.accent, fontSize: 52 }}>{stat.suffix ?? ""}</span>
                </span>
              </div>
              <div
                style={{
                  height: 18,
                  borderRadius: 999,
                  backgroundColor: palette.codeBg,
                  border: `2px solid ${palette.panelBorder}`,
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    height: "100%",
                    width: `${(stat.value / max) * count * 100}%`,
                    borderRadius: 999,
                    backgroundImage: `linear-gradient(90deg, ${palette.accent}, ${palette.accent2})`,
                    boxShadow: `0 0 18px ${palette.glowStrong}`,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
