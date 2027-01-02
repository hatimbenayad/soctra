import React from "react";
import { Img, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { AvatarPose, WordTiming } from "../../types";
import { sampleAudioEnergy } from "../../utils/audioEnvelope";
import { pickVisemeIndex } from "../../utils/viseme";
import { CREATOR_CLAMP, creatorSpring, MODE7_LAYOUT, resolveMediaSrc } from "./theme";

const BODY_POSES = new Set<AvatarPose>(["neutral", "pointing_both", "shrug", "crossed_arms"]);
const EMOTION_POSES = new Set<AvatarPose>(["thinking", "facepalm", "shocked", "sad", "pointing_one", "smirk"]);

/** 2x2 headless torso sheet: 0=neutral, 1=pointing_both, 2=shrug, 3=crossed_arms */
const BODY_INDEX: Record<string, number> = {
  neutral: 0,
  pointing_both: 1,
  shrug: 2,
  crossed_arms: 3,
};

/** 3x2 full waist-up emotion sheet: 0=thinking, 1=facepalm, 2=shocked, 3=sad, 4=pointing_one, 5=smirk */
const EMOTION_INDEX: Record<string, number> = {
  thinking: 0,
  facepalm: 1,
  shocked: 2,
  sad: 3,
  pointing_one: 4,
  smirk: 5,
};

const SpriteCell: React.FC<{
  src: string;
  cols: number;
  rows: number;
  index: number;
  size: number;
}> = ({ src, cols, rows, index, size }) => {
  const safeCols = Math.max(1, Math.round(cols));
  const safeRows = Math.max(1, Math.round(rows));
  const cell = Math.min(safeCols * safeRows - 1, Math.max(0, index));
  const col = cell % safeCols;
  const row = Math.floor(cell / safeCols);

  if (safeCols === 1 && safeRows === 1) {
    return <Img src={src} style={{ width: size, height: size, objectFit: "contain", display: "block" }} />;
  }

  return (
    <div style={{ width: size, height: size, overflow: "hidden", position: "relative" }}>
      <Img
        src={src}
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
  );
};

export interface PresenterCharacterProps {
  pose?: AvatarPose;
  avatarScale?: number;
  presenterImage?: string;
  presenterCols?: number;
  presenterRows?: number;
  bodiesImage?: string;
  bodiesCols?: number;
  bodiesRows?: number;
  emotionsImage?: string;
  emotionsCols?: number;
  emotionsRows?: number;
  words?: WordTiming[];
  audioEnvelope?: number[];
  poseStartFrame?: number;
}

export const PresenterCharacter: React.FC<PresenterCharacterProps> = ({
  pose = "neutral",
  avatarScale = 1,
  presenterImage,
  presenterCols = 1,
  presenterRows = 1,
  bodiesImage,
  bodiesCols = 2,
  bodiesRows = 2,
  emotionsImage,
  emotionsCols = 3,
  emotionsRows = 2,
  words = [],
  audioEnvelope,
  poseStartFrame = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const now = frame / fps;
  const energy = sampleAudioEnergy(audioEnvelope, frame, 0);

  const headSrc = resolveMediaSrc(presenterImage);
  const bodiesSrc = resolveMediaSrc(bodiesImage);
  const emotionsSrc = resolveMediaSrc(emotionsImage);

  if (pose === "hidden" || (!headSrc && !bodiesSrc && !emotionsSrc)) return null;

  // Find active spoken word for multilingual + audio-energy lip-sync + speaking energy
  let activeWord: WordTiming | null = null;
  for (const w of words) {
    if (now >= w.start - 0.03 && now <= w.end + 0.04) {
      activeWord = w;
      break;
    }
  }
  const wordDur = activeWord ? Math.max(0.05, activeWord.end - activeWord.start) : 1;
  const wordProgress = activeWord ? Math.min(0.999, Math.max(0, (now - activeWord.start) / wordDur)) : 0;
  const headTotal = Math.max(1, Math.round(presenterCols) * Math.round(presenterRows));
  const viseme = activeWord
    ? pickVisemeIndex(activeWord.word, wordProgress, headTotal, audioEnvelope ? energy : undefined)
    : headTotal >= 19
      ? (Math.floor(frame / (fps * 2.2)) % 2 === 0 ? 18 : 14)
      : 0;

  const speakingEnergy = activeWord ? (activeWord.is_keyword ? 0.035 : 0.018) : 0;
  const talkBounce = 1 + Math.sin(wordProgress * Math.PI) * speakingEnergy + energy * 0.025;
  const breathBob = Math.sin(frame / (fps * 1.05)) * 4.0;
  // Smooth periodic eyelid micro-pulse (blink)
  const blinkPeriod = Math.round(fps * 2.7);
  const blinkPhase = Math.max(0, frame - poseStartFrame) % blinkPeriod;
  const blinkScaleY = blinkPhase < 5 ? interpolate(blinkPhase, [0, 2, 5], [1, 0.955, 1], CREATOR_CLAMP) : 1;
  const pop = creatorSpring(frame, fps, poseStartFrame, 175, 26);
  const popScale = interpolate(pop, [0, 1], [0.86, 1], CREATOR_CLAMP);
  const safeScale = Math.min(1.6, Math.max(0.5, avatarScale || 1));

  const useEmotions = EMOTION_POSES.has(pose) && Boolean(emotionsSrc);
  const useBodies = BODY_POSES.has(pose) && Boolean(bodiesSrc);
  const cellSize = MODE7_LAYOUT.presenter.width;
  const bodySize = 460;
  const headSize = 206;

  return (
    <div
      style={{
        position: "absolute",
        left: "50%",
        bottom: MODE7_LAYOUT.presenter.bottom,
        width: cellSize,
        height: 480,
        marginLeft: -cellSize / 2,
        transform: `translateY(${breathBob}px) scale(${popScale * talkBounce * safeScale})`,
        transformOrigin: "50% 85%",
        filter: "drop-shadow(0 18px 28px rgba(15, 23, 42, 0.20))",
        zIndex: 40,
        pointerEvents: "none",
      }}
    >
      {useEmotions && emotionsSrc ? (
        <SpriteCell
          src={emotionsSrc}
          cols={emotionsCols ?? 3}
          rows={emotionsRows ?? 2}
          index={EMOTION_INDEX[pose] ?? 0}
          size={cellSize}
        />
      ) : useBodies && bodiesSrc ? (
        <>
          <div
            style={{
              position: "absolute",
              top: 145,
              left: 0,
              width: bodySize,
              height: bodySize,
            }}
          >
            <SpriteCell
              src={bodiesSrc}
              cols={bodiesCols ?? 2}
              rows={bodiesRows ?? 2}
              index={BODY_INDEX[pose] ?? 0}
              size={bodySize}
            />
          </div>
          {headSrc ? (
            <div
              style={{
                position: "absolute",
                left: (cellSize - headSize) / 2,
                top: pose === "pointing_both" ? 18 : 8,
                width: headSize,
                height: headSize,
                transform: `translateY(${Math.sin(frame / (fps * 0.9)) * 3}px) rotate(${Math.sin(frame / (fps * 1.4)) * 2.2}deg) scaleY(${blinkScaleY})`,
                transformOrigin: "50% 85%",
              }}
            >
              <SpriteCell src={headSrc} cols={presenterCols} rows={presenterRows} index={viseme} size={headSize} />
            </div>
          ) : null}
        </>
      ) : headSrc ? (
        // Graceful fallback: head-only centered in the presenter band
        <div
          style={{
            position: "absolute",
            left: (cellSize - 340) / 2,
            top: cellSize - 340,
            width: 340,
            height: 340,
            transform: `rotate(${Math.sin(frame / (fps * 1.4)) * 2}deg) scaleY(${blinkScaleY})`,
            transformOrigin: "50% 85%",
          }}
        >
          <SpriteCell src={headSrc} cols={presenterCols} rows={presenterRows} index={viseme} size={340} />
        </div>
      ) : null}
    </div>
  );
};
