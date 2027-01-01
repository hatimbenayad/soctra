import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { CAIRO_FONT_FAMILY, hasRtlWords, isRtlText } from "../../utils/rtl";
import type { WordTiming } from "../../types";
import { CREATOR_CLAMP, MODE7_COLORS, MODE7_FONTS, MODE7_LAYOUT } from "./theme";

/** Borderless 1-2 line centered subtitles sitting cleanly right above the presenter's head. */
export const BorderlessCaptions: React.FC<{
  words: WordTiming[];
  dark?: boolean;
}> = ({ words, dark = true }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const now = frame / fps;

  if (!words.length) return null;
  let activeIdx = -1;
  for (let i = 0; i < words.length; i++) {
    if (now >= words[i].start - 0.04 && now <= words[i].end + 0.12) {
      activeIdx = i;
      break;
    }
  }
  if (activeIdx < 0) {
    // Nearest upcoming or previous word keeps captions steady across micro-pauses
    for (let i = 0; i < words.length; i++) {
      if (words[i].start > now) {
        activeIdx = Math.max(0, i - 1);
        break;
      }
    }
    if (activeIdx < 0) activeIdx = words.length - 1;
    if (now > words[activeIdx].end + 0.8) return null;
  }

  // Fixed 6-word chunks split into at most two short, centered lines (never overflows 1080px).
  const chunkSize = 6;
  const chunkStart = Math.floor(activeIdx / chunkSize) * chunkSize;
  const window = words.slice(chunkStart, chunkStart + chunkSize);
  const lines: WordTiming[][] = [[], []];
  let chars = 0;
  let lineIdx = 0;
  for (const w of window) {
    const nextLen = (w.word?.length ?? 0) + 1;
    if (lineIdx === 0 && chars + nextLen > 22) {
      lineIdx = 1;
      chars = 0;
    }
    lines[lineIdx].push(w);
    chars += nextLen;
  }

  const opacity = interpolate(frame, [0, 4], [0, 1], CREATOR_CLAMP);
  const textShadow = dark
    ? "0 2px 10px rgba(0,0,0,0.85), -2px -1px 8px rgba(0,0,0,0.75), 2px -1px 8px rgba(0,0,0,0.75), 0 0 2px rgba(0,0,0,0.95)"
    : "0 0 7px rgba(255,255,255,0.98), 0 2px 10px rgba(15,23,42,0.45), 0 0 2px rgba(255,255,255,1)";
  const baseColor = dark ? MODE7_COLORS.white : MODE7_COLORS.ink;
  const activeColor = dark ? "#DBEAFE" : MODE7_COLORS.blueBrush;
  const rtl = hasRtlWords(window);

  if (rtl) {
    return (
      <div
        style={{
          position: "absolute",
          top: MODE7_LAYOUT.subtitleBand.top,
          left: MODE7_LAYOUT.subtitleBand.left,
          width: MODE7_LAYOUT.subtitleBand.width,
          height: MODE7_LAYOUT.subtitleBand.height,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 6,
          overflow: "hidden",
          opacity,
          zIndex: 35,
          pointerEvents: "none",
        }}
      >
        {lines
          .filter((line) => line.length > 0)
          .map((line, li) => (
            <div
              key={li}
              dir="rtl"
              style={{
                maxWidth: "100%",
                display: "block",
                direction: "rtl",
                unicodeBidi: "normal",
                fontFamily: CAIRO_FONT_FAMILY,
                fontWeight: 800,
                fontSize: 42,
                lineHeight: 1.2,
                textAlign: "center",
                textShadow,
                color: baseColor,
              }}
            >
              {line.map((w, wi) => (
                <React.Fragment key={`${li}-${w.start}-${w.word}`}>
                  {wi > 0 ? " " : null}
                  <span
                    style={{
                      display: "inline",
                      fontFamily: isRtlText(w.word) ? CAIRO_FONT_FAMILY : MODE7_FONTS.sans,
                      color: w.start <= now && now <= w.end + 0.06 ? activeColor : baseColor,
                      opacity: w.start <= now ? 1 : 0.8,
                    }}
                  >
                    {w.word}
                  </span>
                </React.Fragment>
              ))}
            </div>
          ))}
      </div>
    );
  }

  return (
    <div
      style={{
        position: "absolute",
        top: MODE7_LAYOUT.subtitleBand.top,
        left: MODE7_LAYOUT.subtitleBand.left,
        width: MODE7_LAYOUT.subtitleBand.width,
        height: MODE7_LAYOUT.subtitleBand.height,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        flexWrap: "wrap",
        gap: 6,
        overflow: "hidden",
        opacity,
        zIndex: 35,
        pointerEvents: "none",
      }}
    >
      {lines
        .filter((line) => line.length > 0)
        .map((line, li) => (
          <div
            key={li}
            style={{
              maxWidth: "100%",
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              fontFamily: MODE7_FONTS.sans,
              fontWeight: 800,
              fontSize: 42,
              lineHeight: 1.14,
              textAlign: "center",
              letterSpacing: "-0.01em",
              textShadow,
              color: baseColor,
            }}
          >
            {line.map((w) => (
              <span
                key={`${li}-${w.start}-${w.word}`}
                style={{
                  marginRight: 10,
                  color: w.start <= now && now <= w.end + 0.06 ? activeColor : baseColor,
                  opacity: w.start <= now ? 1 : 0.8,
                }}
              >
                {w.word}
              </span>
            ))}
          </div>
        ))}
    </div>
  );
};
