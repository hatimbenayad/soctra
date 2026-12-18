import React from "react";
import { fitText } from "@remotion/layout-utils";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp } from "../anim";
import { THEME, type Palette } from "../theme";
import type { IllustrationAnimation, ResolvedAssetPayload, StatItem } from "../types";
import { LoopTeasePill, MonoLabel } from "./EditorialPrimitives";
import { Illustration } from "./Illustration";

interface BigNumberSceneProps {
  title: string;
  number?: number;
  prefix?: string;
  suffix?: string;
  body?: string[];
  stats?: StatItem[];
  illustrationId?: string;
  illustrationAnimation?: IllustrationAnimation;
  illustrationAsset?: ResolvedAssetPayload;
  opensLoop?: string;
  loopTease?: string;
  palette: Palette;
  accentColor?: string;
}

export const BigNumberScene: React.FC<BigNumberSceneProps> = ({
  title,
  number,
  prefix = "",
  suffix = "",
  body = [],
  stats = [],
  illustrationId,
  illustrationAnimation = "idle",
  illustrationAsset,
  opensLoop,
  loopTease,
  palette,
  accentColor,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const accent = accentColor ?? palette.accent;

  // Resolve target from either `number` or first `stats` entry
  const target = number !== undefined ? number : stats[0]?.value ?? 0;
  const resolvedPrefix = prefix || stats[0]?.prefix || "";
  const resolvedSuffix = suffix || stats[0]?.suffix || "";
  const supportText =
    body.length > 0
      ? body.join(" · ")
      : stats.length > 0
        ? stats.map((s) => `${s.label}: ${s.prefix ?? ""}${s.value}${s.suffix ?? ""}`).join(" · ")
        : "";

  const progress = spring({ frame: Math.max(0, frame - 6), fps, config: { damping: 200 }, durationInFrames: 36 });
  const current = Number.isInteger(target)
    ? Math.round(interpolate(progress, [0, 1], [0, target], clamp))
    : Number(interpolate(progress, [0, 1], [0, target], clamp).toFixed(1));
  const formatted = current.toLocaleString("en-US");
  const finalStr = `${resolvedPrefix}${target.toLocaleString("en-US")}`;

  // Size from final value so layout never jumps while counting
  const { fontSize } = fitText({
    text: finalStr,
    withinWidth: THEME.safeBox.width - (resolvedSuffix ? 220 : 20),
    fontFamily: palette.fonts.display,
    fontWeight: "900",
  });
  const heroSize = Math.max(THEME.typeScale.hero, Math.min(fontSize, 360));
  const supportIn = spring({ frame: Math.max(0, frame - 20), fps, config: { damping: 200 } });

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        alignItems: "flex-start",
        paddingTop: 28,
        paddingBottom: 24,
        boxSizing: "border-box",
      }}
    >
      {/* Top: 38px mono label */}
      <MonoLabel text={title} palette={palette} accentColor={accent} delay={0} />

      {/* Middle: Giant cardless tabular number + unit + thin fill line */}
      <div style={{ width: "100%" }}>
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            gap: 18,
            flexWrap: "wrap",
          }}
        >
          <span
            style={{
              fontFamily: palette.fonts.display,
              fontSize: heroSize,
              fontWeight: 900,
              lineHeight: 0.85,
              letterSpacing: -heroSize * 0.04,
              fontVariantNumeric: "tabular-nums",
              color: palette.text,
            }}
          >
            {resolvedPrefix}
            {formatted}
          </span>
          {resolvedSuffix ? (
            <span
              style={{
                fontFamily: palette.fonts.display,
                fontSize: THEME.typeScale.h2,
                fontWeight: 900,
                lineHeight: 0.95,
                color: accent,
              }}
            >
              {resolvedSuffix}
            </span>
          ) : null}
        </div>

        {/* Thin full-width fill line */}
        <div
          style={{
            marginTop: 42,
            width: "100%",
            height: 8,
            backgroundColor: palette.surfaceBorder,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${progress * 100}%`,
              height: "100%",
              backgroundColor: accent,
            }}
          />
        </div>

        {illustrationId && illustrationAsset ? (
          <div style={{ marginTop: 34, display: "flex", justifyContent: "flex-start" }}>
            <Illustration
              id={illustrationId}
              animation={illustrationAnimation}
              asset={illustrationAsset}
              palette={palette}
              accentColor={accent}
              size={420}
              delay={10}
            />
          </div>
        ) : null}
        {opensLoop ? (
          <div style={{ marginTop: 28 }}>
            <LoopTeasePill text={loopTease || opensLoop} palette={palette} accentColor={accent} delay={24} />
          </div>
        ) : null}
      </div>

      {/* Low in safe box: 60px support line */}
      {supportText ? (
        <div
          style={{
            fontFamily: palette.fonts.display,
            fontSize: THEME.typeScale.body,
            fontWeight: 800,
            lineHeight: 1.12,
            letterSpacing: -0.5,
            color: palette.text,
            opacity: Math.min(1, supportIn * 1.4),
            transform: `translateY(${interpolate(supportIn, [0, 1], [36, 0])}px)`,
          }}
        >
          {supportText}
        </div>
      ) : (
        <div />
      )}
    </div>
  );
};
