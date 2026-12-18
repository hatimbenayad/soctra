import React from "react";
import { evolvePath, getLength, getPointAtLength } from "@remotion/paths";
import { Code2, Cpu, Globe, Layers, Mic, ShieldCheck, Video, Zap, type LucideIcon } from "lucide-react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { activeIndex } from "../anim";
import { THEME, type Palette } from "../theme";
import type { IllustrationAnimation, ResolvedAssetPayload } from "../types";
import { LoopTeasePill, MaskLine, MonoLabel } from "./EditorialPrimitives";
import { Illustration } from "./Illustration";

interface DiagramCardProps {
  title: string;
  steps?: string[];
  stepIcons?: string[];
  icon?: string;
  illustrationId?: string;
  illustrationAnimation?: IllustrationAnimation;
  illustrationAsset?: ResolvedAssetPayload;
  opensLoop?: string;
  loopTease?: string;
  palette: Palette;
  accentColor?: string;
}

const ICONS: Record<string, LucideIcon> = {
  globe: Globe,
  mic: Mic,
  code: Code2,
  video: Video,
  layers: Layers,
  shield: ShieldCheck,
  zap: Zap,
  cpu: Cpu,
};

const CONNECTOR_D = "M 36 0 C 36 45, 36 45, 36 86";

const FlowConnector: React.FC<{
  frame: number;
  fps: number;
  delay: number;
  isActive: boolean;
  palette: Palette;
  accent: string;
}> = ({ frame, fps, delay, isActive, palette, accent }) => {
  const p = spring({ frame: Math.max(0, frame - delay), fps, config: { damping: 200 } });
  const evolved = evolvePath(p, CONNECTOR_D);
  const pt = getPointAtLength(CONNECTOR_D, getLength(CONNECTOR_D) * Math.min(1, p));

  return (
    <svg width={72} height={86} viewBox="0 0 72 86" style={{ display: "block", marginLeft: 10 }}>
      <path
        d={CONNECTOR_D}
        fill="none"
        stroke={isActive ? accent : palette.surfaceBorder}
        strokeWidth={6}
        strokeLinecap="round"
        {...evolved}
      />
      {pt && p > 0.05 && p < 0.99 ? <circle cx={pt.x} cy={pt.y} r={9} fill={palette.text} /> : null}
    </svg>
  );
};

export const DiagramCard: React.FC<DiagramCardProps> = ({
  title,
  steps = [],
  stepIcons = [],
  icon,
  illustrationId,
  illustrationAnimation = "pop-in",
  illustrationAsset,
  opensLoop,
  loopTease,
  palette,
  accentColor,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const accent = accentColor ?? palette.accent;
  const t = frame / Math.max(1, durationInFrames);
  const active = activeIndex(t, steps.length, 0.24, 0.96);

  // Subtle upward shift as later nodes light up so active node stays centered
  const shiftY = active > 1 ? -(active - 1) * 44 : 0;

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "flex-start",
        paddingTop: 28,
        gap: 32,
        boxSizing: "border-box",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <MonoLabel text="PIPELINE FLOW" palette={palette} accentColor={accent} delay={0} />
        <MaskLine palette={palette} delay={4} size={THEME.typeScale.h2}>
          {title}
        </MaskLine>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          transform: `translateY(${shiftY}px)`,
        }}
      >
        {steps.map((label, i) => {
          const delay = 8 + i * 11;
          const p = spring({ frame: Math.max(0, frame - delay), fps, config: { damping: 200 } });
          const isActive = i === active;
          const dimmed = active !== -1 && !isActive;
          const explicitIcon = stepIcons[i] || icon;
          const IconCmp = explicitIcon ? (ICONS[explicitIcon.toLowerCase()] ?? Layers) : null;

          return (
            <React.Fragment key={i}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 28,
                  opacity: Math.min(1, p * 1.4) * (dimmed ? 0.4 : 1),
                  transform: `translateX(${interpolate(p, [0, 1], [-40, 0])}px) scale(${isActive ? 1.05 : 1})`,
                  transformOrigin: "left center",
                }}
              >
                {/* Circle node: numbered step by default, or icon only when explicitly requested */}
                <div
                  style={{
                    width: 92,
                    height: 92,
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: isActive ? accent : "transparent",
                    border: `4px solid ${isActive ? accent : palette.surfaceBorder}`,
                    boxShadow: isActive ? `0 0 32px ${palette.spot}` : "none",
                    flexShrink: 0,
                  }}
                >
                  {IconCmp ? (
                    <IconCmp size={42} color={isActive ? palette.accentInk : palette.text} strokeWidth={2.4} />
                  ) : (
                    <span
                      style={{
                        fontFamily: palette.fonts.mono,
                        fontSize: 34,
                        fontWeight: 700,
                        color: isActive ? palette.accentInk : palette.text,
                      }}
                    >
                      {String(i + 1).padStart(2, "0")}
                    </span>
                  )}
                </div>

                <div
                  style={{
                    fontFamily: palette.fonts.display,
                    fontSize: 54,
                    fontWeight: 900,
                    lineHeight: 1.05,
                    letterSpacing: -1,
                    color: isActive ? palette.text : palette.textMuted,
                  }}
                >
                  {label}
                </div>
              </div>

              {i < steps.length - 1 && (
                <FlowConnector
                  frame={frame}
                  fps={fps}
                  delay={delay + 5}
                  isActive={active >= i}
                  palette={palette}
                  accent={accent}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>

      {illustrationId && illustrationAsset ? (
        <div style={{ position: "absolute", right: 0, bottom: 16 }}>
          <Illustration
            id={illustrationId}
            animation={illustrationAnimation}
            asset={illustrationAsset}
            palette={palette}
            accentColor={accent}
            size={240}
            delay={12}
          />
        </div>
      ) : null}
      {opensLoop ? (
        <div style={{ marginTop: 8 }}>
          <LoopTeasePill text={loopTease || opensLoop} palette={palette} accentColor={accent} delay={24} />
        </div>
      ) : null}
    </div>
  );
};
