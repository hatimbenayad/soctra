import React from "react";
import { loadFont as loadSpaceGrotesk } from "@remotion/google-fonts/SpaceGrotesk";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { WordTiming } from "../../types";

const sg = loadSpaceGrotesk("normal", { weights: ["700"], subsets: ["latin"] });

const CHUNK_SIZE = 4;

export const CartoonSubtitles: React.FC<{ words: WordTiming[] }> = ({ words }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const now = frame / fps;

  if (!words.length) {
    return null;
  }

  let activeChunkIdx = -1;
  for (let i = 0; i < words.length; i += CHUNK_SIZE) {
    const chunk = words.slice(i, i + CHUNK_SIZE);
    const start = chunk[0].start - 0.05;
    const end = chunk[chunk.length - 1].end + 0.14;
    if (now >= start && now <= end) {
      activeChunkIdx = i;
      break;
    }
  }

  if (activeChunkIdx < 0) {
    return null;
  }

  const chunk = words.slice(activeChunkIdx, activeChunkIdx + CHUNK_SIZE);
  const chunkStartFrame = Math.round(chunk[0].start * fps);
  const enter = spring({
    frame: Math.max(0, frame - chunkStartFrame),
    fps,
    config: { damping: 16, stiffness: 210 },
  });
  const translateY = interpolate(enter, [0, 1], [16, 0]);

  return (
    <div
      style={{
        position: "absolute",
        left: 64,
        right: 148,
        bottom: 400,
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        alignItems: "center",
        gap: "10px 24px",
        transform: `translateY(${translateY}px)`,
        pointerEvents: "none",
      }}
    >
      {chunk.map((w, idx) => {
        const isActive = now >= w.start && now <= w.end;
        const isKeyword = Boolean(w.is_keyword);
        const popScale = isActive ? (isKeyword ? 1.12 : 1.06) : 1.0;
        const color = isActive ? (isKeyword ? "#FFD93D" : "#70E0FF") : "#FFFFFF";

        return (
          <span
            key={`${activeChunkIdx}-${idx}`}
            style={{
              fontFamily: sg.fontFamily,
              fontWeight: 700,
              fontSize: 60,
              lineHeight: 1.08,
              color,
              transform: `scale(${popScale})`,
              margin: "0 4px",
              display: "inline-block",
              textTransform: isKeyword ? "uppercase" : "none",
              WebkitTextStroke: "4px #0F172A",
              paintOrder: "stroke fill",
              textShadow: "0 6px 14px rgba(15, 23, 42, 0.72)",
              letterSpacing: "-0.015em",
            }}
          >
            {w.word}
          </span>
        );
      })}
    </div>
  );
};
