import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { THEME, type ThemePalette } from "../theme";
import type { WordTiming } from "../types";

interface WordCaptionsProps {
  words: WordTiming[];
  palette: ThemePalette;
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

  return (
    <div
      style={{
        position: "absolute",
        left: THEME.safeZone.left,
        right: THEME.safeZone.right,
        bottom: THEME.safeZone.captionBottom,
        display: "flex",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          backgroundColor: palette.captionBg,
          border: `2px solid ${palette.panelBorder}`,
          borderRadius: 24,
          padding: "20px 30px",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          alignItems: "center",
          gap: "12px 16px",
          boxShadow: "0 18px 44px rgba(0, 0, 0, 0.5)",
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
                  config: { damping: 10, stiffness: 220 },
                })
              : 0;
          const scale = isKeyword && spoken ? 1 + 0.14 * Math.min(1.25, keywordPop) : 1;

          return (
            <span
              key={globalIdx}
              style={{
                display: "inline-block",
                fontFamily: THEME.fonts.sans,
                fontSize: 48,
                fontWeight: isKeyword ? 900 : 700,
                color: isKeyword && spoken ? palette.accentText : spoken ? palette.textPrimary : palette.captionText,
                backgroundColor: isKeyword && spoken ? palette.captionActive : "transparent",
                padding: isKeyword && spoken ? "4px 14px" : "4px 2px",
                borderRadius: 12,
                transform: `scale(${scale})`,
                opacity: spoken ? 1 : 0.65,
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
