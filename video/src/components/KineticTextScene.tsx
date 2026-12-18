import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { THEME, type Palette } from "../theme";
import type { IllustrationAnimation, ResolvedAssetPayload } from "../types";
import { EditorialGlyph, Highlight, LoopTeasePill, MaskLine, MonoLabel } from "./EditorialPrimitives";
import { Illustration } from "./Illustration";

interface KineticTextSceneProps {
  title: string;
  badge?: string;
  icon?: string;
  body?: string[];
  illustrationId?: string;
  illustrationAnimation?: IllustrationAnimation;
  illustrationAsset?: ResolvedAssetPayload;
  sceneStart?: number;
  opensLoop?: string;
  closesLoop?: string;
  revealWord?: string;
  revealTime?: number;
  loopTease?: string;
  palette: Palette;
  accentColor?: string;
}

/** Splits a headline into 2-3 balanced lines of ~2-3 words for 120-150px MaskLine display. */
function splitHeadlineLines(title: string): string[] {
  const words = title.trim().split(/\s+/);
  if (words.length <= 2) return [title];
  if (words.length <= 4) {
    const mid = Math.ceil(words.length / 2);
    return [words.slice(0, mid).join(" "), words.slice(mid).join(" ")];
  }
  const perLine = Math.ceil(words.length / 3);
  return [
    words.slice(0, perLine).join(" "),
    words.slice(perLine, perLine * 2).join(" "),
    words.slice(perLine * 2).join(" "),
  ].filter(Boolean);
}

export const KineticTextScene: React.FC<KineticTextSceneProps> = ({
  title,
  badge,
  icon,
  body = [],
  illustrationId,
  illustrationAnimation = "pop-in",
  illustrationAsset,
  sceneStart = 0,
  opensLoop,
  closesLoop,
  revealWord,
  revealTime,
  loopTease,
  palette,
  accentColor,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const accent = accentColor ?? palette.accent;
  const lines = splitHeadlineLines(title);
  const headlineSize = lines.length >= 3 ? 124 : THEME.typeScale.h1;
  const supportIn = spring({ frame: Math.max(0, frame - 22), fps, config: { damping: 200 } });
  const supportText = body.join(" · ");

  const revealDelay =
    revealTime !== undefined ? Math.max(4, Math.round((revealTime - sceneStart) * fps)) : 12;
  const cleanTarget = (revealWord ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

  // Check if any word across the headline matches revealWord; else fall back to first impactful word on line 1
  const hasExplicitMatch =
    Boolean(cleanTarget) &&
    lines.some((ln) => ln.split(" ").some((w) => w.toLowerCase().replace(/[^a-z0-9]/g, "") === cleanTarget));

  const firstWords = lines[0].split(" ");
  const fallbackIdx = firstWords.findIndex((w) => w.length >= 4) !== -1
    ? firstWords.findIndex((w) => w.length >= 4)
    : 0;

  const ruleW = interpolate(spring({ frame: Math.max(0, frame - 12), fps, config: { damping: 200 } }), [0, 1], [0, 180]);
  const revealPop = closesLoop
    ? 1 + 0.04 * Math.sin(Math.min(Math.PI, Math.max(0, (frame - revealDelay) * 0.35)))
    : 1;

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
        transform: `scale(${revealPop})`,
        transformOrigin: "left top",
      }}
    >
      {/* Top third: Mono label + huge masked headline */}
      <div style={{ display: "flex", flexDirection: "column", gap: 30, width: "100%" }}>
        {badge ? <MonoLabel text={badge} palette={palette} accentColor={accent} delay={0} /> : null}

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {lines.map((line, lIdx) => {
            const words = line.split(" ");
            return (
              <MaskLine key={lIdx} palette={palette} delay={4 + lIdx * 5} size={headlineSize}>
                {words.map((w, wIdx) => {
                  const normW = w.toLowerCase().replace(/[^a-z0-9]/g, "");
                  const isMatch = hasExplicitMatch
                    ? normW === cleanTarget
                    : lIdx === 0 && wIdx === fallbackIdx;
                  return (
                    <React.Fragment key={wIdx}>
                      {wIdx > 0 ? " " : ""}
                      {isMatch ? (
                        <Highlight palette={palette} delay={revealDelay} color={palette.highlight}>
                          {w}
                        </Highlight>
                      ) : (
                        w
                      )}
                    </React.Fragment>
                  );
                })}
              </MaskLine>
            );
          })}
        </div>
      </div>

      {/* Middle: Opt-in illustration/icon + optional loop tease pill, else animated editorial accent bar */}
      <div style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 24, paddingLeft: 4 }}>
        {illustrationId && illustrationAsset ? (
          <Illustration
            id={illustrationId}
            animation={illustrationAnimation}
            asset={illustrationAsset}
            palette={palette}
            accentColor={accent}
            size={540}
            delay={12}
          />
        ) : icon ? (
          <EditorialGlyph name={icon} palette={palette} accentColor={accent} delay={14} size={156} />
        ) : (
          <div style={{ width: ruleW, height: 8, backgroundColor: accent }} />
        )}
        {opensLoop ? (
          <LoopTeasePill text={loopTease || opensLoop} palette={palette} accentColor={accent} delay={24} />
        ) : null}
      </div>

      {/* Low in safe box: Support line at 60px */}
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
