import React from "react";
import { Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { DEFAULT_COLORS, DEFAULT_LAYOUT } from "./theme";

export const TactileStage: React.FC<{
  dark?: boolean;
  sceneCount: number;
  activeIndex: number;
  presenterImage?: string;
  children: React.ReactNode;
}> = ({ dark = false, sceneCount, activeIndex, presenterImage, children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const bg = dark ? DEFAULT_COLORS.bgDark : DEFAULT_COLORS.bgLight;
  const gridColor = dark ? DEFAULT_COLORS.gridDark : DEFAULT_COLORS.gridLight;
  const ambient = dark ? DEFAULT_COLORS.ambientDark : DEFAULT_COLORS.ambientLight;

  // Very subtle ambient drift so no background frame is ever completely static
  const driftX = Math.sin(frame / (fps * 2.4)) * 22;
  const driftY = Math.cos(frame / (fps * 3.1)) * 18;
  const stickerSway = Math.sin(frame / (fps * 1.1)) * 2.2;
  const stickerBob = Math.cos(frame / (fps * 0.9)) * 4;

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

      {/* Optional user corner avatar sticker (only rendered when presenterImage is provided) */}
      {presenterImage ? (
        <div
          style={{
            position: "absolute",
            left: 56,
            bottom: 350,
            zIndex: 40,
            transform: `translateY(${stickerBob}px) rotate(${stickerSway}deg)`,
          }}
        >
          <div
            style={{
              width: 148,
              height: 148,
              borderRadius: "50%",
              backgroundColor: "#FFFFFF",
              padding: 7,
              boxShadow: DEFAULT_COLORS.shadowSticker,
              border: `2px solid ${dark ? "rgba(255,255,255,0.2)" : "rgba(15,23,42,0.08)"}`,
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
        </div>
      ) : null}
    </div>
  );
};
