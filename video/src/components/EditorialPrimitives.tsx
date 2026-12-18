import React from "react";
import { evolvePath } from "@remotion/paths";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { THEME, type Palette } from "../theme";

export const MonoLabel: React.FC<{
  text: string;
  palette: Palette;
  accentColor?: string;
  delay?: number;
}> = ({ text, palette, accentColor, delay = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: Math.max(0, frame - delay), fps, config: { damping: 200 } });
  const color = accentColor ?? palette.accent;

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
      <div
        style={{
          width: interpolate(p, [0, 1], [0, 52]),
          height: 5,
          backgroundColor: color,
        }}
      />
      <span
        style={{
          fontFamily: palette.fonts.mono,
          fontSize: THEME.typeScale.label,
          fontWeight: 600,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color,
          opacity: Math.min(1, p * 1.4),
        }}
      >
        {text}
      </span>
    </div>
  );
};

export const MaskLine: React.FC<{
  children: React.ReactNode;
  palette: Palette;
  delay?: number;
  size: number;
  color?: string;
}> = ({ children, palette, delay = 0, size, color }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: Math.max(0, frame - delay), fps, config: { damping: 200 } });
  const y = interpolate(p, [0, 1], [size * 1.15, 0]);

  return (
    <div style={{ overflow: "hidden", paddingBottom: size * 0.12 }}>
      <div
        style={{
          transform: `translateY(${y}px)`,
          fontSize: size,
          lineHeight: 0.95,
          fontWeight: 900,
          fontFamily: palette.fonts.display,
          letterSpacing: -size * 0.03,
          color: color ?? palette.text,
        }}
      >
        {children}
      </div>
    </div>
  );
};

export const Highlight: React.FC<{
  children: React.ReactNode;
  palette: Palette;
  delay?: number;
  color?: string;
}> = ({ children, palette, delay = 10, color }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: Math.max(0, frame - delay), fps, config: { damping: 200 } });

  return (
    <span style={{ position: "relative", display: "inline-block" }}>
      <span
        style={{
          position: "absolute",
          left: -12,
          right: -12,
          top: "8%",
          bottom: "4%",
          borderRadius: 10,
          background: color ?? palette.highlight,
          transformOrigin: "left center",
          transform: `scaleX(${p})`,
        }}
      />
      <span style={{ position: "relative", color: palette.accentInk }}>{children}</span>
    </span>
  );
};

/** Self-drawing editorial SVG icon (open padlock, shield, zap, layers, etc.). */
export const EditorialGlyph: React.FC<{
  name?: string;
  palette: Palette;
  accentColor?: string;
  delay?: number;
  size?: number;
}> = ({ name = "lock", palette, accentColor, delay = 14, size = 140 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: Math.max(0, frame - delay), fps, config: { damping: 200 } });
  const stroke = accentColor ?? palette.accent;

  const pathsByIcon: Record<string, string[]> = {
    lock: [
      "M 24 52 L 24 94 L 96 94 L 96 52 Z",
      "M 38 52 L 38 34 C 38 18 82 18 82 34",
      "M 60 68 L 60 80",
    ],
    shield: [
      "M 60 14 L 96 28 L 96 58 C 96 82 78 98 60 106 C 42 98 24 82 24 58 L 24 28 Z",
      "M 44 60 L 56 72 L 78 48",
    ],
    zap: ["M 68 14 L 30 64 L 58 64 L 50 106 L 90 54 L 62 54 Z"],
    layers: [
      "M 60 18 L 102 40 L 60 62 L 18 40 Z",
      "M 18 62 L 60 84 L 102 62",
      "M 18 82 L 60 104 L 102 82",
    ],
  };

  const paths = pathsByIcon[(name || "lock").toLowerCase()] ?? pathsByIcon.zap;

  return (
    <svg width={size} height={size} viewBox="0 0 120 120" style={{ display: "block", overflow: "visible" }}>
      {paths.map((d, idx) => {
        const evolved = evolvePath(Math.min(1, Math.max(0, p * 1.15 - idx * 0.12)), d);
        return (
          <path
            key={idx}
            d={d}
            fill="none"
            stroke={idx === 0 ? stroke : palette.text}
            strokeWidth={6}
            strokeLinecap="round"
            strokeLinejoin="round"
            {...evolved}
          />
        );
      })}
    </svg>
  );
};

export const LoopTeasePill: React.FC<{
  text?: string;
  palette: Palette;
  accentColor?: string;
  delay?: number;
}> = ({ text = "WAIT FOR IT", palette, accentColor, delay = 20 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: Math.max(0, frame - delay), fps, config: { damping: 18, stiffness: 160 } });
  const accent = accentColor ?? palette.accent;
  const pulse = 1 + Math.sin(Math.max(0, frame - delay) / 10) * 0.025;

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 16,
        padding: "12px 22px",
        borderRadius: 12,
        background: palette.surface,
        border: `3px solid ${palette.surfaceBorder}`,
        boxShadow: palette.shadow,
        opacity: Math.min(1, p * 1.6),
        transform: `translateY(${interpolate(p, [0, 1], [24, 0])}px) scale(${pulse})`,
      }}
    >
      <span
        style={{
          fontFamily: palette.fonts.mono,
          fontSize: 32,
          fontWeight: 700,
          color: palette.accentInk,
          backgroundColor: accent,
          padding: "2px 12px",
          borderRadius: 6,
        }}
      >
        ?
      </span>
      <span
        style={{
          fontFamily: palette.fonts.mono,
          fontSize: 32,
          fontWeight: 600,
          letterSpacing: "0.06em",
          textTransform: "uppercase",
          color: palette.text,
          filter: "blur(3.5px)",
          userSelect: "none",
        }}
      >
        {text}
      </span>
    </div>
  );
};
