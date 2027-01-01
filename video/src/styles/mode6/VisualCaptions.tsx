import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { CAIRO_FONT_FAMILY, hasRtlWords, isRtlText } from "../../utils/rtl";
import type { WordTiming } from "../../types";
import { loadVisualFonts, visualSpring, VISUAL_THEME, type VisualAccentTokens } from "./theme";

const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };
const WORDS_PER_CHUNK = 5;

/**
 * Clean, frameless TikTok-safe captions for Mode 6:
 * Sits inside the verified safe zone (above bottom captions/promo banner, clear of right icons).
 */
export const VisualCaptions: React.FC<{
  words: WordTiming[];
  accent: VisualAccentTokens;
  inverted?: boolean;
}> = ({ words, accent, inverted = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadVisualFonts();
  const now = frame / fps;

  if (!words.length) return null;

  let activeIdx = words.findIndex((w) => now >= w.start && now <= w.end);
  if (activeIdx === -1) {
    for (let i = words.length - 1; i >= 0; i--) {
      if (now >= words[i].start) {
        activeIdx = i;
        break;
      }
    }
  }
  if (activeIdx === -1) activeIdx = 0;

  const chunkIdx = Math.floor(activeIdx / WORDS_PER_CHUNK);
  const chunkStart = chunkIdx * WORDS_PER_CHUNK;
  const visible = words.slice(chunkStart, chunkStart + WORDS_PER_CHUNK);
  const theme = VISUAL_THEME[inverted ? "light" : "dark"];
  const rtl = hasRtlWords(visible);

  if (rtl) {
    return (
      <div
        style={{
          position: "absolute",
          left: VISUAL_THEME.safeBox.left,
          right: VISUAL_THEME.safeBox.right,
          bottom: 275,
          zIndex: 30,
          pointerEvents: "none",
          display: "flex",
          justifyContent: "flex-end",
        }}
      >
        <div
          dir="rtl"
          style={{
            background: inverted ? "rgba(255,255,255,0.88)" : "rgba(8, 10, 18, 0.78)",
            border: `1.5px solid ${theme.surfaceBorder}`,
            borderRadius: 18,
            padding: "12px 22px",
            boxShadow: "0 20px 50px rgba(0, 0, 0, 0.42)",
            display: "block",
            direction: "rtl",
            unicodeBidi: "normal",
            textAlign: "right",
            lineHeight: 1.28,
            maxWidth: "100%",
          }}
        >
          {visible.map((w, idx) => {
            const globalIdx = chunkStart + idx;
            const spoken = now >= w.start;
            const isKeyword = w.is_keyword === true;
            const rtlWord = isRtlText(w.word);
            return (
              <React.Fragment key={globalIdx}>
                {idx > 0 ? " " : null}
                <span
                  style={{
                    display: "inline",
                    fontFamily: rtlWord ? CAIRO_FONT_FAMILY : isKeyword ? fonts.serif : fonts.sans,
                    fontStyle: rtlWord ? "normal" : isKeyword ? "italic" : "normal",
                    fontSize: isKeyword ? 46 : 40,
                    fontWeight: rtlWord ? (isKeyword ? 800 : 700) : isKeyword ? 400 : 800,
                    letterSpacing: rtlWord ? "0em" : isKeyword ? "-0.01em" : "-0.025em",
                    color: isKeyword && spoken ? accent.primary : spoken ? theme.text : theme.textMuted,
                    opacity: spoken ? 1 : 0.48,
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
        left: VISUAL_THEME.safeBox.left,
        right: VISUAL_THEME.safeBox.right,
        bottom: 275,
        zIndex: 30,
        pointerEvents: "none",
        display: "flex",
        justifyContent: "flex-start",
      }}
    >
      <div
        style={{
          background: inverted ? "rgba(255,255,255,0.88)" : "rgba(8, 10, 18, 0.78)",
          border: `1.5px solid ${theme.surfaceBorder}`,
          borderRadius: 18,
          padding: "12px 22px",
          boxShadow: "0 20px 50px rgba(0, 0, 0, 0.42)",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "baseline",
          gap: "6px 12px",
        }}
      >
        {visible.map((w, idx) => {
          const globalIdx = chunkStart + idx;
          const spoken = now >= w.start;
          const isKeyword = w.is_keyword === true;
          const ageFrames = spoken ? Math.max(0, Math.round((now - w.start) * fps)) : 0;
          const pop = spoken ? visualSpring(ageFrames, fps, 0, 250, 16) : 0;
          const scale = isKeyword && spoken ? interpolate(pop, [0, 1], [1.18, 1.04], CLAMP) : 1;

          return (
            <span
              key={globalIdx}
              style={{
                display: "inline-block",
                fontFamily: isKeyword ? fonts.serif : fonts.sans,
                fontStyle: isKeyword ? "italic" : "normal",
                fontSize: isKeyword ? 50 : 40,
                fontWeight: isKeyword ? 400 : 800,
                letterSpacing: isKeyword ? "-0.01em" : "-0.025em",
                color: isKeyword && spoken ? accent.primary : spoken ? theme.text : theme.textMuted,
                opacity: spoken ? 1 : 0.48,
                transform: `scale(${scale})`,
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
