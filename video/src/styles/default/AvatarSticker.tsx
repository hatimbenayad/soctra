import React from "react";
import { Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { WordTiming } from "../../types";
import { tactileSpring } from "./theme";

const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

/**
 * Map a spoken word and normalized progress [0..1] within that word to a 5x4 viseme cell index (0..19).
 *
 * Grid layout (5 cols x 4 rows):
 * Row 0: 0=closed neutral, 1=small smile (e/i/s/t), 2=medium open (a/e), 3=wide open (aa/ah), 4=round O
 * Row 1: 5=open oval (aw/uh), 6=teeth EE (ee/ch/sh), 7=tongue L/TH/R, 8=F/V tucked lip, 9=pursed OO/W
 * Row 2: 10=small relaxed open, 11=medium AE, 12=smile open EY, 13=wide excited, 14=closed grin
 * Row 3: 15=soft round UH, 16=expressive open, 17=teeth smile, 18=warm closed smile, 19=neutral closed
 */
function pickVisemeIndex(word: string, progress: number, totalCells: number): number {
  if (totalCells <= 1) return 0;
  const clean = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!clean) return 18 % totalCells;

  const charIdx = Math.min(clean.length - 1, Math.floor(progress * clean.length));
  const ch = clean[charIdx];
  const pair = clean.slice(charIdx, charIdx + 2);

  let cell = 2;
  if (pair === "oo" || pair === "ou" || ch === "w" || ch === "u") {
    cell = 9; // pursed OO/W
  } else if (pair === "th" || ch === "l" || ch === "r") {
    cell = 7; // tongue L/TH/R
  } else if (pair === "ee" || pair === "ch" || pair === "sh" || ch === "i" || ch === "y") {
    cell = 6; // wide teeth EE
  } else if (ch === "f" || ch === "v") {
    cell = 8; // F/V tucked lip
  } else if (ch === "o") {
    cell = 4; // round tall O
  } else if (ch === "m" || ch === "b" || ch === "p") {
    cell = 0; // closed bilabial M/B/P
  } else if (ch === "a") {
    cell = charIdx % 2 === 0 ? 3 : 11; // wide open A
  } else if (ch === "e") {
    cell = charIdx % 2 === 0 ? 2 : 12; // medium open E
  } else if (ch === "s" || ch === "z" || ch === "c" || ch === "t" || ch === "d" || ch === "n") {
    cell = 1; // small teeth/alveolar
  } else {
    cell = 10; // relaxed open consonant transition
  }

  return cell % totalCells;
}

export const AvatarSticker: React.FC<{
  presenterImage: string;
  cols?: number;
  rows?: number;
  words?: WordTiming[];
  activeSceneIndex?: number;
  size?: number;
}> = ({
  presenterImage,
  cols = 1,
  rows = 1,
  words = [],
  activeSceneIndex = 0,
  size = 186,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const now = frame / fps;

  const safeCols = Math.max(1, Math.round(cols));
  const safeRows = Math.max(1, Math.round(rows));
  const totalCells = safeCols * safeRows;

  // Find currently spoken word from Kokoro word timings
  let activeWord: WordTiming | null = null;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (now >= w.start - 0.03 && now <= w.end + 0.04) {
      activeWord = w;
      break;
    }
  }

  let cellIndex = totalCells >= 19 ? 18 : 0; // warm closed smile when silent
  let talkBump = 1.0;

  if (activeWord) {
    const dur = Math.max(0.05, activeWord.end - activeWord.start);
    const prog = Math.min(0.999, Math.max(0, (now - activeWord.start) / dur));
    cellIndex = pickVisemeIndex(activeWord.word, prog, totalCells);
    // Subtle restrained speaking energy (slightly stronger on keywords)
    const energy = activeWord.is_keyword ? 0.045 : 0.022;
    talkBump = 1.0 + Math.sin(prog * Math.PI) * energy;
  } else if (totalCells >= 19) {
    // Occasional gentle idle expression shift during pauses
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
