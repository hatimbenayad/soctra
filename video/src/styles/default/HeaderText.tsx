import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { DEFAULT_COLORS, DEFAULT_FONTS, DEFAULT_LAYOUT, tactileSpring } from "./theme";

const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

/**
 * Two-line mixed editorial header with smooth blur-to-sharp entrance:
 * Line 1: Bold Inter (black on light, white on dark)
 * Line 2: Expressive italic Instrument Serif (deep dark blue on light, steel blue on dark)
 */
export const HeaderText: React.FC<{
  line1: string;
  line2?: string;
  dark?: boolean;
}> = ({ line1, line2, dark = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const p1 = tactileSpring(frame, fps, 0, 180, 24);
  const p2 = tactileSpring(frame, fps, 6, 175, 24);

  const blur1 = interpolate(p1, [0, 1], [10, 0], CLAMP);
  const y1 = interpolate(p1, [0, 1], [14, 0], CLAMP);

  const blur2 = interpolate(p2, [0, 1], [12, 0], CLAMP);
  const y2 = interpolate(p2, [0, 1], [16, 0], CLAMP);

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
          fontSize: 66,
          fontWeight: 800,
          lineHeight: 1.06,
          letterSpacing: "-0.035em",
          color: ink1,
          opacity: interpolate(p1, [0, 0.35], [0, 1], CLAMP),
          transform: `translateY(${y1}px)`,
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
            fontSize: 74,
            fontWeight: 400,
            lineHeight: 1.04,
            letterSpacing: "-0.015em",
            color: ink2,
            opacity: interpolate(p2, [0, 0.35], [0, 1], CLAMP),
            transform: `translateY(${y2}px)`,
            filter: blur2 > 0.2 ? `blur(${blur2.toFixed(1)}px)` : undefined,
          }}
        >
          {line2}
        </div>
      ) : null}
    </div>
  );
};
