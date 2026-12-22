import React from "react";
import { Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { SceneSpec } from "../../types";
import { loadVisualFonts, VISUAL_THEME, visualKenBurns, visualReveal, type VisualAccentTokens } from "./theme";

const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

function resolveImageSrc(raw?: string): string | null {
  if (!raw) return null;
  if (raw.startsWith("http://") || raw.startsWith("https://") || raw.startsWith("data:")) {
    return raw;
  }
  return staticFile(raw);
}

/**
 * Shared Nano Banana artwork renderer supporting:
 * - `cutout` (transparent PNG with floating breath + glowing shadow beneath)
 * - `framed` (crisp rounded studio card with specular border + Ken Burns zoom)
 * - `full`   (large editorial bleed frame)
 */
const VisualArtwork: React.FC<{
  scene: SceneSpec;
  accent: VisualAccentTokens;
  maxHeight?: number;
  delay?: number;
}> = ({ scene, accent, maxHeight = 560, delay = 4 }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const src = resolveImageSrc(scene.imagePath);
  if (!src) return null;

  const mode = scene.imageMode ?? "cutout";
  const enter = visualReveal(frame, fps, delay);
  const floatY = Math.sin(frame / 14) * 8;
  const zoom = visualKenBurns(frame, durationInFrames, mode === "cutout" ? 1.04 : 1.08);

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
          transform: `translateY(${enter.y + floatY}px) scale(${enter.scale * zoom})`,
        }}
      >
        <Img
          src={src}
          style={{
            maxWidth: "100%",
            maxHeight,
            width: "auto",
            height: "auto",
            objectFit: "contain",
            filter: `drop-shadow(0 28px 44px rgba(0, 0, 0, 0.55)) drop-shadow(0 0 28px ${accent.soft})`,
          }}
        />
        {/* Ground studio shadow oval */}
        <div
          style={{
            marginTop: 10,
            width: "46%",
            height: 22,
            borderRadius: "50%",
            background: `radial-gradient(ellipse at center, rgba(0,0,0,0.48) 0%, transparent 72%)`,
            transform: `scaleX(${1 - floatY * 0.01})`,
          }}
        />
      </div>
    );
  }

  return (
    <div
      style={{
        width: "100%",
        maxHeight,
        borderRadius: 28,
        overflow: "hidden",
        border: `1.5px solid rgba(255,255,255,0.22)`,
        boxShadow: `0 32px 72px rgba(0, 0, 0, 0.55), 0 0 42px ${accent.soft}`,
        opacity: enter.opacity,
        transform: `translateY(${enter.y}px) scale(${enter.scale})`,
        backgroundColor: "rgba(12, 16, 28, 0.8)",
      }}
    >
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
export const VisualHeroScene: React.FC<{ scene: SceneSpec; accent: VisualAccentTokens }> = ({ scene, accent }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadVisualFonts();
  const theme = VISUAL_THEME[scene.invert ? "light" : "dark"];
  const titleEnter = visualReveal(frame, fps, 2);
  const subEnter = visualReveal(frame, fps, 10);

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 22 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <EyebrowPill text={scene.badge} accent={accent} delay={0} />
        <div
          style={{
            fontFamily: fonts.sans,
            fontSize: scene.title.length > 26 ? 68 : scene.title.length > 15 ? 82 : 96,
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
        <VisualArtwork scene={scene} accent={accent} maxHeight={610} delay={5} />
      </div>
    </div>
  );
};

/** 2. VISUAL SPOTLIGHT — Subject artwork paired with staggered animated bullet callouts. */
export const VisualSpotlightScene: React.FC<{ scene: SceneSpec; accent: VisualAccentTokens }> = ({
  scene,
  accent,
}) => {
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
        <VisualArtwork scene={scene} accent={accent} maxHeight={385} delay={4} />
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
export const VisualStatScene: React.FC<{ scene: SceneSpec; accent: VisualAccentTokens }> = ({ scene, accent }) => {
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
        <VisualArtwork scene={scene} accent={accent} maxHeight={520} delay={6} />
      </div>
    </div>
  );
};

/** 4. VISUAL COMPARE — Split Before/After contrast + centered Nano Banana illustration. */
export const VisualCompareScene: React.FC<{ scene: SceneSpec; accent: VisualAccentTokens }> = ({ scene, accent }) => {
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
        <VisualArtwork scene={scene} accent={accent} maxHeight={460} delay={6} />
      </div>
    </div>
  );
};

/** 5. VISUAL GALLERY — Framed full scene artwork card + editorial step pills. */
export const VisualGalleryScene: React.FC<{ scene: SceneSpec; accent: VisualAccentTokens }> = ({ scene, accent }) => {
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

      <VisualArtwork scene={{ ...scene, imageMode: scene.imageMode ?? "framed" }} accent={accent} maxHeight={450} delay={4} />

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
export const VisualCtaScene: React.FC<{ scene: SceneSpec; accent: VisualAccentTokens }> = ({ scene, accent }) => {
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
        <VisualArtwork scene={scene} accent={accent} maxHeight={390} delay={3} />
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

export const Mode6SceneRenderer: React.FC<{ scene: SceneSpec; accent: VisualAccentTokens }> = ({
  scene,
  accent,
}) => {
  switch (scene.type) {
    case "visual_hero":
    case "kinetic_text":
    case "quote":
      return <VisualHeroScene scene={scene} accent={accent} />;
    case "visual_stat":
    case "big_number":
    case "stat":
      return <VisualStatScene scene={scene} accent={accent} />;
    case "visual_compare":
    case "split":
      return <VisualCompareScene scene={scene} accent={accent} />;
    case "visual_gallery":
    case "diagram":
    case "code":
    case "terminal":
    case "table":
      return <VisualGalleryScene scene={scene} accent={accent} />;
    case "visual_cta":
    case "popup":
      return <VisualCtaScene scene={scene} accent={accent} />;
    case "visual_spotlight":
    case "list":
    case "panel":
    case "icon_grid":
    case "chart":
    default:
      return <VisualSpotlightScene scene={scene} accent={accent} />;
  }
};
