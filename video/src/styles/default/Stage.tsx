import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import type { WordTiming } from "../../types";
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
  children: React.ReactNode;
}> = ({
  dark = false,
  sceneCount,
  activeIndex,
  presenterImage,
  avatarCols,
  avatarRows,
  words,
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const bg = dark ? DEFAULT_COLORS.bgDark : DEFAULT_COLORS.bgLight;
  const gridColor = dark ? DEFAULT_COLORS.gridDark : DEFAULT_COLORS.gridLight;
  const ambient = dark ? DEFAULT_COLORS.ambientDark : DEFAULT_COLORS.ambientLight;

  // Very subtle ambient drift so no background frame is ever completely static
  const driftX = Math.sin(frame / (fps * 2.4)) * 22;
  const driftY = Math.cos(frame / (fps * 3.1)) * 18;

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
          activeSceneIndex={activeIndex}
        />
      ) : null}
    </div>
  );
};
