import React from "react";
import { evolvePath } from "@remotion/paths";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { CREATOR_CLAMP, creatorSpring, MODE7_COLORS, MODE7_FONTS } from "./theme";

const drawProgress = (frame: number, fps: number, delaySec = 0, durationSec = 0.34): number =>
  interpolate(frame, [delaySec * fps, (delaySec + durationSec) * fps], [0, 1], CREATOR_CLAMP);

/** Curved hand-drawn SVG arrow + arrowhead + optional label. */
export const SketchArrowCallout: React.FC<{
  width?: number;
  height?: number;
  color?: string;
  direction?: "up" | "down" | "left" | "right";
  label?: string;
  delaySec?: number;
  strokeWidth?: number;
  style?: React.CSSProperties;
}> = ({
  width = 220,
  height = 110,
  color = MODE7_COLORS.white,
  direction = "up",
  label,
  delaySec = 0,
  strokeWidth = 5,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = drawProgress(frame, fps, delaySec);
  const ev = evolvePath(p, ARROW_PATHS[direction].shaft);
  const head = evolvePath(interpolate(p, [0.65, 1], [0, 1], CREATOR_CLAMP), ARROW_PATHS[direction].head);

  return (
    <div style={{ position: "relative", width, height, ...style }}>
      <svg width={width} height={height} viewBox="0 0 220 110" style={{ overflow: "visible" }}>
        <path
          d={ARROW_PATHS[direction].shaft}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={ev.strokeDasharray}
          strokeDashoffset={ev.strokeDashoffset}
        />
        <path
          d={ARROW_PATHS[direction].head}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={head.strokeDasharray}
          strokeDashoffset={head.strokeDashoffset}
        />
      </svg>
      {label ? (
        <div
          style={{
            position: "absolute",
            left: labelPos[direction].left,
            top: labelPos[direction].top,
            transform: `translate(-50%, -50%) scale(${interpolate(p, [0.5, 1], [0.8, 1], CREATOR_CLAMP)})`,
            color,
            fontFamily: MODE7_FONTS.sans,
            fontWeight: 800,
            fontSize: 26,
            letterSpacing: "0.02em",
            whiteSpace: "nowrap",
            textShadow: "0 2px 8px rgba(0,0,0,0.65)",
            opacity: interpolate(p, [0.4, 0.9], [0, 1], CREATOR_CLAMP),
          }}
        >
          {label}
        </div>
      ) : null}
    </div>
  );
};

const ARROW_PATHS: Record<"up" | "down" | "left" | "right", { shaft: string; head: string }> = {
  up: {
    shaft: "M 24 98 C 58 76, 122 82, 168 36",
    head: "M 143 40 L 170 32 L 166 61",
  },
  down: {
    shaft: "M 28 16 C 76 32, 122 30, 178 88",
    head: "M 153 82 L 180 90 L 169 64",
  },
  left: {
    shaft: "M 200 22 C 146 34, 94 36, 26 88",
    head: "M 52 80 L 23 90 L 34 62",
  },
  right: {
    shaft: "M 20 88 C 82 74, 138 70, 198 22",
    head: "M 172 26 L 200 19 L 192 48",
  },
};

const labelPos: Record<"up" | "down" | "left" | "right", { left: string; top: string }> = {
  up: { left: "28%", top: "112%" },
  down: { left: "36%", top: "-16%" },
  left: { left: "86%", top: "-12%" },
  right: { left: "16%", top: "112%" },
};

/** Hand-drawn slightly-imperfect rectangle around a highlighted code block. */
export const SketchBox: React.FC<{
  width?: number;
  height?: number;
  color?: string;
  delaySec?: number;
  strokeWidth?: number;
  style?: React.CSSProperties;
}> = ({ width = 760, height = 120, color = MODE7_COLORS.white, delaySec = 0, strokeWidth = 4, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = drawProgress(frame, fps, delaySec, 0.45);
  const d = [
    `M 8 10`,
    `Q ${width * 0.5} 3 ${width - 10} 8`,
    `Q ${width - 2} ${height * 0.5} ${width - 8} ${height - 9}`,
    `Q ${width * 0.52} ${height - 3} 9 ${height - 8}`,
    `Q 3 ${height * 0.48} 8 10`,
  ].join(" ");
  const ev = evolvePath(p, d);
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={{ position: "absolute", overflow: "visible", pointerEvents: "none", ...style }}
    >
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={ev.strokeDasharray}
        strokeDashoffset={ev.strokeDashoffset}
      />
    </svg>
  );
};

/** Hand-drawn organic oval loop around a return / expression line. */
export const SketchOval: React.FC<{
  width?: number;
  height?: number;
  color?: string;
  delaySec?: number;
  strokeWidth?: number;
  style?: React.CSSProperties;
}> = ({ width = 420, height = 86, color = MODE7_COLORS.white, delaySec = 0, strokeWidth = 4, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = drawProgress(frame, fps, delaySec, 0.42);
  const cx = width / 2;
  const cy = height / 2;
  const rx = width / 2 - 10;
  const ry = height / 2 - 8;
  const d =
    `M ${cx - rx} ${cy + 3} ` +
    `C ${cx - rx - 4} ${cy - ry * 1.05}, ${cx + rx * 0.55} ${cy - ry * 1.18}, ${cx + rx} ${cy - 4} ` +
    `C ${cx + rx + 6} ${cy + ry * 1.1}, ${cx - rx * 0.6} ${cy + ry * 1.15}, ${cx - rx} ${cy + 3}`;
  const ev = evolvePath(p, d);
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={{ position: "absolute", overflow: "visible", pointerEvents: "none", ...style }}
    >
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={ev.strokeDasharray}
        strokeDashoffset={ev.strokeDashoffset}
      />
    </svg>
  );
};

/** Angled blue painterly brush-stroke / tape banner with a left-to-right clip reveal. */
export const BrushPartBadge: React.FC<{
  text: string;
  color?: string;
  delaySec?: number;
  rotateDeg?: number;
  style?: React.CSSProperties;
}> = ({ text, color = MODE7_COLORS.blueBrush, delaySec = 0, rotateDeg = -4, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = drawProgress(frame, fps, delaySec, 0.36);
  const clip = interpolate(p, [0, 1], [0, 100], CREATOR_CLAMP);

  return (
    <div
      style={{
        display: "inline-block",
        position: "relative",
        transform: `rotate(${rotateDeg}deg)`,
        ...style,
      }}
    >
      <div
        style={{
          clipPath: `inset(0 ${100 - clip}% 0 0)`,
          background: `linear-gradient(100deg, ${color}, ${color} 82%, rgba(59,130,246,0.82))`,
          padding: "14px 34px",
          borderRadius: "4px 16px 6px 12px",
          boxShadow: "0 8px 20px rgba(37, 99, 235, 0.35)",
          color: MODE7_COLORS.white,
          fontFamily: MODE7_FONTS.sans,
          fontWeight: 900,
          fontSize: 32,
          letterSpacing: "0.11em",
          textTransform: "uppercase",
          whiteSpace: "nowrap",
        }}
      >
        {text}
      </div>
    </div>
  );
};

/** Tilted bordered crimson rubber stamp slamming down with spring overshoot + micro screen shake. */
export const StampSlam: React.FC<{
  text: string;
  delaySec?: number;
  rotateDeg?: number;
  style?: React.CSSProperties;
}> = ({ text, delaySec = 0.55, rotateDeg = -12, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const delayFrames = Math.round(delaySec * fps);
  const s = creatorSpring(frame, fps, delayFrames, 280, 12);
  const scale = interpolate(s, [0, 0.7, 1], [2.4, 0.92, 1], CREATOR_CLAMP);
  const opacity = interpolate(frame, [delayFrames, delayFrames + 3], [0, 1], CREATOR_CLAMP);
  const shake = frame >= delayFrames && frame < delayFrames + 7 ? Math.sin(frame * 2.4) * 5 * (1 - (frame - delayFrames) / 7) : 0;

  return (
    <div
      style={{
        display: "inline-block",
        transform: `translateX(${shake}px) rotate(${rotateDeg}deg) scale(${scale})`,
        opacity,
        border: `8px double ${MODE7_COLORS.crimson}`,
        borderRadius: 10,
        padding: "12px 28px",
        color: MODE7_COLORS.crimson,
        backgroundColor: "rgba(255,255,255,0.10)",
        fontFamily: MODE7_FONTS.sans,
        fontWeight: 900,
        fontSize: 54,
        letterSpacing: "0.09em",
        textTransform: "uppercase",
        boxShadow: "0 6px 18px rgba(220, 38, 38, 0.25)",
        whiteSpace: "nowrap",
        ...style,
      }}
    >
      {text}
    </div>
  );
};
