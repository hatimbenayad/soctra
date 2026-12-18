import React from "react";
import { evolvePath } from "@remotion/paths";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { ruleDrawProgress, smoothSpring } from "./animations";
import { loadStyle2Fonts, STYLE2 } from "./theme";

/** Subtle Swiss editorial gallery background: warm off-white + gently drifting hairline grid. */
export const SubtleEditorialGrid: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const gx = (frame * 0.45) % 108;
  const gy = (frame * 0.25) % 108;

  return (
    <AbsoluteFill style={{ backgroundColor: STYLE2.colors.bg }}>
      <AbsoluteFill
        style={{
          backgroundImage: `
            linear-gradient(to right, ${STYLE2.colors.gridLine} 1px, transparent 1px),
            linear-gradient(to bottom, ${STYLE2.colors.gridLine} 1px, transparent 1px)
          `,
          backgroundSize: "108px 108px",
          backgroundPosition: `${gx}px ${gy}px`,
        }}
      />
      {children}
    </AbsoluteFill>
  );
};

/** Precision multi-point Swiss coral/orange starburst mark with deliberate settle. */
export const CoralStarburst: React.FC<{
  size?: number;
  points?: number;
  delay?: number;
  color?: string;
}> = ({ size = 96, points = 12, delay = 4, color = STYLE2.colors.coral }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = smoothSpring(frame, fps, delay);
  const rot = Math.min(24, frame * 0.28);

  const cx = 50;
  const cy = 50;
  const outerR = 46;
  const innerR = 19;
  const coords: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI * i) / points - Math.PI / 2;
    coords.push(`${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`);
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      style={{
        display: "block",
        transform: `scale(${p}) rotate(${rot}deg)`,
        opacity: Math.min(1, p * 1.4),
      }}
    >
      <polygon points={coords.join(" ")} fill={color} />
    </svg>
  );
};

/** Animated thin Swiss hairline rule. */
export const ThinRule: React.FC<{
  delay?: number;
  coral?: boolean;
  thickness?: number;
}> = ({ delay = 6, coral = false, thickness = 1.5 }) => {
  const frame = useCurrentFrame();
  const p = ruleDrawProgress(frame, delay, 18);

  return (
    <div style={{ width: "100%", height: thickness, backgroundColor: STYLE2.colors.hairline, overflow: "hidden" }}>
      <div
        style={{
          width: `${p * 100}%`,
          height: "100%",
          backgroundColor: coral ? STYLE2.colors.coral : STYLE2.colors.ink,
        }}
      />
    </div>
  );
};

/** Clean geometric flow nodes connected by self-drawing hairline paths. */
export const GeometricFlow: React.FC<{
  steps: string[];
  activeIndex: number;
}> = ({ steps, activeIndex }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadStyle2Fonts();
  const lineD = "M 22 0 L 22 68";

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", width: "100%" }}>
      {steps.map((step, i) => {
        const delay = 6 + i * 9;
        const p = smoothSpring(frame, fps, delay);
        const isActive = i === activeIndex;
        const lineEvolved = evolvePath(Math.min(1, smoothSpring(frame, fps, delay + 4)), lineD);

        return (
          <React.Fragment key={i}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 28,
                opacity: p * (isActive ? 1 : 0.5),
                transform: `translateY(${(1 - p) * 20}px)`,
              }}
            >
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: "50%",
                  border: `2px solid ${isActive ? STYLE2.colors.coral : STYLE2.colors.ink}`,
                  backgroundColor: isActive ? STYLE2.colors.coral : STYLE2.colors.surface,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <span
                  style={{
                    fontFamily: fonts.mono,
                    fontSize: 18,
                    fontWeight: 600,
                    color: isActive ? STYLE2.colors.coralInk : STYLE2.colors.ink,
                  }}
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
              </div>
              <div
                style={{
                  fontFamily: fonts.sans,
                  fontSize: 44,
                  fontWeight: isActive ? 700 : 400,
                  letterSpacing: -0.8,
                  color: STYLE2.colors.ink,
                }}
              >
                {step}
              </div>
            </div>

            {i < steps.length - 1 ? (
              <svg width={44} height={68} viewBox="0 0 44 68" style={{ display: "block" }}>
                <path
                  d={lineD}
                  stroke={i < activeIndex ? STYLE2.colors.coral : STYLE2.colors.hairline}
                  strokeWidth={2}
                  fill="none"
                  {...lineEvolved}
                />
              </svg>
            ) : null}
          </React.Fragment>
        );
      })}
    </div>
  );
};
