import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { activeIndex, clamp, springAt } from "../anim";
import { THEME, type ThemePalette } from "../theme";
import { VisualIcon } from "./VisualIcon";

interface DiagramCardProps {
  title: string;
  steps?: string[];
  stepIcons?: string[];
  icon?: string;
  palette: ThemePalette;
}

const ARROW_H = 68;
const LINE_LEN = 50;

const Arrow: React.FC<{ frame: number; start: number; palette: ThemePalette }> = ({
  frame,
  start,
  palette,
}) => {
  const draw = interpolate(frame, [start, start + 12], [0, 1], clamp);
  const pulsePhase = ((frame - (start + 12)) % 24) / 24;
  const showPulse = draw >= 1 && pulsePhase >= 0;
  return (
    <svg width={44} height={ARROW_H} viewBox={`0 0 44 ${ARROW_H}`} style={{ display: "block" }}>
      <line
        x1={22}
        y1={2}
        x2={22}
        y2={LINE_LEN}
        stroke={palette.accent}
        strokeWidth={6}
        strokeLinecap="round"
        strokeDasharray={LINE_LEN}
        strokeDashoffset={LINE_LEN * (1 - draw)}
      />
      <polygon
        points={`22,${ARROW_H - 2} 9,${LINE_LEN - 9} 35,${LINE_LEN - 9}`}
        fill={palette.accent}
        opacity={draw}
      />
      {showPulse && (
        <circle
          cx={22}
          cy={4 + pulsePhase * (LINE_LEN - 8)}
          r={8}
          fill={palette.accent2}
          opacity={0.95}
        />
      )}
    </svg>
  );
};

export const DiagramCard: React.FC<DiagramCardProps> = ({
  title,
  steps = [],
  stepIcons = [],
  icon = "layers",
  palette,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / Math.max(1, durationInFrames);
  const active = activeIndex(t, steps.length, 0.24, 0.97);
  const titleIn = springAt(frame, fps, 0, 14, 150);

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          fontFamily: THEME.fonts.sans,
          fontSize: 64,
          fontWeight: 900,
          letterSpacing: -1,
          lineHeight: 1.08,
          color: palette.textPrimary,
          textAlign: "left",
          marginBottom: 34,
          opacity: Math.min(1, titleIn),
          transform: `translateY(${interpolate(titleIn, [0, 1], [28, 0])}px)`,
        }}
      >
        {title}
      </div>

      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        {steps.map((label, i) => {
          const nodeDelay = 6 + i * 12;
          const p = springAt(frame, fps, nodeDelay, 12, 180);
          const isActive = i === active;
          const nodeIcon = stepIcons[i] || icon;
          return (
            <React.Fragment key={i}>
              <div
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  gap: 26,
                  padding: "22px 28px",
                  boxSizing: "border-box",
                  borderRadius: 28,
                  backgroundColor: palette.panelBg,
                  border: `3px solid ${isActive ? palette.accent : palette.panelBorder}`,
                  boxShadow: isActive
                    ? `0 0 46px ${palette.glowStrong}`
                    : "0 14px 34px rgba(0, 0, 0, 0.32)",
                  opacity: Math.min(1, p * 1.3),
                  transform: `scale(${interpolate(p, [0, 1], [0.72, 1]) * (isActive ? 1.035 : 1)})`,
                }}
              >
                <VisualIcon
                  name={nodeIcon}
                  palette={palette}
                  size={38}
                  boxSize={74}
                  delay={nodeDelay}
                  glow={isActive}
                />
                <div
                  style={{
                    fontFamily: THEME.fonts.sans,
                    fontSize: 44,
                    fontWeight: 800,
                    lineHeight: 1.15,
                    color: isActive ? palette.textPrimary : palette.textSecondary,
                  }}
                >
                  {label}
                </div>
              </div>
              {i < steps.length - 1 && <Arrow frame={frame} start={nodeDelay + 6} palette={palette} />}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};
