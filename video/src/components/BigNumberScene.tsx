import React from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp, springAt } from "../anim";
import { THEME, type ThemePalette } from "../theme";
import type { StatItem } from "../types";
import { VisualIcon } from "./VisualIcon";

interface BigNumberSceneProps {
  title: string;
  icon?: string;
  number?: number;
  prefix?: string;
  suffix?: string;
  body?: string[];
  stats?: StatItem[];
  palette: ThemePalette;
}

const fmt = (n: number, whole: boolean): string =>
  whole ? String(Math.round(n)) : n.toFixed(1);

export const BigNumberScene: React.FC<BigNumberSceneProps> = ({
  title,
  icon = "dollar",
  number,
  prefix = "",
  suffix = "",
  body = [],
  stats = [],
  palette,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const titleIn = springAt(frame, fps, 0, 14, 160);

  // Multi-stat layout when `stats` is passed
  if (stats.length > 0 && number === undefined) {
    const max = Math.max(1, ...stats.map((s) => s.value));
    return (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 32,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <VisualIcon name={icon} palette={palette} size={52} boxSize={100} />
          <div
            style={{
              fontFamily: THEME.fonts.sans,
              fontSize: 64,
              fontWeight: 900,
              color: palette.textPrimary,
              opacity: Math.min(1, titleIn),
              transform: `translateY(${interpolate(titleIn, [0, 1], [28, 0])}px)`,
            }}
          >
            {title}
          </div>
        </div>

        {stats.map((stat, i) => {
          const delay = 8 + i * 11;
          const enter = springAt(frame, fps, delay, 13, 170);
          const count = interpolate(frame, [delay, delay + 36], [0, 1], {
            ...clamp,
            easing: Easing.out(Easing.cubic),
          });
          return (
            <div
              key={i}
              style={{
                backgroundColor: palette.panelBg,
                border: `2px solid ${palette.panelBorder}`,
                borderRadius: THEME.radius,
                padding: "30px 36px",
                boxShadow: `0 18px 46px rgba(0, 0, 0, 0.35)`,
                opacity: Math.min(1, enter * 1.3),
                transform: `translateY(${interpolate(enter, [0, 1], [46, 0])}px)`,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 16 }}>
                <span style={{ fontFamily: THEME.fonts.sans, fontSize: 38, fontWeight: 800, color: palette.textSecondary }}>
                  {stat.label}
                </span>
                <span style={{ fontFamily: THEME.fonts.sans, fontSize: 88, fontWeight: 900, color: palette.textPrimary }}>
                  {stat.prefix ?? ""}
                  {fmt(stat.value * count, Number.isInteger(stat.value))}
                  <span style={{ color: palette.accent, fontSize: 54 }}>{stat.suffix ?? ""}</span>
                </span>
              </div>
              <div style={{ height: 18, borderRadius: 999, backgroundColor: palette.codeBg, overflow: "hidden" }}>
                <div
                  style={{
                    height: "100%",
                    width: `${Math.max(4, (stat.value / max) * 100) * count}%`,
                    borderRadius: 999,
                    backgroundImage: `linear-gradient(90deg, ${palette.accent}, ${palette.accent2})`,
                    boxShadow: `0 0 20px ${palette.glowStrong}`,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  // Hero single big-number layout
  const heroVal = number ?? 0;
  const numPop = springAt(frame, fps, 4, 10, 190);
  const countEnd = Math.max(18, Math.round(durationInFrames * 0.38));
  const count = interpolate(frame, [4, countEnd], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "flex-start",
        gap: 30,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 26 }}>
        <VisualIcon name={icon} palette={palette} size={58} boxSize={114} />
        <div
          style={{
            fontFamily: THEME.fonts.sans,
            fontSize: 54,
            fontWeight: 900,
            color: palette.textSecondary,
            opacity: Math.min(1, titleIn),
            transform: `translateY(${interpolate(titleIn, [0, 1], [26, 0])}px)`,
          }}
        >
          {title}
        </div>
      </div>

      <div
        style={{
          width: "100%",
          backgroundColor: palette.panelBg,
          border: `3px solid ${palette.accent}`,
          borderRadius: 34,
          padding: "54px 48px",
          boxSizing: "border-box",
          boxShadow: `0 0 54px ${palette.glow}`,
          transform: `scale(${interpolate(numPop, [0, 1], [0.75, 1])})`,
          opacity: Math.min(1, numPop * 1.4),
        }}
      >
        <div
          style={{
            fontFamily: THEME.fonts.sans,
            fontSize: 164,
            fontWeight: 900,
            lineHeight: 1.0,
            letterSpacing: -4,
            color: palette.textPrimary,
          }}
        >
          <span style={{ color: palette.accent }}>{prefix}</span>
          {fmt(heroVal * count, Number.isInteger(heroVal))}
          <span style={{ color: palette.accent2, fontSize: 92 }}>{suffix}</span>
        </div>

        <div
          style={{
            marginTop: 30,
            height: 16,
            borderRadius: 999,
            backgroundColor: palette.codeBg,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${count * 100}%`,
              borderRadius: 999,
              backgroundImage: `linear-gradient(90deg, ${palette.accent}, ${palette.accent2})`,
            }}
          />
        </div>
      </div>

      {body.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16, width: "100%" }}>
          {body.map((line, idx) => {
            const delay = Math.round(durationInFrames * (0.55 + (idx * 0.32) / Math.max(1, body.length)));
            const p = springAt(frame, fps, delay, 14, 160);
            return (
              <div
                key={idx}
                style={{
                  backgroundColor: palette.panelBg,
                  border: `2px solid ${palette.panelBorder}`,
                  borderRadius: 22,
                  padding: "22px 28px",
                  fontFamily: THEME.fonts.sans,
                  fontSize: 38,
                  fontWeight: 800,
                  color: palette.textPrimary,
                  opacity: Math.min(1, p * 1.3),
                  transform: `translateX(${interpolate(p, [0, 1], [70, 0])}px)`,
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
