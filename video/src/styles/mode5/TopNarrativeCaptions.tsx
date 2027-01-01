import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { CAIRO_FONT_FAMILY, hasRtlWords, isRtlText } from "../../utils/rtl";
import type { WordTiming } from "../../types";
import { DESK_COLORS, DESK_LAYOUT, deskSpring, loadDeskFonts } from "./theme";

const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };
const WORDS_PER_GROUP = 7;

/**
 * Top-anchored editorial narrative captions (signature examp.mp4 style):
 * - Tiny monospace `// comment` line above
 * - Bold black Inter sans for normal words
 * - Crimson Italic Instrument Serif for emphasis/keyword words
 */
export const TopNarrativeCaptions: React.FC<{
  words: WordTiming[];
  comment?: string;
}> = ({ words, comment }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadDeskFonts();
  const now = frame / fps;

  let activeIdx = words.findIndex((w) => now >= w.start && now <= w.end);
  if (activeIdx === -1) {
    for (let i = words.length - 1; i >= 0; i--) {
      if (now >= words[i].start) {
        activeIdx = i;
        break;
      }
    }
  }
  if (activeIdx === -1) {
    activeIdx = 0;
  }

  const chunkIdx = Math.floor(activeIdx / WORDS_PER_GROUP);
  const chunkStart = chunkIdx * WORDS_PER_GROUP;
  const visible = words.slice(chunkStart, chunkStart + WORDS_PER_GROUP);
  const rtl = hasRtlWords(visible);

  const commentText = comment
    ? comment.trim().startsWith("//")
      ? comment.trim()
      : `// ${comment.trim().toLowerCase()}`
    : "// breakdown";

  if (rtl) {
    return (
      <div
        style={{
          position: "absolute",
          left: DESK_LAYOUT.captionLeft,
          right: DESK_LAYOUT.captionRight,
          top: DESK_LAYOUT.topCommentY,
          display: "flex",
          flexDirection: "column",
          gap: 14,
          zIndex: 20,
          pointerEvents: "none",
        }}
      >
        <div
          dir={isRtlText(commentText) ? "rtl" : "ltr"}
          style={{
            fontFamily: isRtlText(commentText) ? CAIRO_FONT_FAMILY : fonts.mono,
            fontSize: 24,
            fontWeight: 500,
            color: DESK_COLORS.muted,
            letterSpacing: isRtlText(commentText) ? "0em" : "0.02em",
            textAlign: "right",
          }}
        >
          {commentText}
        </div>
        {visible.length > 0 ? (
          <div
            dir="rtl"
            style={{
              display: "block",
              direction: "rtl",
              unicodeBidi: "normal",
              textAlign: "right",
              lineHeight: 1.24,
            }}
          >
            {visible.map((w, idx) => {
              const globalIdx = chunkStart + idx;
              const spoken = now >= w.start;
              const isKeyword = w.is_keyword === true;
              const opacity = spoken ? 1 : 0.22;
              const rtlWord = isRtlText(w.word);
              return (
                <React.Fragment key={globalIdx}>
                  {idx > 0 ? " " : null}
                  <span
                    style={{
                      display: "inline",
                      fontFamily: rtlWord ? CAIRO_FONT_FAMILY : isKeyword ? fonts.serif : fonts.sans,
                      fontStyle: rtlWord ? "normal" : isKeyword ? "italic" : "normal",
                      fontSize: isKeyword ? 66 : 56,
                      fontWeight: rtlWord ? (isKeyword ? 800 : 700) : isKeyword ? 400 : 700,
                      letterSpacing: rtlWord ? "0em" : isKeyword ? "-0.01em" : "-0.03em",
                      color: isKeyword ? DESK_COLORS.crimson : DESK_COLORS.ink,
                      opacity,
                    }}
                  >
                    {w.word}
                  </span>
                </React.Fragment>
              );
            })}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div
      style={{
        position: "absolute",
        left: DESK_LAYOUT.captionLeft,
        right: DESK_LAYOUT.captionRight,
        top: DESK_LAYOUT.topCommentY,
        display: "flex",
        flexDirection: "column",
        gap: 14,
        zIndex: 20,
        pointerEvents: "none",
      }}
    >
      {/* Subtle monospace comment tag */}
      <div
        style={{
          fontFamily: fonts.mono,
          fontSize: 24,
          fontWeight: 500,
          color: DESK_COLORS.muted,
          letterSpacing: "0.02em",
        }}
      >
        {commentText}
      </div>

      {/* Mixed Inter Bold + Crimson Italic Instrument Serif live sentence */}
      {visible.length > 0 ? (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "baseline",
            gap: "6px 14px",
            lineHeight: 1.12,
          }}
        >
          {visible.map((w, idx) => {
            const globalIdx = chunkStart + idx;
            const spoken = now >= w.start;
            const isKeyword = w.is_keyword === true;
            const ageFrames = spoken ? Math.max(0, Math.round((now - w.start) * fps)) : 0;
            const pop = spoken ? deskSpring(ageFrames, fps, 0, 260, 22) : 0;
            const opacity = spoken ? interpolate(pop, [0, 0.4], [0.22, 1], CLAMP) : 0.14;
            const riseY = spoken ? interpolate(pop, [0, 1], [10, 0], CLAMP) : 10;

            return (
              <span
                key={globalIdx}
                style={{
                  display: "inline-block",
                  fontFamily: isKeyword ? fonts.serif : fonts.sans,
                  fontStyle: isKeyword ? "italic" : "normal",
                  fontSize: isKeyword ? 72 : 58,
                  fontWeight: isKeyword ? 400 : 700,
                  letterSpacing: isKeyword ? "-0.01em" : "-0.03em",
                  color: isKeyword ? DESK_COLORS.crimson : DESK_COLORS.ink,
                  opacity,
                  transform: `translateY(${riseY}px)`,
                }}
              >
                {w.word}
              </span>
            );
          })}
        </div>
      ) : null}
    </div>
  );
};
