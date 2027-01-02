import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { computeFittedFontSize, SPRING_SNAPPY, springWithPreset } from "../../motion";
import { DEFAULT_COLORS, DEFAULT_FONTS, DEFAULT_LAYOUT } from "./theme";

const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

/**
 * Two-line mixed editorial header with smooth blur-to-sharp entrance, auto-fitted type,
 * and optional word-synced `revealFrame` emphasis bump.
 */
export const HeaderText: React.FC<{
  line1: string;
  line2?: string;
  dark?: boolean;
  revealFrame?: number;
}> = ({ line1, line2, dark = false, revealFrame }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const p1 = springWithPreset(frame, fps, 0, SPRING_SNAPPY);
  const p2 = springWithPreset(frame, fps, 5, SPRING_SNAPPY);
  const revealBump =
    revealFrame !== undefined && frame >= revealFrame
      ? 1 + Math.sin(Math.min(1, (frame - revealFrame) / 10) * Math.PI) * 0.055
      : 1;

  const line1Size = computeFittedFontSize(line1, 860, DEFAULT_FONTS.sans, "800", 48, 68);
  const line2Size = line2 ? computeFittedFontSize(line2, 860, DEFAULT_FONTS.serifItalic, "400", 52, 76) : 74;

  const blur1 = interpolate(p1, [0, 1], [10, 0], CLAMP);
  const y1 = interpolate(p1, [0, 1], [16, 0], CLAMP);

  const blur2 = interpolate(p2, [0, 1], [12, 0], CLAMP);
  const y2 = interpolate(p2, [0, 1], [18, 0], CLAMP);

  const ink1 = dark ? DEFAULT_COLORS.inkDark : DEFAULT_COLORS.inkLight;
  const ink2 = dark ? DEFAULT_COLORS.navyOnDark : DEFAULT_COLORS.navy;

  return (
    <div
      style={{
        position: "absolute",
        top: DEFAULT_LAYOUT.headerTop,
        left: DEFAULT_LAYOUT.left,
        right: DEFAULT_LAYOUT.right,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
        zIndex: 20,
      }}
    >
      <div
        style={{
          fontFamily: DEFAULT_FONTS.sans,
          fontSize: line1Size,
          fontWeight: 800,
          lineHeight: 1.06,
          letterSpacing: "-0.035em",
          color: ink1,
          opacity: interpolate(p1, [0, 0.32], [0, 1], CLAMP),
          transform: `translateY(${y1}px) scale(${line2 ? 1 : revealBump})`,
          filter: blur1 > 0.2 ? `blur(${blur1.toFixed(1)}px)` : undefined,
        }}
      >
        {line1}
      </div>

      {line2 ? (
        <div
          style={{
            marginTop: 4,
            fontFamily: DEFAULT_FONTS.serifItalic,
            fontStyle: "italic",
            fontSize: line2Size,
            fontWeight: 400,
            lineHeight: 1.04,
            letterSpacing: "-0.015em",
            color: ink2,
            opacity: interpolate(p2, [0, 0.32], [0, 1], CLAMP),
            transform: `translateY(${y2}px) scale(${revealBump})`,
            filter: blur2 > 0.2 ? `blur(${blur2.toFixed(1)}px)` : undefined,
          }}
        >
          {line2}
        </div>
      ) : null}
    </div>
  );
};
