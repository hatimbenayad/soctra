import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { blurFocusReveal, staggerFrames } from "./motion";
import { APPLE_TOKENS, loadAppleFonts, type AppleAccentTokens } from "./theme";

/** Small muted uppercase eyebrow label above Apple headlines. */
export const AppleEyebrow: React.FC<{
  text: string;
  accent: AppleAccentTokens;
  inverted?: boolean;
  delay?: number;
  align?: "center" | "left";
}> = ({ text, accent, inverted = false, delay = 0, align = "center" }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadAppleFonts();
  const rev = blurFocusReveal(frame, fps, delay, 10);

  return (
    <div
      style={{
        fontFamily: fonts.display,
        fontSize: 30,
        fontWeight: 600,
        letterSpacing: "0.06em",
        textTransform: "uppercase",
        color: inverted ? accent.primary : accent.primary,
        textAlign: align,
        opacity: rev.opacity,
        transform: `translateY(${rev.y}px)`,
      }}
    >
      {text}
    </div>
  );
};

/**
 * SF-Pro-inspired display headline: tight tracking, staggered word reveal,
 * optional gradient fill on a single focal accent word.
 */
export const AppleHeadline: React.FC<{
  text: string;
  accent: AppleAccentTokens;
  accentWord?: string;
  inverted?: boolean;
  size?: number;
  align?: "center" | "left";
  baseDelay?: number;
}> = ({
  text,
  accent,
  accentWord,
  inverted = false,
  size = 112,
  align = "center",
  baseDelay = 2,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadAppleFonts();
  const surface = inverted ? APPLE_TOKENS.light : APPLE_TOKENS.dark;

  const words = text.trim().split(/\s+/).filter(Boolean);
  const normAccent = accentWord?.toLowerCase().replace(/[^a-z0-9]/g, "") ?? "";

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        justifyContent: align === "center" ? "center" : "flex-start",
        gap: "6px 20px",
        fontFamily: fonts.display,
        fontSize: size,
        fontWeight: 700,
        lineHeight: 1.02,
        letterSpacing: "-0.04em",
        textAlign: align,
      }}
    >
      {words.map((word, idx) => {
        const clean = word.toLowerCase().replace(/[^a-z0-9]/g, "");
        const isAccent = Boolean(
          normAccent ? clean === normAccent || clean.includes(normAccent) : words.length >= 2 && idx === words.length - 1,
        );
        const rev = blurFocusReveal(frame, fps, baseDelay + staggerFrames(idx, 75, fps), 20);

        const gradientStyle: React.CSSProperties = isAccent
          ? inverted
            ? { color: accent.primary }
            : {
                backgroundImage: accent.gradient,
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                color: "transparent",
              }
          : { color: surface.text };

        return (
          <span
            key={`${word}-${idx}`}
            style={{
              display: "inline-block",
              opacity: rev.opacity,
              transform: `translateY(${rev.y}px) scale(${rev.scale})`,
              filter: rev.filter,
              ...gradientStyle,
            }}
          >
            {word}
          </span>
        );
      })}
    </div>
  );
};

/** Calm silver supporting copy beneath hero titles or mockups. */
export const AppleSubtitle: React.FC<{
  text: string;
  inverted?: boolean;
  delay?: number;
  align?: "center" | "left";
  size?: number;
}> = ({ text, inverted = false, delay = 10, align = "center", size = 38 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadAppleFonts();
  const surface = inverted ? APPLE_TOKENS.light : APPLE_TOKENS.dark;
  const rev = blurFocusReveal(frame, fps, delay, 14);

  return (
    <div
      style={{
        fontFamily: fonts.display,
        fontSize: size,
        fontWeight: 500,
        lineHeight: 1.32,
        letterSpacing: "-0.015em",
        color: surface.textSubtle,
        textAlign: align,
        opacity: rev.opacity,
        transform: `translateY(${rev.y}px)`,
      }}
    >
      {text}
    </div>
  );
};
