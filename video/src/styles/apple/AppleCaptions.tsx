import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { CAIRO_FONT_FAMILY, hasRtlWords, isRtlText } from "../../utils/rtl";
import type { WordTiming } from "../../types";
import { appleSpring } from "./motion";
import { APPLE_TOKENS, loadAppleFonts, type AppleAccentTokens } from "./theme";

const WORDS_PER_CHUNK = 5;

/**
 * Minimal, frameless Apple-style captions in the vertical 9:16 safe zone.
 * Keeps focus on the hero subject while keeping every spoken word legible.
 */
export const AppleCaptions: React.FC<{
  words: WordTiming[];
  accent: AppleAccentTokens;
  inverted?: boolean;
}> = ({ words, accent, inverted = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadAppleFonts();
  const now = frame / fps;

  if (!words.length) {
    return null;
  }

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

  const chunkIndex = Math.floor(activeIdx / WORDS_PER_CHUNK);
  const chunkStart = chunkIndex * WORDS_PER_CHUNK;
  const visibleWords = words.slice(chunkStart, chunkStart + WORDS_PER_CHUNK);
  const rtl = hasRtlWords(visibleWords);

  if (rtl) {
    return (
      <div
        style={{
          position: "absolute",
          left: APPLE_TOKENS.safeBox.left,
          right: APPLE_TOKENS.safeBox.right,
          bottom: APPLE_TOKENS.safeBox.captionBottom,
          display: "flex",
          justifyContent: "center",
          pointerEvents: "none",
        }}
      >
        <div
          dir="rtl"
          style={{
            display: "block",
            direction: "rtl",
            unicodeBidi: "normal",
            textAlign: "center",
            lineHeight: 1.28,
            padding: "14px 24px",
            borderRadius: 20,
            background: inverted ? "rgba(245, 245, 247, 0.78)" : "rgba(8, 8, 12, 0.56)",
            border: `1px solid ${inverted ? "rgba(29,29,31,0.08)" : "rgba(255,255,255,0.09)"}`,
            maxWidth: "100%",
          }}
        >
          {visibleWords.map((w, idx) => {
            const globalIdx = chunkStart + idx;
            const spoken = now >= w.start;
            const isCurrent = globalIdx === activeIdx && spoken;
            const isKeyword = w.is_keyword === true;
            const color =
              isKeyword && spoken
                ? accent.primary
                : spoken
                  ? inverted
                    ? APPLE_TOKENS.light.text
                    : APPLE_TOKENS.dark.text
                  : inverted
                    ? "rgba(29, 29, 31, 0.42)"
                    : "rgba(245, 245, 247, 0.44)";

            return (
              <React.Fragment key={globalIdx}>
                {idx > 0 ? " " : null}
                <span
                  style={{
                    display: "inline",
                    fontFamily: isRtlText(w.word) ? CAIRO_FONT_FAMILY : fonts.display,
                    fontSize: isCurrent ? 46 : 44,
                    fontWeight: isKeyword && spoken ? 700 : 600,
                    letterSpacing: isRtlText(w.word) ? "0em" : "-0.02em",
                    color,
                    textShadow: inverted ? "none" : "0 4px 18px rgba(0, 0, 0, 0.72)",
                  }}
                >
                  {w.word}
                </span>
              </React.Fragment>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        position: "absolute",
        left: APPLE_TOKENS.safeBox.left,
        right: APPLE_TOKENS.safeBox.right,
        bottom: APPLE_TOKENS.safeBox.captionBottom,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          alignItems: "center",
          gap: "8px 14px",
          padding: "14px 24px",
          borderRadius: 20,
          background: inverted ? "rgba(245, 245, 247, 0.78)" : "rgba(8, 8, 12, 0.56)",
          border: `1px solid ${inverted ? "rgba(29,29,31,0.08)" : "rgba(255,255,255,0.09)"}`,
        }}
      >
        {visibleWords.map((w, idx) => {
          const globalIdx = chunkStart + idx;
          const spoken = now >= w.start;
          const isCurrent = globalIdx === activeIdx && spoken;
          const isKeyword = w.is_keyword === true;
          const pop =
            spoken && (isCurrent || isKeyword)
              ? appleSpring(Math.max(0, Math.round((now - w.start) * fps)), fps, { preset: "subtlePop" })
              : 0;
          const scale = isCurrent ? 1 + 0.045 * Math.min(1.05, pop) : 1;

          const color =
            isKeyword && spoken
              ? accent.primary
              : spoken
                ? inverted
                  ? APPLE_TOKENS.light.text
                  : APPLE_TOKENS.dark.text
                : inverted
                  ? "rgba(29, 29, 31, 0.42)"
                  : "rgba(245, 245, 247, 0.44)";

          return (
            <span
              key={globalIdx}
              style={{
                display: "inline-block",
                fontFamily: fonts.display,
                fontSize: 44,
                fontWeight: isKeyword && spoken ? 700 : 600,
                letterSpacing: "-0.02em",
                color,
                transform: `scale(${scale})`,
                textShadow: inverted ? "none" : "0 4px 18px rgba(0, 0, 0, 0.72)",
              }}
            >
              {w.word}
            </span>
          );
        })}
      </div>
    </div>
  );
};
