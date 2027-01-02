import React from "react";
import { evolvePath } from "@remotion/paths";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { IllustrationAnimation, ResolvedAssetPayload } from "../types";

const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function evolveSvgPaths(svg: string, progress: number): string {
  const p = Math.max(0, Math.min(1, progress));
  return svg.replace(/<path\b([^>]*?)\bd=(["'])([^"']+)\2([^>]*?)(\/?)>/gi, (full, pre, quote, d, post, selfClose) => {
    try {
      const ev = evolvePath(p, d);
      const cleanedPre = pre.replace(/\sstroke-dash(?:array|offset)=["'][^"']*["']/gi, "");
      const cleanedPost = post.replace(/\sstroke-dash(?:array|offset)=["'][^"']*["']/gi, "");
      return `<path${cleanedPre} d=${quote}${d}${quote} stroke-dasharray="${ev.strokeDasharray}" stroke-dashoffset="${ev.strokeDashoffset}"${cleanedPost}${selfClose}>`;
    } catch {
      return full;
    }
  });
}

function prepareSvg(
  svg: string,
  inkTarget: string,
  accentTarget: string,
  inkSource?: string | null,
  accentSource?: string | null,
  drawProgress?: number,
): string {
  let out = svg;
  if (inkSource) {
    out = out.replace(new RegExp(`${escapeRegExp(inkSource)}(?![0-9a-fA-F])`, "gi"), inkTarget);
  }
  if (accentSource) {
    out = out.replace(new RegExp(`${escapeRegExp(accentSource)}(?![0-9a-fA-F])`, "gi"), accentTarget);
  }
  if (drawProgress !== undefined && drawProgress < 0.999) {
    out = evolveSvgPaths(out, drawProgress);
  }
  out = out.replace(/<svg\b([^>]*)>/i, (_match, attrs: string) => {
    const cleaned = attrs
      .replace(/\s(width|height)=["'][^"']*["']/gi, "")
      .replace(/\sstyle=["'][^"']*["']/gi, "");
    return `<svg${cleaned} width="100%" height="100%" style="display:block;width:100%;height:100%;">`;
  });
  return out;
}

/**
 * Renders a pre-sanitized SVG asset resolved by `soctra.assets.resolve_scene_illustrations`.
 * Uses real `@remotion/paths` stroke `evolvePath` for drawable `draw-on` assets, falling back
 * smoothly to a clip-path sweep when the asset is filled rather than stroked.
 */
export const ResolvedAssetIcon: React.FC<{
  asset?: ResolvedAssetPayload;
  size?: number;
  color?: string;
  accentColor?: string;
  animation?: IllustrationAnimation;
  delayFrames?: number;
  energy?: number;
  style?: React.CSSProperties;
}> = ({
  asset,
  size = 64,
  color = "#111318",
  accentColor,
  animation = "pop-in",
  delayFrames = 0,
  energy = 0,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (!asset?.svg) {
    return null;
  }

  const p = spring({
    frame: Math.max(0, frame - delayFrames),
    fps,
    config: { stiffness: 200, damping: 20, mass: 0.85 },
  });
  const energyScale = 1 + Math.max(0, Math.min(1, energy)) * 0.04;

  let transform = `scale(${interpolate(p, [0, 1], [0.8, 1], CLAMP) * energyScale})`;
  let opacity = interpolate(p, [0, 0.3], [0, 1], CLAMP);
  let clipPath: string | undefined;
  let drawProgress: number | undefined;

  if (animation === "idle") {
    const bob = Math.sin(frame / (fps * 0.9)) * 4;
    transform = `translateY(${bob}px) scale(${interpolate(p, [0, 1], [0.92, 1], CLAMP) * energyScale})`;
  } else if (animation === "sticker-slide") {
    const y = interpolate(p, [0, 1], [28, 0], CLAMP);
    const rot = interpolate(p, [0, 1], [-9, 0], CLAMP);
    transform = `translateY(${y}px) rotate(${rot}deg) scale(${energyScale})`;
  } else if (animation === "draw-on") {
    const drawP = interpolate(frame, [delayFrames, delayFrames + Math.round(fps * 0.52)], [0, 1], CLAMP);
    if (asset.drawable) {
      drawProgress = drawP;
      transform = `scale(${interpolate(p, [0, 1], [0.94, 1], CLAMP) * energyScale})`;
    } else {
      const sweep = interpolate(drawP, [0, 1], [100, 0], CLAMP);
      clipPath = `inset(0 ${sweep.toFixed(1)}% 0 0)`;
      transform = `scale(${interpolate(p, [0, 1], [0.96, 1], CLAMP) * energyScale})`;
    }
  }

  const preparedSvg = asset.recolorable
    ? prepareSvg(asset.svg, color, accentColor || color, asset.inkColor, asset.accentColor, drawProgress)
    : prepareSvg(asset.svg, color, accentColor || color, undefined, undefined, drawProgress);

  return (
    <div
      style={{
        width: size,
        height: size,
        color,
        opacity,
        transform,
        clipPath,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        ...style,
      }}
      dangerouslySetInnerHTML={{ __html: preparedSvg }}
    />
  );
};
