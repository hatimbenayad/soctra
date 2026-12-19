import React from "react";
import { AbsoluteFill, OffthreadVideo, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { appleSpring } from "./motion";
import type { AppleAccentTokens } from "./theme";

export type TalkingHeadMode = "full" | "pip_top" | "pip_corner" | "hidden";

/**
 * Optional talking-head footage compositor for Mode 4.
 * Smoothly springs between full-bleed 9:16, centered top squircle PiP,
 * corner squircle PiP, and hidden (B-roll cutaway).
 */
export const TalkingHeadLayer: React.FC<{
  sourceVideo?: string;
  mode?: TalkingHeadMode;
  accent: AppleAccentTokens;
}> = ({ sourceVideo, mode = "hidden", accent }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (!sourceVideo || mode === "hidden") {
    return null;
  }

  const settle = appleSpring(frame, fps, { preset: "hardware" });
  const src = sourceVideo.startsWith("http://") || sourceVideo.startsWith("https://") ? sourceVideo : staticFile(sourceVideo);

  if (mode === "full") {
    return (
      <AbsoluteFill style={{ overflow: "hidden" }}>
        <OffthreadVideo
          src={src}
          muted
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
        {/* Soft dark scrim so Apple typography remains crisp over footage */}
        <AbsoluteFill
          style={{
            background:
              "linear-gradient(180deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.18) 38%, rgba(0,0,0,0.58) 78%, rgba(0,0,0,0.82) 100%)",
          }}
        />
      </AbsoluteFill>
    );
  }

  const isTop = mode === "pip_top";
  const boxWidth = isTop ? 360 : 250;
  const boxHeight = isTop ? 360 : 320;
  const top = isTop ? 132 : 140;
  const left = isTop ? (1080 - boxWidth) / 2 - 42 : 64;
  const scale = interpolate(settle, [0, 1], [0.9, 1]);

  return (
    <div
      style={{
        position: "absolute",
        top,
        left,
        width: boxWidth,
        height: boxHeight,
        borderRadius: 48,
        overflow: "hidden",
        border: `1.5px solid ${accent.border}`,
        boxShadow: `0 28px 70px rgba(0,0,0,0.72), 0 0 36px ${accent.glowOuter}`,
        transform: `scale(${scale})`,
        opacity: settle,
        zIndex: 5,
      }}
    >
      <OffthreadVideo
        src={src}
        muted
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />
    </div>
  );
};
