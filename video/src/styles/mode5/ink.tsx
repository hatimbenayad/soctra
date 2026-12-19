import React from "react";
import { evolvePath } from "@remotion/paths";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { DESK_COLORS, deskSpring, inkDrawProgress, loadDeskFonts } from "./theme";

const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

/** Animated hand-drawn red strike-through slash across a word or phrase. */
export const InkStrike: React.FC<{
  width?: number;
  height?: number;
  delay?: number;
  strokeWidth?: number;
  style?: React.CSSProperties;
}> = ({ width = 360, height = 44, delay = 10, strokeWidth = 10, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = inkDrawProgress(frame, fps, delay, 0.32);
  const d = `M 6 ${height * 0.62} Q ${width * 0.48} ${height * 0.42} ${width - 6} ${height * 0.38}`;
  const ev = evolvePath(p, d);

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ overflow: "visible", ...style }}>
      <path
        d={d}
        fill="none"
        stroke={DESK_COLORS.crimson}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={ev.strokeDasharray}
        strokeDashoffset={ev.strokeDashoffset}
      />
    </svg>
  );
};

/** Hand-drawn single or double crimson underline. */
export const InkUnderline: React.FC<{
  width?: number;
  double?: boolean;
  delay?: number;
  strokeWidth?: number;
  style?: React.CSSProperties;
}> = ({ width = 320, double = false, delay = 8, strokeWidth = 7, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p1 = inkDrawProgress(frame, fps, delay, 0.34);
  const p2 = inkDrawProgress(frame, fps, delay + Math.round(fps * 0.14), 0.3);

  const d1 = `M 4 10 Q ${width * 0.5} 4 ${width - 4} 9`;
  const d2 = `M 14 22 Q ${width * 0.52} 17 ${width - 10} 21`;
  const ev1 = evolvePath(p1, d1);
  const ev2 = evolvePath(p2, d2);

  return (
    <svg width={width} height={double ? 28 : 16} viewBox={`0 0 ${width} ${double ? 28 : 16}`} style={{ overflow: "visible", ...style }}>
      <path
        d={d1}
        fill="none"
        stroke={DESK_COLORS.crimson}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={ev1.strokeDasharray}
        strokeDashoffset={ev1.strokeDashoffset}
      />
      {double ? (
        <path
          d={d2}
          fill="none"
          stroke={DESK_COLORS.crimson}
          strokeWidth={Math.max(4, strokeWidth - 2)}
          strokeLinecap="round"
          strokeDasharray={ev2.strokeDasharray}
          strokeDashoffset={ev2.strokeDashoffset}
        />
      ) : null}
    </svg>
  );
};

/** Organic hand-drawn crimson oval loop around a UI element or keyword. */
export const InkCircle: React.FC<{
  width?: number;
  height?: number;
  delay?: number;
  strokeWidth?: number;
  style?: React.CSSProperties;
}> = ({ width = 260, height = 84, delay = 10, strokeWidth = 6, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = inkDrawProgress(frame, fps, delay, 0.46);
  const rx = width * 0.47;
  const ry = height * 0.44;
  const cx = width * 0.5;
  const cy = height * 0.5;
  // Slightly open hand-drawn ellipse loop
  const d = `M ${cx - rx * 0.72} ${cy - ry * 0.75} C ${cx + rx * 0.25} ${cy - ry * 1.12}, ${cx + rx * 1.15} ${cy - ry * 0.45}, ${cx + rx * 0.96} ${cy + ry * 0.22} C ${cx + rx * 0.76} ${cy + ry * 1.04}, ${cx - rx * 0.68} ${cy + ry * 1.06}, ${cx - rx * 0.96} ${cy + ry * 0.14} C ${cx - rx * 1.08} ${cy - ry * 0.52}, ${cx - rx * 0.42} ${cy - ry * 0.94}, ${cx + rx * 0.08} ${cy - ry * 0.88}`;
  const ev = evolvePath(p, d);

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ overflow: "visible", pointerEvents: "none", ...style }}>
      <path
        d={d}
        fill="none"
        stroke={DESK_COLORS.crimson}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={ev.strokeDasharray}
        strokeDashoffset={ev.strokeDashoffset}
      />
    </svg>
  );
};

/** Two-stroke giant red pen X crossing out code or an offline cloud. */
export const InkCrossX: React.FC<{
  size?: number;
  delay?: number;
  strokeWidth?: number;
  style?: React.CSSProperties;
}> = ({ size = 260, delay = 12, strokeWidth = 14, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p1 = inkDrawProgress(frame, fps, delay, 0.26);
  const p2 = inkDrawProgress(frame, fps, delay + Math.round(fps * 0.18), 0.26);

  const d1 = `M ${size * 0.12} ${size * 0.12} Q ${size * 0.52} ${size * 0.48} ${size * 0.88} ${size * 0.88}`;
  const d2 = `M ${size * 0.88} ${size * 0.14} Q ${size * 0.48} ${size * 0.52} ${size * 0.12} ${size * 0.88}`;
  const ev1 = evolvePath(p1, d1);
  const ev2 = evolvePath(p2, d2);

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ overflow: "visible", pointerEvents: "none", ...style }}>
      <path
        d={d1}
        fill="none"
        stroke={DESK_COLORS.crimson}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={ev1.strokeDasharray}
        strokeDashoffset={ev1.strokeDashoffset}
      />
      <path
        d={d2}
        fill="none"
        stroke={DESK_COLORS.crimson}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={ev2.strokeDasharray}
        strokeDashoffset={ev2.strokeDashoffset}
      />
    </svg>
  );
};

/** Curved crimson dashed connector arrow between two screen nodes. */
export const InkDashedArrow: React.FC<{
  width?: number;
  height?: number;
  delay?: number;
  style?: React.CSSProperties;
}> = ({ width = 260, height = 130, delay = 10, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = inkDrawProgress(frame, fps, delay, 0.45);
  const d = `M 16 ${height - 18} Q ${width * 0.42} 14 ${width - 20} 36`;

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ overflow: "visible", pointerEvents: "none", ...style }}>
      <path
        d={d}
        fill="none"
        stroke={DESK_COLORS.crimson}
        strokeWidth={4}
        strokeDasharray="10 8"
        strokeLinecap="round"
        opacity={p}
      />
      <circle cx={width - 18} cy={36} r={6} fill={DESK_COLORS.crimson} opacity={p} />
    </svg>
  );
};

/** Crisp crimson uppercase tape label pill (e.g. "TOOL 1 · OPEN APPS", "FREE"). */
export const RedTapeBadge: React.FC<{
  text: string;
  delay?: number;
  size?: number;
  style?: React.CSSProperties;
}> = ({ text, delay = 8, size = 24, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadDeskFonts();
  const p = deskSpring(frame, fps, delay, 220, 18);

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "10px 20px",
        borderRadius: 4,
        backgroundColor: DESK_COLORS.crimson,
        color: "#FFFFFF",
        fontFamily: fonts.mono,
        fontSize: size,
        fontWeight: 700,
        letterSpacing: "0.08em",
        textTransform: "uppercase",
        boxShadow: "0 8px 20px rgba(217, 43, 43, 0.28)",
        opacity: interpolate(p, [0, 0.3], [0, 1], CLAMP),
        transform: `scale(${interpolate(p, [0, 1], [0.88, 1], CLAMP)})`,
        ...style,
      }}
    >
      {text}
    </div>
  );
};
