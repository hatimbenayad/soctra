import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { THEME, type Palette } from "../theme";
import type { IllustrationAnimation, ResolvedAssetPayload } from "../types";
import { EditorialGlyph, Highlight, MaskLine, MonoLabel } from "./EditorialPrimitives";
import { Illustration } from "./Illustration";

interface KineticTextSceneProps {
  title: string;
  badge?: string;
  icon?: string;
  body?: string[];
  illustrationId?: string;
  illustrationAnimation?: IllustrationAnimation;
  illustrationAsset?: ResolvedAssetPayload;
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

  // Highlight the first impactful word in line 1
  const firstWords = lines[0].split(" ");
  const highlightIdx = firstWords.findIndex((w) => w.length >= 4) !== -1
    ? firstWords.findIndex((w) => w.length >= 4)
    : 0;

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
      {/* Top third: Mono label + huge masked headline */}
      <div style={{ display: "flex", flexDirection: "column", gap: 30, width: "100%" }}>
        {badge ? <MonoLabel text={badge} palette={palette} accentColor={accent} delay={0} /> : null}

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {lines.map((line, lIdx) => {
            if (lIdx === 0) {
              return (
                <MaskLine key={lIdx} palette={palette} delay={4} size={headlineSize}>
                  {firstWords.map((w, wIdx) => (
                    <React.Fragment key={wIdx}>
                      {wIdx > 0 ? " " : ""}
                      {wIdx === highlightIdx ? (
                        <Highlight palette={palette} delay={12} color={palette.highlight}>
                          {w}
                        </Highlight>
                      ) : (
                        w
                      )}
                    </React.Fragment>
                  ))}
                </MaskLine>
              );
            }
            return (
              <MaskLine key={lIdx} palette={palette} delay={4 + lIdx * 5} size={headlineSize}>
                {line}
              </MaskLine>
            );
          })}
        </div>
      </div>

      {/* Middle: Opt-in illustration/icon only when explicitly specified; otherwise a clean animated editorial rule */}
      <div style={{ width: "100%", display: "flex", justifyContent: "flex-start", paddingLeft: 4 }}>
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
          <div
            style={{
              width: interpolate(spring({ frame: Math.max(0, frame - 12), fps, config: { damping: 200 } }), [0, 1], [0, 180]),
              height: 8,
              backgroundColor: accent,
            }}
          />
        )}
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
