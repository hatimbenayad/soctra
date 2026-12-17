import React from "react";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Code2,
  Cpu,
  DollarSign,
  Globe,
  KeyRound,
  Layers,
  Lock,
  Mic,
  Rocket,
  ShieldCheck,
  Sparkles,
  Tag,
  Terminal,
  TrendingUp,
  Video,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { springAt } from "../anim";
import type { ThemePalette } from "../theme";

interface VisualIconProps {
  name?: string;
  palette: ThemePalette;
  size?: number;
  boxSize?: number;
  delay?: number;
  glow?: boolean;
}

const ICON_MAP: Record<string, LucideIcon> = {
  lock: Lock,
  tag: Tag,
  price: Tag,
  dollar: DollarSign,
  cost: DollarSign,
  terminal: Terminal,
  cli: Terminal,
  chart: TrendingUp,
  growth: TrendingUp,
  bot: Bot,
  agent: Bot,
  ai: Bot,
  shield: ShieldCheck,
  safe: ShieldCheck,
  globe: Globe,
  web: Globe,
  zap: Zap,
  fast: Zap,
  code: Code2,
  sparkles: Sparkles,
  cpu: Cpu,
  local: Cpu,
  mic: Mic,
  voice: Mic,
  video: Video,
  alert: AlertTriangle,
  warning: AlertTriangle,
  check: CheckCircle2,
  layers: Layers,
  rocket: Rocket,
  key: KeyRound,
};

export const VisualIcon: React.FC<VisualIconProps> = ({
  name = "zap",
  palette,
  size = 54,
  boxSize = 104,
  delay = 0,
  glow = true,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const IconCmp = ICON_MAP[(name || "zap").toLowerCase()] ?? Zap;
  const pop = springAt(frame, fps, delay, 10, 210);
  const bob = Math.sin((frame - delay) / 10) * 5;
  const pulse = 0.5 + 0.5 * Math.sin(frame / 8);

  return (
    <div
      style={{
        width: boxSize,
        height: boxSize,
        borderRadius: Math.round(boxSize * 0.28),
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundImage: `linear-gradient(135deg, ${palette.accent}, ${palette.accent2})`,
        boxShadow: glow ? `0 0 ${26 + pulse * 26}px ${palette.glowStrong}` : "none",
        transform: `translateY(${bob}px) scale(${interpolate(pop, [0, 1], [0.2, 1])})`,
        opacity: Math.min(1, pop),
        flexShrink: 0,
      }}
    >
      <IconCmp size={size} color={palette.accentText} strokeWidth={2.4} />
    </div>
  );
};
