import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { DEFAULT_COLORS } from "./theme";

const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

/**
 * Crisp minimalist pointer cursor with optional click ripple ring.
 */
export const PointerCursor: React.FC<{
  x: number;
  y: number;
  clickFrame?: number;
}> = ({ x, y, clickFrame }) => {
  const frame = useCurrentFrame();
  const isClicking = clickFrame !== undefined && frame >= clickFrame && frame <= clickFrame + 16;
  const pressScale =
    clickFrame !== undefined && frame >= clickFrame && frame <= clickFrame + 6
      ? interpolate(frame, [clickFrame, clickFrame + 3, clickFrame + 6], [1, 0.86, 1], CLAMP)
      : 1;

  const rippleProgress = isClicking
    ? interpolate(frame, [clickFrame!, clickFrame! + 16], [0, 1], CLAMP)
    : 0;

  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        pointerEvents: "none",
        zIndex: 50,
      }}
    >
      {isClicking ? (
        <div
          style={{
            position: "absolute",
            left: -28,
            top: -28,
            width: 56,
            height: 56,
            borderRadius: "50%",
            border: `3px solid ${DEFAULT_COLORS.navyBright}`,
            opacity: 1 - rippleProgress,
            transform: `scale(${0.4 + rippleProgress * 1.4})`,
          }}
        />
      ) : null}

      <svg
        width="44"
        height="48"
        viewBox="0 0 28 32"
        fill="none"
        style={{
          transform: `scale(${pressScale})`,
          filter: "drop-shadow(0 6px 12px rgba(15, 23, 42, 0.25))",
        }}
      >
        <path
          d="M3 2L24 14.5L14.5 17.5L10.5 27.5L3 2Z"
          fill="#111318"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};

/**
 * Minimalist editorial pencil icon for live message typing scenes.
 */
export const WritingPencil: React.FC<{
  x: number;
  y: number;
  active?: boolean;
}> = ({ x, y, active = true }) => {
  const frame = useCurrentFrame();
  const wiggle = active ? Math.sin(frame * 0.9) * 5 : 0;

  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        pointerEvents: "none",
        zIndex: 45,
        transform: `rotate(${-14 + wiggle}deg)`,
        filter: "drop-shadow(0 8px 14px rgba(15,23,42,0.22))",
      }}
    >
      <svg width="46" height="46" viewBox="0 0 36 36" fill="none">
        <path
          d="M25.5 4.5L31.5 10.5L12 30L4.5 31.5L6 24L25.5 4.5Z"
          fill="#111318"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M22 8L28 14" stroke={DEFAULT_COLORS.navyOnDark} strokeWidth="2.5" />
      </svg>
    </div>
  );
};
