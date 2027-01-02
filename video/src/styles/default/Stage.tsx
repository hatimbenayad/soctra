import React from "react";
import { noise2D } from "@remotion/noise";
import { useCurrentFrame, useVideoConfig } from "remotion";
import type { WordTiming } from "../../types";
import { sampleAudioEnergy } from "../../utils/audioEnvelope";
import { AvatarSticker } from "./AvatarSticker";
import { DEFAULT_COLORS, DEFAULT_LAYOUT } from "./theme";

export const TactileStage: React.FC<{
  dark?: boolean;
  sceneCount: number;
  activeIndex: number;
  presenterImage?: string;
  avatarCols?: number;
  avatarRows?: number;
  words?: WordTiming[];
  audioEnvelope?: number[];
  children: React.ReactNode;
}> = ({
  dark = false,
  sceneCount,
  activeIndex,
  presenterImage,
  avatarCols,
  avatarRows,
  words,
  audioEnvelope,
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / Math.max(1, fps);
  const energy = sampleAudioEnergy(audioEnvelope, frame, 0);

  const bg = dark ? DEFAULT_COLORS.bgDark : DEFAULT_COLORS.bgLight;
  const gridColor = dark ? DEFAULT_COLORS.gridDark : DEFAULT_COLORS.gridLight;
  const ambient = dark ? DEFAULT_COLORS.ambientDark : DEFAULT_COLORS.ambientLight;

  // Organic noise2D ambient drift + subtle vocal energy bloom.
  const driftX = noise2D("def-amb-x", t * 0.25, 0.1) * 32;
  const driftY = noise2D("def-amb-y", 0.3, t * 0.22) * 26;
  const glowScale = 1 + energy * 0.14;

  const totalBars = Math.max(1, sceneCount);

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        position: "relative",
        overflow: "hidden",
        backgroundColor: bg,
        backgroundImage: `
          linear-gradient(to right, ${gridColor} 1px, transparent 1px),
          linear-gradient(to bottom, ${gridColor} 1px, transparent 1px)
        `,
        backgroundSize: `${DEFAULT_LAYOUT.gridSize}px ${DEFAULT_LAYOUT.gridSize}px`,
      }}
    >
      {/* Subtle monochrome/navy radial studio depth (zero neon) */}
      <div
        style={{
          position: "absolute",
          top: -180 + driftY,
          left: -140 + driftX,
          width: 780,
          height: 780,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${ambient} 0%, transparent 70%)`,
          transform: `scale(${glowScale.toFixed(3)})`,
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: -220 - driftY,
          right: -160 - driftX,
          width: 760,
          height: 760,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${ambient} 0%, transparent 72%)`,
          transform: `scale(${(1 + energy * 0.1).toFixed(3)})`,
          pointerEvents: "none",
        }}
      />

      {/* Minimalist top segmented step indicator (clean thin dashes, no numbers) */}
      <div
        style={{
          position: "absolute",
          top: DEFAULT_LAYOUT.progressTop,
          left: 140,
          right: 140,
          display: "flex",
          gap: 10,
          zIndex: 25,
        }}
      >
        {Array.from({ length: totalBars }).map((_, i) => {
          const isPastOrCurrent = i <= activeIndex;
          const barBg = dark
            ? isPastOrCurrent
              ? "#F8FAFC"
              : "rgba(255,255,255,0.22)"
            : isPastOrCurrent
              ? DEFAULT_COLORS.inkLight
              : "rgba(17,19,24,0.16)";
          return (
            <div
              key={i}
              style={{
                flex: 1,
                height: 4,
                borderRadius: 99,
                backgroundColor: barBg,
              }}
            />
          );
        })}
      </div>

      {children}

      {/* Optional lip-synced corner avatar sticker (only rendered when presenterImage is provided) */}
      {presenterImage ? (
        <AvatarSticker
          presenterImage={presenterImage}
          cols={avatarCols}
          rows={avatarRows}
          words={words}
          audioEnvelope={audioEnvelope}
          activeSceneIndex={activeIndex}
        />
      ) : null}
    </div>
  );
};
