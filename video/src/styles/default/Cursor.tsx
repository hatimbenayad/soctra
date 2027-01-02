import React from "react";
import { useCurrentFrame } from "remotion";
import { BezierCursor } from "../../motion";
import { DEFAULT_COLORS } from "./theme";

/**
 * Crisp minimalist pointer cursor backed by shared BezierCursor physics.
 */
export const PointerCursor: React.FC<{
  x: number;
  y: number;
  clickFrame?: number;
  tiltDeg?: number;
}> = ({ x, y, clickFrame, tiltDeg = 0 }) => (
  <BezierCursor x={x} y={y} clickFrame={clickFrame} tiltDeg={tiltDeg} rippleColor={DEFAULT_COLORS.navyBright} />
);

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
