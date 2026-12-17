import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { THEME, type ThemePalette } from "../theme";
import type { WordTiming } from "../types";

interface WordCaptionsProps {
  words: WordTiming[];
  palette: ThemePalette;
}

const WORDS_PER_CHUNK = 6;

export const WordCaptions: React.FC<WordCaptionsProps> = ({ words, palette }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const now = frame / fps;

  if (!words.length) {
    return null;
  }

  // Find active word index, or the most recent word already spoken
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
        left: THEME.safeZone.horizontal,
        right: THEME.safeZone.horizontal,
        bottom: 220,
        display: "flex",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          backgroundColor: palette.captionBg,
          border: `1px solid ${palette.panelBorder}`,
          borderRadius: 20,
          padding: "20px 28px",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "10px 14px",
        }}
      >
        {visibleWords.map((w, idx) => {
          const globalIdx = chunkStart + idx;
          const isActive = globalIdx === activeIdx && now >= w.start && now <= w.end + 0.12;
          return (
            <span
              key={globalIdx}
              style={{
                fontFamily: THEME.fonts.sans,
                fontSize: 44,
                fontWeight: isActive ? 800 : 700,
                color: isActive ? palette.captionActive : palette.captionText,
                transform: isActive ? "scale(1.06)" : "scale(1)",
                transition: "transform 80ms ease",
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
