import React, { useId } from "react";
import { evolvePath } from "@remotion/paths";
import {
  Bot,
  BookOpen,
  Code2,
  Coins,
  Cpu,
  Database,
  Layers,
  Lock,
  Rocket,
  Search,
  Server,
  ShieldCheck,
  Sparkles,
  Tag,
  Terminal,
  TrendingUp,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp } from "../anim";
import type { Palette } from "../theme";
import type { IllustrationAnimation, ResolvedAssetPayload } from "../types";

export interface IllustrationProps {
  id: string;
  animation?: IllustrationAnimation;
  asset?: ResolvedAssetPayload;
  palette: Palette;
  accentColor?: string;
  size?: number;
  delay?: number;
}

const FALLBACK_ICONS: Record<string, LucideIcon> = {
  lock: Lock,
  shield: ShieldCheck,
  coins: Coins,
  tag: Tag,
  bot: Bot,
  code: Code2,
  terminal: Terminal,
  server: Server,
  database: Database,
  rocket: Rocket,
  zap: Zap,
  "trending-up": TrendingUp,
  search: Search,
  wrench: Wrench,
  "book-open": BookOpen,
  layers: Layers,
  cpu: Cpu,
  sparkles: Sparkles,
};

function expandHexVariants(hex: string): string[] {
  const out = [hex];
  if (hex.startsWith("#") && hex.length === 7) {
    const h = hex.slice(1).toLowerCase();
    if (h[0] === h[1] && h[2] === h[3] && h[4] === h[5]) {
      out.push(`#${h[0]}${h[2]}${h[4]}`);
    }
  }
  return out;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function recolorSvg(
  svg: string,
  inkSource: string | null | undefined,
  accentSource: string | null | undefined,
  inkTarget: string,
  accentTarget: string
): string {
  let out = svg;
  if (inkSource) {
    for (const v of expandHexVariants(inkSource)) {
      out = out.replace(new RegExp(`${escapeRegExp(v)}(?![0-9a-fA-F])`, "gi"), inkTarget);
    }
  }
  if (accentSource) {
    for (const v of expandHexVariants(accentSource)) {
      out = out.replace(new RegExp(`${escapeRegExp(v)}(?![0-9a-fA-F])`, "gi"), accentTarget);
    }
  }
  return out;
}

function prefixSvgIds(svg: string, prefix: string): string {
  let out = svg.replace(/\bid=(["'])([^"']+)\1/g, (_m, q, val) => `id=${q}${prefix}${val}${q}`);
  out = out.replace(/url\(#([^)]+)\)/g, (_m, val) => `url(#${prefix}${val})`);
  out = out.replace(/\b((?:xlink:)?href)=(["'])#([^"']+)\2/g, (_m, attr, q, val) => `${attr}=${q}#${prefix}${val}${q}`);
  // Ensure inner <svg> scales cleanly inside our container box without fixed pixel overflow
  out = out.replace(/<svg\b([^>]*)>/i, (_m, attrs) => {
    const cleaned = attrs
      .replace(/\s+(?:width|height)\s*=\s*(["'])[^"']*\1/gi, "")
      .replace(/\s+style\s*=\s*(["'])[^"']*\1/gi, "");
    return `<svg${cleaned} style="width:100%;height:100%;display:block;overflow:visible;">`;
  });
  return out;
}

interface ParsedPath {
  d: string;
  stroke: string;
  strokeWidth: string;
  fill: string;
  strokeLinecap?: "round" | "butt" | "square" | "inherit";
  strokeLinejoin?: "round" | "miter" | "bevel" | "inherit";
}

function parseDrawableSvg(svg: string): { viewBox: string; paths: ParsedPath[] } | null {
  const vbMatch = svg.match(/viewBox=(["'])([^"']+)\1/i);
  const viewBox = vbMatch ? vbMatch[2] : "0 0 24 24";

  // Capture default stroke/fill/stroke-width from root <svg> or top-level <g>
  const rootStrokeMatch = svg.match(/<svg[^>]*\bstroke=(["'])([^"']+)\1/i);
  const rootFillMatch = svg.match(/<svg[^>]*\bfill=(["'])([^"']+)\1/i);
  const rootWidthMatch = svg.match(/<svg[^>]*\bstroke-width=(["'])([^"']+)\1/i);
  const gStrokeMatch = svg.match(/<g[^>]*\bstroke=(["'])([^"']+)\1/i);
  const gFillMatch = svg.match(/<g[^>]*\bfill=(["'])([^"']+)\1/i);
  const gWidthMatch = svg.match(/<g[^>]*\bstroke-width=(["'])([^"']+)\1/i);

  const defaultStroke = gStrokeMatch?.[2] ?? rootStrokeMatch?.[2] ?? "none";
  const defaultFill = gFillMatch?.[2] ?? rootFillMatch?.[2] ?? "none";
  const defaultWidth = gWidthMatch?.[2] ?? rootWidthMatch?.[2] ?? "2";

  const paths: ParsedPath[] = [];
  const pathRegex = /<path\b([^>]*?)\/?>/gi;
  let match: RegExpExecArray | null;
  while ((match = pathRegex.exec(svg)) !== null) {
    const attrs = match[1];
    const dMatch = attrs.match(/\bd=(["'])([^"']+)\1/i);
    if (!dMatch || !dMatch[2].trim()) continue;
    const stroke = attrs.match(/\bstroke=(["'])([^"']+)\1/i)?.[2] ?? defaultStroke;
    const fill = attrs.match(/\bfill=(["'])([^"']+)\1/i)?.[2] ?? defaultFill;
    const strokeWidth = attrs.match(/\bstroke-width=(["'])([^"']+)\1/i)?.[2] ?? defaultWidth;
    if (stroke.toLowerCase() === "none") continue;
    paths.push({
      d: dMatch[2],
      stroke,
      strokeWidth,
      fill,
      strokeLinecap: "round",
      strokeLinejoin: "round",
    });
  }
  return paths.length > 0 ? { viewBox, paths } : null;
}

export const Illustration: React.FC<IllustrationProps> = ({
  id,
  animation = "pop-in",
  asset,
  palette,
  accentColor,
  size = 320,
  delay = 8,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rawUid = useId();
  const uidPrefix = `illust_${rawUid.replace(/[^a-zA-Z0-9]/g, "")}_`;
  const accent = accentColor ?? palette.accent;

  // Determine effective animation: draw-on requires asset.drawable === true, else fall back to pop-in
  const isDrawable = Boolean(asset?.drawable && asset?.svg);
  const effAnim: IllustrationAnimation =
    animation === "draw-on" && !isDrawable ? "pop-in" : animation;

  const relFrame = Math.max(0, frame - delay);

  // Fallback Lucide rendering when asset is missing or is a lucide:* fallback
  if (!asset?.svg || id.startsWith("lucide:")) {
    const iconKey = asset?.lucideIcon ?? id.replace(/^lucide:/, "");
    const Icon = FALLBACK_ICONS[iconKey] ?? Sparkles;
    const pop = spring({ frame: relFrame, fps, config: { damping: 12, stiffness: 180, mass: 0.8 } });
    return (
      <div
        style={{
          width: Math.min(size, 180),
          height: Math.min(size, 180),
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transform: `scale(${interpolate(pop, [0, 1], [0.4, 1])})`,
          opacity: Math.min(1, pop * 2),
        }}
      >
        <Icon size={Math.min(size * 0.72, 140)} color={accent} strokeWidth={2.2} />
      </div>
    );
  }

  // Recolor if flagged recolorable (monochrome stroke sets use scene accent unless inside a dark-ink sticker)
  const coloredSvg = asset.recolorable
    ? recolorSvg(
        asset.svg,
        asset.inkColor,
        asset.accentColor,
        !asset.accentColor && effAnim !== "sticker-slide" ? accent : palette.text,
        accent
      )
    : asset.svg;
  const scopedSvg = prefixSvgIds(coloredSvg, uidPrefix);

  // 1. draw-on animation (stroked paths via evolvePath, then fill fade)
  if (effAnim === "draw-on") {
    const parsed = parseDrawableSvg(coloredSvg);
    if (parsed) {
      const boxSize = Math.min(size, 250);
      const p = spring({ frame: relFrame, fps, config: { damping: 200 }, durationInFrames: 26 });
      const fillOpacity = interpolate(p, [0.7, 1], [0, 1], clamp);
      return (
        <div style={{ width: boxSize, height: boxSize, maxWidth: "100%" }}>
          <svg viewBox={parsed.viewBox} width="100%" height="100%" style={{ overflow: "visible", display: "block" }}>
            {parsed.paths.map((pth, idx) => {
              const evolved = evolvePath(Math.min(1, p), pth.d);
              return (
                <path
                  key={idx}
                  d={pth.d}
                  stroke={pth.stroke}
                  strokeWidth={pth.strokeWidth}
                  strokeLinecap={pth.strokeLinecap}
                  strokeLinejoin={pth.strokeLinejoin}
                  fill={pth.fill}
                  fillOpacity={pth.fill === "none" ? 0 : fillOpacity}
                  {...evolved}
                />
              );
            })}
          </svg>
        </div>
      );
    }
  }

  // 2. sticker-slide (Paper & Ink hard-shadow sticker, resting inside safe box)
  if (effAnim === "sticker-slide") {
    const slide = spring({ frame: relFrame, fps, config: { damping: 18, stiffness: 140 } });
    const tx = interpolate(slide, [0, 1], [-180, 0]);
    const stickerW = asset.drawable ? Math.min(size, 260) : Math.min(size, 520);
    return (
      <div
        style={{
          width: stickerW,
          maxWidth: "100%",
          boxSizing: "border-box",
          background: palette.surface,
          border: `3px solid ${palette.surfaceBorder}`,
          borderRadius: 18,
          boxShadow: palette.shadow,
          padding: asset.drawable ? "28px" : "20px 26px",
          transform: `translateX(${tx}px)`,
          opacity: Math.min(1, slide * 2.2),
        }}
      >
        <div
          style={{ width: "100%", height: Math.round(stickerW * (asset.drawable ? 0.85 : 0.62)) }}
          dangerouslySetInnerHTML={{ __html: scopedSvg }}
        />
      </div>
    );
  }

  // 3. idle (entrance pop + Math.sin gentle sway & bob)
  if (effAnim === "idle") {
    const pop = spring({ frame: relFrame, fps, config: { damping: 16, stiffness: 160 } });
    const bob = Math.sin(relFrame / 18) * 8;
    const tilt = Math.cos(relFrame / 24) * 2.2;
    const boxSize = asset.drawable ? Math.min(size, 240) : size;
    return (
      <div
        style={{
          width: boxSize,
          height: Math.round(boxSize * (asset.drawable ? 1 : 0.78)),
          maxWidth: "100%",
          transform: `translateY(${bob}px) rotate(${tilt}deg) scale(${interpolate(pop, [0, 1], [0.55, 1])})`,
          opacity: Math.min(1, pop * 2),
        }}
        dangerouslySetInnerHTML={{ __html: scopedSvg }}
      />
    );
  }

  // 4. pop-in (default, spring overshoot)
  const pop = spring({ frame: relFrame, fps, config: { damping: 12, stiffness: 180, mass: 0.8 } });
  const scale = interpolate(pop, [0, 1], [0.45, 1]);
  const boxSize = asset.drawable ? Math.min(size, 240) : size;
  return (
    <div
      style={{
        width: boxSize,
        height: Math.round(boxSize * (asset.drawable ? 1 : 0.78)),
        maxWidth: "100%",
        transform: `scale(${scale})`,
        opacity: Math.min(1, pop * 2.2),
      }}
      dangerouslySetInnerHTML={{ __html: scopedSvg }}
    />
  );
};
