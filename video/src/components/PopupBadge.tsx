import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp, springAt } from "../anim";
import { THEME, type ThemePalette } from "../theme";

interface PopupBadgeProps {
  title: string;
  badge?: string;
  body?: string[];
  palette: ThemePalette;
}

export const PopupBadge: React.FC<PopupBadgeProps> = ({
  title,
  badge = "NOTE",
  body = [],
  palette,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const words = title.split(" ");
  const badgeIn = springAt(frame, fps, 0, 10, 190);
  const bob = Math.sin(frame / 11) * 4;
  const pulse = 0.5 + 0.5 * Math.sin(frame / 9);

  const wordsDone = 8 + words.length * 4;
  const underline = interpolate(frame, [wordsDone, wordsDone + 14], [0, 1], clamp);
  const bodyIn = springAt(frame, fps, wordsDone + 6, 16, 120);

  return (
    <div
      style={{
        width: "100%",
        backgroundColor: palette.panelBg,
        border: `3px solid ${palette.accent}`,
        borderRadius: THEME.radius,
        padding: "56px 52px 60px",
        boxSizing: "border-box",
        boxShadow: `0 0 ${36 + pulse * 34}px ${palette.glowStrong}`,
      }}
    >
      <div
        style={{
          display: "inline-block",
          fontFamily: THEME.fonts.mono,
          fontSize: 26,
          fontWeight: 800,
          letterSpacing: 2,
          color: palette.accentText,
          backgroundImage: `linear-gradient(90deg, ${palette.accent}, ${palette.accent2})`,
          padding: "10px 24px",
          borderRadius: 999,
          marginBottom: 34,
          transform: `translateY(${bob}px) scale(${interpolate(badgeIn, [0, 1], [0.4, 1])})`,
          opacity: Math.min(1, badgeIn),
        }}
      >
        {badge}
      </div>

      <div
        style={{
          fontFamily: THEME.fonts.sans,
          fontSize: 74,
          fontWeight: 900,
          lineHeight: 1.08,
          color: palette.textPrimary,
          letterSpacing: -1,
          display: "flex",
          flexWrap: "wrap",
          gap: "0 20px",
        }}
      >
        {words.map((word, i) => {
          const p = springAt(frame, fps, 8 + i * 4, 13, 170);
          return (
            <span
              key={i}
              style={{
                display: "inline-block",
                opacity: Math.min(1, p),
                transform: `translateY(${interpolate(p, [0, 1], [44, 0])}px)`,
              }}
            >
              {word}
            </span>
          );
        })}
      </div>

      <div
        style={{
          height: 8,
          width: `${underline * 100}%`,
          borderRadius: 999,
          marginTop: 28,
          backgroundImage: `linear-gradient(90deg, ${palette.accent}, ${palette.accent2})`,
          boxShadow: `0 0 20px ${palette.glowStrong}`,
        }}
      />

      {body.length > 0 && (
        <div
          style={{
            marginTop: 30,
            fontFamily: THEME.fonts.sans,
            fontSize: 38,
            lineHeight: 1.4,
            color: palette.textSecondary,
            opacity: Math.min(1, bodyIn),
            transform: `translateY(${interpolate(bodyIn, [0, 1], [24, 0])}px)`,
          }}
        >
          {body.join(" ")}
        </div>
      )}
    </div>
  );
};
