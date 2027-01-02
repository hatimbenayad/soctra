import React from "react";
import { evolvePath } from "@remotion/paths";
import { Img, interpolate, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { CUSTOM_SCENE_REGISTRY } from "../../custom/registry";
import {
  CameraStage,
  ComposableMotionScene,
  computeFittedFontSize,
  EASE_OUT_CUBIC,
  ParallaxDepthLayer,
  SPRING_CARD,
  springWithPreset,
} from "../../motion";
import type { ResolvedAssetPayload, SceneSpec } from "../../types";
import { sampleAudioEnergy } from "../../utils/audioEnvelope";
import { loadVisualFonts, VISUAL_THEME, visualKenBurns, visualReveal, type VisualAccentTokens } from "./theme";

const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

function isVideoSrc(raw?: string): boolean {
  if (!raw) return false;
  const clean = raw.split("?")[0].toLowerCase();
  return clean.endsWith(".mp4") || clean.endsWith(".webm") || clean.endsWith(".mov");
}

function resolveImageSrc(raw?: string): string | null {
  if (!raw) return null;
  if (raw.startsWith("http://") || raw.startsWith("https://") || raw.startsWith("data:")) {
    return raw;
  }
  return staticFile(raw);
}

/** Coordinate-anchored SVG leader-line callouts pointing onto exact normalized (x, y) spots on Mode 6 artwork. */
const ArtworkCallouts: React.FC<{
  scene: SceneSpec;
  accent: VisualAccentTokens;
  maxHeight: number;
}> = ({ scene, accent, maxHeight }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadVisualFonts();
  const pinCallouts = (scene.callouts ?? []).filter(
    (c) => typeof c.x === "number" && typeof c.y === "number",
  );
  if (!pinCallouts.length) return null;

  const boxW = 840;
  const boxH = maxHeight;
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 18 }}>
      <svg width="100%" height="100%" viewBox={`0 0 ${boxW} ${boxH}`} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        {pinCallouts.slice(0, 4).map((c, idx) => {
          const ax = Math.max(0.08, Math.min(0.92, c.x ?? 0.5)) * boxW;
          const ay = Math.max(0.08, Math.min(0.92, c.y ?? 0.5)) * boxH;
          const rightSide = ax < boxW * 0.55;
          const lx = rightSide ? Math.min(boxW - 140, ax + 130) : Math.max(140, ax - 130);
          const ly = ay > boxH * 0.5 ? Math.max(48, ay - 78) : Math.min(boxH - 48, ay + 78);
          const startF = Math.round((c.atSec ?? c.delaySec ?? 0.4 + idx * 0.35) * fps);
          const p = interpolate(frame, [startF, startF + Math.round(fps * 0.4)], [0, 1], {
            ...CLAMP,
            easing: EASE_OUT_CUBIC,
          });
          const d = `M ${ax.toFixed(1)} ${ay.toFixed(1)} Q ${((ax + lx) * 0.5).toFixed(1)} ${ly.toFixed(1)} ${lx.toFixed(1)} ${ly.toFixed(1)}`;
          const ev = evolvePath(p, d);
          return (
            <g key={idx}>
              <circle cx={ax} cy={ay} r={9 * p} fill={accent.primary} />
              <circle cx={ax} cy={ay} r={18 * p} fill="none" stroke={accent.primary} strokeWidth={2.5} opacity={0.55 * p} />
              <path
                d={d}
                fill="none"
                stroke={accent.primary}
                strokeWidth={3.5}
                strokeLinecap="round"
                strokeDasharray={ev.strokeDasharray}
                strokeDashoffset={ev.strokeDashoffset}
              />
            </g>
          );
        })}
      </svg>
      {pinCallouts.slice(0, 4).map((c, idx) => {
        const ax = Math.max(0.08, Math.min(0.92, c.x ?? 0.5));
        const ay = Math.max(0.08, Math.min(0.92, c.y ?? 0.5));
        const rightSide = ax < 0.55;
        const leftPct = rightSide ? Math.min(72, ax * 100 + 15) : Math.max(4, ax * 100 - 28);
        const topPct = ay > 0.5 ? Math.max(8, ay * 100 - 16) : Math.min(82, ay * 100 + 12);
        const startF = Math.round((c.atSec ?? c.delaySec ?? 0.4 + idx * 0.35) * fps) + 4;
        const pop = springWithPreset(frame, fps, startF, SPRING_CARD);
        return (
          <div
            key={`lbl-${idx}`}
            style={{
              position: "absolute",
              left: `${leftPct.toFixed(1)}%`,
              top: `${topPct.toFixed(1)}%`,
              padding: "8px 14px",
              borderRadius: 12,
              backgroundColor: "rgba(12, 16, 28, 0.90)",
              border: `1.5px solid ${accent.primary}`,
              boxShadow: `0 12px 28px rgba(0,0,0,0.45)`,
              opacity: interpolate(pop, [0, 0.35], [0, 1], CLAMP),
              transform: `scale(${interpolate(pop, [0, 1], [0.86, 1], CLAMP)})`,
            }}
          >
            <div style={{ fontFamily: fonts.mono, fontSize: 18, fontWeight: 700, color: accent.primary }}>
              {c.label}
            </div>
            {c.detail ? (
              <div style={{ fontFamily: fonts.sans, fontSize: 16, fontWeight: 600, color: "#F8FAFC" }}>
                {c.detail}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
};

/**
 * Upgraded Nano Banana artwork renderer supporting:
 * - `mediaPath` (<OffthreadVideo> muted I2V hero shots)
 * - `layers` (multi-layer 2.5D parallax stack with depth-proportional travel & 3D tilt)
 * - `depthMapPath` (enables enhanced 2.5D camera push/tilt motion)
 * - `cutout` / `framed` / `full` static images with audio-reactive subtle breathing
 * - Coordinate-anchored SVG leader-line callouts
 */
const VisualArtwork: React.FC<{
  scene: SceneSpec;
  accent: VisualAccentTokens;
  maxHeight?: number;
  delay?: number;
  audioEnvelope?: number[];
}> = ({ scene, accent, maxHeight = 560, delay = 4, audioEnvelope }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const globalFrame = Math.round(scene.start * fps) + frame;
  const energy = sampleAudioEnergy(audioEnvelope, globalFrame, 0);
  const enter = visualReveal(frame, fps, delay);
  const mediaSrc = resolveImageSrc(scene.mediaPath);
  const hasLayers = Boolean(scene.layers && scene.layers.length > 0);
  const src = resolveImageSrc(scene.imagePath);

  // 1. Optional I2V hero video clip (muted, composited cleanly under Mode 6 type/captions)
  if (mediaSrc && isVideoSrc(scene.mediaPath)) {
    return (
      <div
        style={{
          position: "relative",
          width: "100%",
          maxHeight,
          borderRadius: 28,
          overflow: "hidden",
          border: "1.5px solid rgba(255,255,255,0.22)",
          boxShadow: `0 32px 72px rgba(0, 0, 0, 0.55), 0 0 42px ${accent.soft}`,
          opacity: enter.opacity,
          transform: `translateY(${enter.y}px) scale(${enter.scale})`,
        }}
      >
        <OffthreadVideo
          muted
          src={mediaSrc}
          style={{ width: "100%", height: maxHeight, objectFit: "cover", display: "block" }}
        />
        <ArtworkCallouts scene={scene} accent={accent} maxHeight={maxHeight} />
      </div>
    );
  }

  // 2. Multi-layer 2.5D parallax cutout stack (background plate + foreground cutout + accents)
  if (hasLayers && scene.layers) {
    return (
      <div
        style={{
          position: "relative",
          width: "100%",
          height: maxHeight,
          borderRadius: 28,
          overflow: "hidden",
          opacity: enter.opacity,
          transform: `translateY(${enter.y}px) scale(${enter.scale})`,
        }}
      >
        {scene.layers.map((layer, idx) => {
          const lSrc = resolveImageSrc(layer.path);
          if (!lSrc) return null;
          const depth = layer.depth ?? (idx === 0 ? -0.6 : 0.65);
          const lMode = layer.mode ?? (depth < 0 ? "full" : "cutout");
          return (
            <div key={idx} style={{ position: "absolute", inset: 0, opacity: layer.opacity ?? 1 }}>
              <ParallaxDepthLayer depth={depth} travelPx={24} tiltDeg={3.8} seed={`m6-l-${idx}`}>
                <Img
                  src={lSrc}
                  style={{
                    width: lMode === "full" ? "112%" : "auto",
                    height: lMode === "full" ? "112%" : "94%",
                    maxWidth: lMode === "full" ? "none" : "96%",
                    maxHeight: lMode === "full" ? "none" : maxHeight,
                    objectFit: lMode === "full" ? "cover" : "contain",
                    transform: `translate(${layer.x ?? 0}px, ${layer.y ?? 0}px) scale(${((layer.scale ?? 1) * (depth > 0 ? 1 + energy * 0.035 : 1)).toFixed(4)})`,
                    filter:
                      lMode === "cutout"
                        ? `drop-shadow(0 28px 44px rgba(0, 0, 0, 0.55)) drop-shadow(0 0 28px ${accent.soft})`
                        : undefined,
                  }}
                />
              </ParallaxDepthLayer>
            </div>
          );
        })}
        <ArtworkCallouts scene={scene} accent={accent} maxHeight={maxHeight} />
      </div>
    );
  }

  if (!src) return null;

  const mode = scene.imageMode ?? "cutout";
  const hasDepth = Boolean(scene.depthMapPath);
  const floatY = Math.sin(frame / 14) * 7;
  const zoom = visualKenBurns(frame, durationInFrames, hasDepth ? 1.09 : mode === "cutout" ? 1.04 : 1.07);
  const breathScale = zoom * (1 + energy * 0.03);

  if (mode === "cutout") {
    return (
      <div
        style={{
          position: "relative",
          width: "100%",
          maxHeight,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          opacity: enter.opacity,
          transform: `translateY(${enter.y}px) scale(${enter.scale})`,
        }}
      >
        <ParallaxDepthLayer depth={hasDepth ? 0.85 : 0.45} travelPx={hasDepth ? 26 : 14} tiltDeg={hasDepth ? 4.5 : 2.2} seed={`m6-cut-${scene.title}`}>
          <Img
            src={src}
            style={{
              maxWidth: "100%",
              maxHeight,
              width: "auto",
              height: "auto",
              objectFit: "contain",
              transform: `translateY(${floatY.toFixed(1)}px) scale(${breathScale.toFixed(4)})`,
              filter: `drop-shadow(0 28px 44px rgba(0, 0, 0, 0.55)) drop-shadow(0 0 ${(26 + energy * 24).toFixed(0)}px ${accent.soft})`,
            }}
          />
        </ParallaxDepthLayer>
        {/* Ground studio shadow oval */}
        <div
          style={{
            marginTop: 10,
            width: "46%",
            height: 22,
            borderRadius: "50%",
            background: `radial-gradient(ellipse at center, rgba(0,0,0,0.48) 0%, transparent 72%)`,
            transform: `scaleX(${(1 - floatY * 0.012).toFixed(3)})`,
          }}
        />
        <ArtworkCallouts scene={scene} accent={accent} maxHeight={maxHeight} />
      </div>
    );
  }

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        maxHeight,
        borderRadius: 28,
        overflow: "hidden",
        border: `1.5px solid rgba(255,255,255,0.22)`,
        boxShadow: `0 32px 72px rgba(0, 0, 0, 0.55), 0 0 ${(38 + energy * 28).toFixed(0)}px ${accent.soft}`,
        opacity: enter.opacity,
        transform: `translateY(${enter.y}px) scale(${enter.scale})`,
        backgroundColor: "rgba(12, 16, 28, 0.8)",
      }}
    >
      <CameraStage focus={scene.cameraFocus} pushFrom={1.0} pushTo={hasDepth ? 1.09 : 1.06} driftPx={hasDepth ? 14 : 6} seed={`m6-fr-${scene.title}`}>
        <Img
          src={src}
          style={{
            width: "100%",
            height: maxHeight,
            objectFit: "cover",
            display: "block",
            transform: `scale(${zoom})`,
          }}
        />
      </CameraStage>
      <ArtworkCallouts scene={scene} accent={accent} maxHeight={maxHeight} />
    </div>
  );
};

const EyebrowPill: React.FC<{ text?: string; accent: VisualAccentTokens; delay?: number }> = ({
  text,
  accent,
  delay = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadVisualFonts();
  if (!text) return null;
  const enter = visualReveal(frame, fps, delay);
  return (
    <div
      style={{
        alignSelf: "flex-start",
        padding: "8px 18px",
        borderRadius: 999,
        background: accent.soft,
        border: `1.5px solid ${accent.primary}`,
        fontFamily: fonts.mono,
        fontSize: 22,
        fontWeight: 700,
        letterSpacing: "0.08em",
        textTransform: "uppercase",
        color: accent.primary,
        opacity: enter.opacity,
        transform: `translateY(${enter.y * 0.5}px)`,
      }}
    >
      {text}
    </div>
  );
};

/** 1. VISUAL HERO — Punchy hook headline + giant Nano Banana cutout or cinematic scene visual. */
export const VisualHeroScene: React.FC<{
  scene: SceneSpec;
  accent: VisualAccentTokens;
  audioEnvelope?: number[];
}> = ({ scene, accent, audioEnvelope }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadVisualFonts();
  const theme = VISUAL_THEME[scene.invert ? "light" : "dark"];
  const titleEnter = visualReveal(frame, fps, 2);
  const subEnter = visualReveal(frame, fps, 10);
  const heroTitleSize = computeFittedFontSize(scene.title, 1520, fonts.sans, "900", 56, 94);

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 22 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <EyebrowPill text={scene.badge} accent={accent} delay={0} />
        <div
          style={{
            fontFamily: fonts.sans,
            fontSize: heroTitleSize,
            fontWeight: 900,
            letterSpacing: "-0.04em",
            lineHeight: 0.96,
            color: theme.text,
            opacity: titleEnter.opacity,
            transform: `translateY(${titleEnter.y}px)`,
          }}
        >
          {scene.title}
        </div>
        {scene.sublabel || scene.body?.[0] ? (
          <div
            style={{
              fontFamily: fonts.sans,
              fontSize: 34,
              fontWeight: 600,
              color: theme.textMuted,
              lineHeight: 1.25,
              opacity: subEnter.opacity,
              transform: `translateY(${subEnter.y}px)`,
            }}
          >
            {scene.sublabel || scene.body?.[0]}
          </div>
        ) : null}
      </div>

      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <VisualArtwork scene={scene} accent={accent} maxHeight={610} delay={5} audioEnvelope={audioEnvelope} />
      </div>
    </div>
  );
};

/** 2. VISUAL SPOTLIGHT — Subject artwork paired with staggered animated bullet callouts. */
export const VisualSpotlightScene: React.FC<{
  scene: SceneSpec;
  accent: VisualAccentTokens;
  audioEnvelope?: number[];
}> = ({ scene, accent, audioEnvelope }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadVisualFonts();
  const theme = VISUAL_THEME[scene.invert ? "light" : "dark"];
  const titleEnter = visualReveal(frame, fps, 2);
  const items = scene.body?.length ? scene.body : scene.steps || [];

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 20 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <EyebrowPill text={scene.badge} accent={accent} />
        <div
          style={{
            fontFamily: fonts.sans,
            fontSize: scene.title.length > 22 ? 64 : 76,
            fontWeight: 900,
            letterSpacing: "-0.035em",
            lineHeight: 1.0,
            color: theme.text,
            opacity: titleEnter.opacity,
            transform: `translateY(${titleEnter.y}px)`,
          }}
        >
          {scene.title}
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
        <VisualArtwork scene={scene} accent={accent} maxHeight={385} delay={4} audioEnvelope={audioEnvelope} />
      </div>

      {items.length > 0 ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
          {items.slice(0, 3).map((item, idx) => {
            const e = visualReveal(frame, fps, 10 + idx * 5);
            return (
              <div
                key={idx}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  padding: "13px 20px",
                  borderRadius: 16,
                  background: theme.surface,
                  border: `1.5px solid ${theme.surfaceBorder}`,
                  opacity: e.opacity,
                  transform: `translateY(${e.y}px)`,
                }}
              >
                <div
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: "50%",
                    backgroundColor: accent.primary,
                    flexShrink: 0,
                  }}
                />
                <span style={{ fontFamily: fonts.sans, fontSize: 30, fontWeight: 700, color: theme.text }}>
                  {item}
                </span>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
};

/** 3. VISUAL STAT — Oversized animated tabular count-up + Nano Banana hero cutout below. */
export const VisualStatScene: React.FC<{
  scene: SceneSpec;
  accent: VisualAccentTokens;
  audioEnvelope?: number[];
}> = ({ scene, accent, audioEnvelope }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadVisualFonts();
  const theme = VISUAL_THEME[scene.invert ? "light" : "dark"];
  const titleEnter = visualReveal(frame, fps, 2);

  const target = scene.number ?? scene.stats?.[0]?.value ?? 100;
  const countP = interpolate(frame, [6, Math.max(20, Math.round(fps * 0.9))], [0, 1], CLAMP);
  const shownNum = Number.isInteger(target) ? Math.round(target * countP) : (target * countP).toFixed(1);

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 18 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <EyebrowPill text={scene.badge} accent={accent} />
        <div
          style={{
            fontFamily: fonts.sans,
            fontSize: 164,
            fontWeight: 900,
            letterSpacing: "-0.05em",
            lineHeight: 0.9,
            fontVariantNumeric: "tabular-nums",
            color: accent.primary,
            opacity: titleEnter.opacity,
            transform: `scale(${titleEnter.scale})`,
            transformOrigin: "left center",
          }}
        >
          {scene.prefix ?? ""}
          {shownNum}
          {scene.suffix ?? ""}
        </div>
        <div
          style={{
            fontFamily: fonts.sans,
            fontSize: 54,
            fontWeight: 800,
            letterSpacing: "-0.03em",
            lineHeight: 1.05,
            color: theme.text,
            opacity: titleEnter.opacity,
          }}
        >
          {scene.title}
        </div>
      </div>

      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <VisualArtwork scene={scene} accent={accent} maxHeight={520} delay={6} audioEnvelope={audioEnvelope} />
      </div>
    </div>
  );
};

/** 4. VISUAL COMPARE — Split Before/After contrast + centered Nano Banana illustration. */
export const VisualCompareScene: React.FC<{
  scene: SceneSpec;
  accent: VisualAccentTokens;
  audioEnvelope?: number[];
}> = ({ scene, accent, audioEnvelope }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadVisualFonts();
  const theme = VISUAL_THEME[scene.invert ? "light" : "dark"];
  const leftItems = scene.compareLeft?.length ? scene.compareLeft : scene.before || ["Old manual way"];
  const rightItems = scene.compareRight?.length ? scene.compareRight : scene.after || ["Automated pipeline"];

  const leftE = visualReveal(frame, fps, 4);
  const rightE = visualReveal(frame, fps, 10);

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 18 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <EyebrowPill text={scene.badge} accent={accent} />
        <div
          style={{
            fontFamily: fonts.sans,
            fontSize: 66,
            fontWeight: 900,
            letterSpacing: "-0.035em",
            lineHeight: 1.02,
            color: theme.text,
          }}
        >
          {scene.title}
        </div>
      </div>

      <div style={{ display: "flex", gap: 18 }}>
        <div
          style={{
            flex: 1,
            padding: "22px 20px",
            borderRadius: 20,
            background: theme.surface,
            border: `1.5px solid ${theme.surfaceBorder}`,
            opacity: leftE.opacity * 0.72,
            transform: `translateY(${leftE.y}px)`,
          }}
        >
          <div style={{ fontFamily: fonts.mono, fontSize: 20, color: theme.textMuted, marginBottom: 12 }}>BEFORE</div>
          {leftItems.slice(0, 3).map((txt, i) => (
            <div key={i} style={{ fontFamily: fonts.sans, fontSize: 28, fontWeight: 700, color: theme.textMuted, marginBottom: 8 }}>
              ✕ {txt}
            </div>
          ))}
        </div>

        <div
          style={{
            flex: 1,
            padding: "22px 20px",
            borderRadius: 20,
            background: accent.soft,
            border: `2px solid ${accent.primary}`,
            opacity: rightE.opacity,
            transform: `translateY(${rightE.y}px)`,
          }}
        >
          <div style={{ fontFamily: fonts.mono, fontSize: 20, color: accent.primary, fontWeight: 700, marginBottom: 12 }}>AFTER</div>
          {rightItems.slice(0, 3).map((txt, i) => (
            <div key={i} style={{ fontFamily: fonts.sans, fontSize: 28, fontWeight: 800, color: theme.text, marginBottom: 8 }}>
              ✓ {txt}
            </div>
          ))}
        </div>
      </div>

      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <VisualArtwork scene={scene} accent={accent} maxHeight={460} delay={6} audioEnvelope={audioEnvelope} />
      </div>
    </div>
  );
};

/** 5. VISUAL GALLERY — Framed full scene artwork card + editorial step pills. */
export const VisualGalleryScene: React.FC<{
  scene: SceneSpec;
  accent: VisualAccentTokens;
  audioEnvelope?: number[];
}> = ({ scene, accent, audioEnvelope }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadVisualFonts();
  const theme = VISUAL_THEME[scene.invert ? "light" : "dark"];
  const titleEnter = visualReveal(frame, fps, 2);
  const steps = scene.steps?.length ? scene.steps : scene.body || [];

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 18 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <EyebrowPill text={scene.badge} accent={accent} />
        <div
          style={{
            fontFamily: fonts.sans,
            fontSize: 68,
            fontWeight: 900,
            letterSpacing: "-0.035em",
            lineHeight: 1.0,
            color: theme.text,
            opacity: titleEnter.opacity,
            transform: `translateY(${titleEnter.y}px)`,
          }}
        >
          {scene.title}
        </div>
      </div>

      <VisualArtwork scene={{ ...scene, imageMode: scene.imageMode ?? "framed" }} accent={accent} maxHeight={450} delay={4} audioEnvelope={audioEnvelope} />

      {steps.length > 0 ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
          {steps.slice(0, 4).map((step, i) => {
            const e = visualReveal(frame, fps, 12 + i * 4);
            return (
              <div
                key={i}
                style={{
                  padding: "12px 20px",
                  borderRadius: 14,
                  background: theme.surface,
                  border: `1.5px solid ${theme.surfaceBorder}`,
                  fontFamily: fonts.mono,
                  fontSize: 24,
                  fontWeight: 700,
                  color: theme.text,
                  opacity: e.opacity,
                  transform: `translateY(${e.y}px)`,
                }}
              >
                {String(i + 1).padStart(2, "0")} · {step}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
};

/** 6. VISUAL CTA — Bold closing payoff with glowing hero artwork & crisp action badge. */
export const VisualCtaScene: React.FC<{
  scene: SceneSpec;
  accent: VisualAccentTokens;
  audioEnvelope?: number[];
}> = ({ scene, accent, audioEnvelope }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadVisualFonts();
  const theme = VISUAL_THEME[scene.invert ? "light" : "dark"];
  const card = visualReveal(frame, fps, 4);
  const linkText = scene.body?.[0] || scene.sublabel || scene.title;

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 20 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <EyebrowPill text={scene.badge || "GET STARTED"} accent={accent} />
        <div
          style={{
            fontFamily: fonts.sans,
            fontSize: 78,
            fontWeight: 900,
            letterSpacing: "-0.04em",
            lineHeight: 0.98,
            color: theme.text,
          }}
        >
          {scene.title}
        </div>
      </div>

      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <VisualArtwork scene={scene} accent={accent} maxHeight={390} delay={3} audioEnvelope={audioEnvelope} />
      </div>

      <div
        style={{
          padding: "24px 28px",
          borderRadius: 22,
          background: accent.primary,
          boxShadow: `0 24px 60px ${accent.glow}`,
          opacity: card.opacity,
          transform: `translateY(${card.y}px) scale(${card.scale})`,
          display: "flex",
          flexDirection: "column",
          gap: 6,
        }}
      >
        <div style={{ fontFamily: fonts.mono, fontSize: 30, fontWeight: 700, color: accent.inkOnAccent }}>
          {linkText}
        </div>
        {scene.body?.[1] ? (
          <div style={{ fontFamily: fonts.sans, fontSize: 24, fontWeight: 600, color: accent.inkOnAccent, opacity: 0.85 }}>
            {scene.body[1]}
          </div>
        ) : null}
      </div>
    </div>
  );
};

export const Mode6SceneRenderer: React.FC<{
  scene: SceneSpec;
  accent: VisualAccentTokens;
  resolvedAssets?: Record<string, ResolvedAssetPayload>;
  audioEnvelope?: number[];
}> = ({ scene, accent, resolvedAssets, audioEnvelope }) => {
  if (scene.type === "custom_motion") {
    const CustomComp = scene.customId ? CUSTOM_SCENE_REGISTRY[scene.customId] : undefined;
    if (CustomComp) {
      return <CustomComp scene={scene} resolvedAssets={resolvedAssets} audioEnvelope={audioEnvelope} />;
    }
    const fonts = loadVisualFonts();
    const theme = VISUAL_THEME[scene.invert ? "light" : "dark"];
    return (
      <ComposableMotionScene
        scene={scene}
        resolvedAssets={resolvedAssets}
        audioEnvelope={audioEnvelope}
        palette={{
          bg: theme.bg,
          surface: theme.surface,
          ink: theme.text,
          muted: theme.textMuted,
          accent: accent.primary,
          accentInk: accent.inkOnAccent,
          border: theme.surfaceBorder,
          sansFont: fonts.sans,
          serifFont: fonts.serif,
          monoFont: fonts.mono,
        }}
      />
    );
  }
  switch (scene.type) {
    case "visual_hero":
    case "kinetic_text":
      return <VisualHeroScene scene={scene} accent={accent} audioEnvelope={audioEnvelope} />;
    case "visual_stat":
    case "big_number":
    case "stat":
      return <VisualStatScene scene={scene} accent={accent} audioEnvelope={audioEnvelope} />;
    case "visual_compare":
    case "split":
      return <VisualCompareScene scene={scene} accent={accent} audioEnvelope={audioEnvelope} />;
    case "visual_gallery":
    case "diagram":
      return <VisualGalleryScene scene={scene} accent={accent} audioEnvelope={audioEnvelope} />;
    case "visual_cta":
      return <VisualCtaScene scene={scene} accent={accent} audioEnvelope={audioEnvelope} />;
    case "visual_spotlight":
    default:
      return <VisualSpotlightScene scene={scene} accent={accent} audioEnvelope={audioEnvelope} />;
  }
};
