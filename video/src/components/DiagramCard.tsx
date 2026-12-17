import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { activeIndex, clamp, springAt } from "../anim";
import { THEME, type ThemePalette } from "../theme";

interface DiagramCardProps {
  title: string;
  steps?: string[];
  palette: ThemePalette;
}

const ARROW_H = 72;
const LINE_LEN = 54;

const Arrow: React.FC<{ frame: number; start: number; palette: ThemePalette }> = ({
  frame,
  start,
  palette,
}) => {
  const draw = interpolate(frame, [start, start + 14], [0, 1], clamp);
  const pulsePhase = ((frame - (start + 14)) % 26) / 26;
  const showPulse = draw >= 1 && pulsePhase >= 0;
  return (
    <svg width={40} height={ARROW_H} viewBox={`0 0 40 ${ARROW_H}`} style={{ display: "block" }}>
      <line
        x1={20}
        y1={2}
        x2={20}
        y2={LINE_LEN}
        stroke={palette.accent}
        strokeWidth={5}
        strokeLinecap="round"
        strokeDasharray={LINE_LEN}
        strokeDashoffset={LINE_LEN * (1 - draw)}
      />
      <polygon
        points={`20,${ARROW_H - 2} 8,${LINE_LEN - 8} 32,${LINE_LEN - 8}`}
        fill={palette.accent}
        opacity={draw}
      />
      {showPulse && (
        <circle
          cx={20}
          cy={4 + pulsePhase * (LINE_LEN - 8)}
          r={7}
          fill={palette.accent2}
          opacity={0.95}
        />
      )}
    </svg>
  );
};

export const DiagramCard: React.FC<DiagramCardProps> = ({ title, steps = [], palette }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / Math.max(1, durationInFrames);
  const active = activeIndex(t, steps.length, 0.28, 0.97);
  const titleIn = springAt(frame, fps, 0, 16, 140);

  return (
    <div style={{ width: "100%", boxSizing: "border-box" }}>
      <div
        style={{
          fontFamily: THEME.fonts.sans,
          fontSize: 60,
          fontWeight: 900,
          letterSpacing: -0.5,
          lineHeight: 1.1,
          color: palette.textPrimary,
          textAlign: "center",
          marginBottom: 34,
          opacity: Math.min(1, titleIn),
          transform: `translateY(${interpolate(titleIn, [0, 1], [26, 0])}px)`,
        }}
      >
        {title}
      </div>

      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        {steps.map((label, i) => {
          const nodeDelay = 8 + i * 14;
          const p = springAt(frame, fps, nodeDelay, 14, 160);
          const isActive = i === active;
          return (
            <React.Fragment key={i}>
              <div
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  gap: 28,
                  padding: "26px 34px",
                  boxSizing: "border-box",
                  borderRadius: 26,
                  backgroundColor: palette.panelBg,
                  border: `3px solid ${isActive ? palette.accent : palette.panelBorder}`,
                  boxShadow: isActive
                    ? `0 0 44px ${palette.glowStrong}`
                    : "0 14px 34px rgba(0, 0, 0, 0.3)",
                  opacity: Math.min(1, p),
                  transform: `scale(${interpolate(p, [0, 1], [0.7, 1]) * (isActive ? 1.035 : 1)})`,
                }}
              >
                <div
                  style={{
                    flexShrink: 0,
                    width: 70,
                    height: 70,
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontFamily: THEME.fonts.mono,
                    fontSize: 32,
                    fontWeight: 900,
                    color: palette.accentText,
                    backgroundImage: `linear-gradient(135deg, ${palette.accent}, ${palette.accent2})`,
                  }}
                >
                  {i + 1}
                </div>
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
              {i < steps.length - 1 && <Arrow frame={frame} start={nodeDelay + 8} palette={palette} />}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};
