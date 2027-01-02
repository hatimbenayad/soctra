import React from "react";
import { Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { WordTiming } from "../../types";
import { sampleAudioEnergy } from "../../utils/audioEnvelope";
import { pickVisemeIndex } from "../../utils/viseme";
import { tactileSpring } from "./theme";

const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

export const AvatarSticker: React.FC<{
  presenterImage: string;
  cols?: number;
  rows?: number;
  words?: WordTiming[];
  audioEnvelope?: number[];
  activeSceneIndex?: number;
  size?: number;
}> = ({
  presenterImage,
  cols = 1,
  rows = 1,
  words = [],
  audioEnvelope,
  activeSceneIndex = 0,
  size = 186,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const now = frame / fps;
  const energy = sampleAudioEnergy(audioEnvelope, frame, 0);

  const safeCols = Math.max(1, Math.round(cols));
  const safeRows = Math.max(1, Math.round(rows));
  const totalCells = safeCols * safeRows;

  // Find currently spoken word from Kokoro / Mode 8 word timings
  let activeWord: WordTiming | null = null;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (now >= w.start - 0.03 && now <= w.end + 0.04) {
      activeWord = w;
      break;
    }
  }

  let cellIndex = totalCells >= 19 ? 18 : 0; // warm closed smile when silent
  let talkBump = 1.0 + energy * 0.03;

  if (activeWord) {
    const dur = Math.max(0.05, activeWord.end - activeWord.start);
    const prog = Math.min(0.999, Math.max(0, (now - activeWord.start) / dur));
    cellIndex = pickVisemeIndex(activeWord.word, prog, totalCells, audioEnvelope ? energy : undefined);
    const wordEnergy = activeWord.is_keyword ? 0.045 : 0.022;
    talkBump = 1.0 + Math.sin(prog * Math.PI) * wordEnergy + energy * 0.022;
  } else if (totalCells >= 19) {
    cellIndex = Math.floor(frame / (fps * 2.2)) % 2 === 0 ? 18 : 14;
  }

  const col = cellIndex % safeCols;
  const row = Math.floor(cellIndex / safeCols);

  // Subtle idle breathing bob + restrained head tilt sway
  const bobY = Math.sin(frame / (fps * 0.85)) * 4.5;
  const swayDeg = Math.sin(frame / (fps * 1.35)) * 2.6;
  const introScale = tactileSpring(frame, fps, 0, 180, 22);

  // Alternate cleanly between lower-left and lower-right across scenes (just like the reference)
  const isRightSide = activeSceneIndex % 2 === 1;

  return (
    <div
      style={{
        position: "absolute",
        left: isRightSide ? undefined : 52,
        right: isRightSide ? 52 : undefined,
        bottom: 356,
        width: size,
        height: size,
        zIndex: 42,
        pointerEvents: "none",
        transform: `translateY(${bobY}px) rotate(${swayDeg}deg) scale(${interpolate(introScale, [0, 1], [0.85, 1], CLAMP) * talkBump})`,
        filter: "drop-shadow(0 14px 26px rgba(15, 23, 42, 0.22))",
      }}
    >
      {totalCells > 1 ? (
        <div
          style={{
            width: size,
            height: size,
            overflow: "hidden",
            position: "relative",
          }}
        >
          <Img
            src={staticFile(presenterImage)}
            style={{
              position: "absolute",
              left: -col * size,
              top: -row * size,
              width: safeCols * size,
              height: safeRows * size,
              maxWidth: "none",
              maxHeight: "none",
            }}
          />
        </div>
      ) : (
        <div
          style={{
            width: size,
            height: size,
            borderRadius: "50%",
            backgroundColor: "#FFFFFF",
            padding: 7,
            overflow: "hidden",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Img
            src={staticFile(presenterImage)}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              borderRadius: "50%",
            }}
          />
        </div>
      )}
    </div>
  );
};
