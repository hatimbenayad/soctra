import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { THEME, type Palette } from "../theme";
import { CAIRO_FONT_FAMILY, hasRtlWords, isRtlText } from "../utils/rtl";
import type { WordTiming } from "../types";

interface WordCaptionsProps {
  words: WordTiming[];
  palette: Palette;
}

const WORDS_PER_CHUNK = 5;

export const WordCaptions: React.FC<WordCaptionsProps> = ({ words, palette }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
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
          left: THEME.safeBox.left,
          right: THEME.safeBox.right,
          bottom: THEME.safeBox.captionBottom,
          display: "flex",
          justifyContent: "flex-end",
        }}
      >
        <div
          dir="rtl"
          style={{
            background: palette.surface,
            border: `2px solid ${palette.surfaceBorder}`,
            borderRadius: 20,
            padding: "18px 26px",
            display: "block",
            direction: "rtl",
            unicodeBidi: "normal",
            textAlign: "right",
            lineHeight: 1.32,
            boxShadow: palette.shadow,
            maxWidth: "100%",
          }}
        >
          {visibleWords.map((w, idx) => {
            const globalIdx = chunkStart + idx;
            const isKeyword = w.is_keyword === true;
            const spoken = now >= w.start;
            return (
              <React.Fragment key={globalIdx}>
                {idx > 0 ? " " : null}
                <span
                  style={{
                    display: "inline",
                    fontFamily: isRtlText(w.word) ? CAIRO_FONT_FAMILY : palette.fonts.display,
                    fontSize: isKeyword && spoken ? 50 : 46,
                    fontWeight: isKeyword ? 900 : 800,
                    color: isKeyword && spoken ? palette.accentInk : spoken ? palette.text : palette.textMuted,
                    backgroundColor: isKeyword && spoken ? palette.highlight : "transparent",
                    padding: isKeyword && spoken ? "2px 10px" : undefined,
                    borderRadius: 10,
                    opacity: spoken ? 1 : 0.72,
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
        left: THEME.safeBox.left,
        right: THEME.safeBox.right,
        bottom: THEME.safeBox.captionBottom,
        display: "flex",
        justifyContent: "flex-start",
      }}
    >
      <div
        style={{
          background: palette.surface,
          border: `2px solid ${palette.surfaceBorder}`,
          borderRadius: 20,
          padding: "18px 26px",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "flex-start",
          alignItems: "center",
          gap: "10px 14px",
          boxShadow: palette.shadow,
        }}
      >
        {visibleWords.map((w, idx) => {
          const globalIdx = chunkStart + idx;
          const isKeyword = w.is_keyword === true;
          const spoken = now >= w.start;
          const keywordPop =
            isKeyword && spoken
              ? spring({
                  frame: Math.max(0, Math.round((now - w.start) * fps)),
                  fps,
                  config: { damping: 12, stiffness: 220 },
                })
              : 0;
          const scale = isKeyword && spoken ? 1 + 0.12 * Math.min(1.2, keywordPop) : 1;

          return (
            <span
              key={globalIdx}
              style={{
                display: "inline-block",
                fontFamily: palette.fonts.display,
                fontSize: 48,
                fontWeight: isKeyword ? 900 : 800,
                color: isKeyword && spoken ? palette.accentInk : spoken ? palette.text : palette.textMuted,
                backgroundColor: isKeyword && spoken ? palette.highlight : "transparent",
                padding: isKeyword && spoken ? "4px 14px" : "4px 2px",
                borderRadius: 10,
                transform: `scale(${scale})`,
                opacity: spoken ? 1 : 0.72,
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
