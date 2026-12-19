import React from "react";
import { evolvePath } from "@remotion/paths";
import { Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { SceneSpec } from "../../types";
import { AppleGlassSurface } from "./lighting";
import {
  APPLE_CURVES,
  appleSpring,
  blurFocusReveal,
  easedCountProgress,
  parallaxDrift,
  staggerFrames,
} from "./motion";
import { APPLE_TOKENS, loadAppleFonts, type AppleAccentTokens } from "./theme";
import { AppleEyebrow, AppleHeadline, AppleSubtitle } from "./typography";

const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

/** 1. HERO REVEAL — Pure black/alabaster, bold centered 2-5 word headline, gradient accent word. */
export const AppleHeroScene: React.FC<{ scene: SceneSpec; accent: AppleAccentTokens }> = ({ scene, accent }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const inverted = Boolean(scene.invert);
  const surface = inverted ? APPLE_TOKENS.light : APPLE_TOKENS.dark;
  const parallaxY = parallaxDrift(frame, durationInFrames, 14);
  const topOffset = scene.talkingHeadMode === "pip_top" ? 390 : 0;

  const lineW = interpolate(frame, [6, Math.max(14, Math.round(fps * 0.6))], [0, 120], {
    ...CLAMP,
    easing: APPLE_CURVES.easeOut,
  });

  return (
    <div
      style={{
        height: "100%",
        paddingTop: topOffset,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        gap: 28,
        transform: `translateY(${parallaxY}px)`,
      }}
    >
      {scene.badge ? <AppleEyebrow text={scene.badge} accent={accent} inverted={inverted} delay={0} /> : null}

      <AppleHeadline
        text={scene.title}
        accent={accent}
        accentWord={scene.revealWord}
        inverted={inverted}
        size={scene.title.length > 22 ? 96 : 124}
        align="center"
        baseDelay={2}
      />

      {/* Minimal hairline separator */}
      <div
        style={{
          width: lineW,
          height: 2,
          borderRadius: 2,
          background: accent.gradient,
          opacity: 0.85,
        }}
      />

      {scene.sublabel || scene.body?.[0] ? (
        <AppleSubtitle
          text={scene.sublabel || scene.body?.[0] || ""}
          inverted={inverted}
          delay={10}
          size={36}
        />
      ) : null}

      {scene.body && scene.body.length > 1 ? (
        <div
          style={{
            fontFamily: loadAppleFonts().mono,
            fontSize: 24,
            color: surface.textMuted,
            letterSpacing: "0.04em",
            opacity: blurFocusReveal(frame, fps, 14, 10).opacity,
          }}
        >
          {scene.body.slice(1).join("  •  ")}
        </div>
      ) : null}
    </div>
  );
};

/** 2. FEATURE CALLOUT / COMPONENT BREAKDOWN — Glowing component hub with animated SVG leader lines. */
export const AppleCalloutScene: React.FC<{ scene: SceneSpec; accent: AppleAccentTokens }> = ({ scene, accent }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadAppleFonts();
  const inverted = Boolean(scene.invert);
  const surface = inverted ? APPLE_TOKENS.light : APPLE_TOKENS.dark;

  const items =
    scene.callouts && scene.callouts.length > 0
      ? scene.callouts
      : (scene.steps && scene.steps.length > 0
          ? scene.steps
          : scene.body && scene.body.length > 0
            ? scene.body
            : ["Precision Pipeline", "Zero Cloud Latency", "Deterministic Render"]
        ).map((lbl, idx) => ({
          label: lbl,
          detail: idx === 0 ? "CORE" : `LAYER 0${idx + 1}`,
        }));

  const hubSpring = appleSpring(frame, fps, { delay: 4, preset: "hardware" });
  const hubScale = interpolate(hubSpring, [0, 1], [0.92, 1], CLAMP);

  return (
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        paddingTop: 28,
        paddingBottom: 42,
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {scene.badge ? (
          <AppleEyebrow text={scene.badge} accent={accent} inverted={inverted} align="left" delay={0} />
        ) : null}
        <AppleHeadline
          text={scene.title}
          accent={accent}
          accentWord={scene.revealWord}
          inverted={inverted}
          size={82}
          align="left"
          baseDelay={2}
        />
      </div>

      {/* Component Hub + SVG leader lines */}
      <div style={{ position: "relative", display: "flex", flexDirection: "column", gap: 22 }}>
        <div style={{ transform: `scale(${hubScale})`, opacity: hubSpring }}>
          <AppleGlassSurface
            inverted={inverted}
            highlighted
            accent={accent}
            borderRadius={26}
            padding="26px 30px"
            sweepDelay={8}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div
                style={{
                  fontFamily: fonts.mono,
                  fontSize: 22,
                  fontWeight: 600,
                  letterSpacing: "0.08em",
                  color: accent.primary,
                }}
              >
                ARCHITECTURE
              </div>
              <div
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: "50%",
                  backgroundColor: accent.primary,
                  boxShadow: `0 0 18px ${accent.primary}`,
                }}
              />
            </div>
            <div
              style={{
                marginTop: 10,
                fontFamily: fonts.display,
                fontSize: 38,
                fontWeight: 700,
                letterSpacing: "-0.02em",
                color: surface.text,
              }}
            >
              {scene.sublabel || scene.title}
            </div>
          </AppleGlassSurface>
        </div>

        {/* Callout rows connected by animated SVG leader stems */}
        <div style={{ display: "flex", flexDirection: "column", gap: 18, paddingLeft: 18 }}>
          {items.slice(0, 4).map((item, idx) => {
            const delay = 8 + staggerFrames(idx, 110, fps);
            const p = appleSpring(frame, fps, { delay, preset: "ui" });
            const lineProgress = interpolate(frame, [delay, delay + Math.round(fps * 0.35)], [0, 1], {
              ...CLAMP,
              easing: APPLE_CURVES.easeOut,
            });
            const pathD = "M 12 0 L 12 28 L 54 28";
            const evolved = evolvePath(lineProgress, pathD);

            return (
              <div
                key={idx}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  opacity: p,
                  transform: `translateX(${interpolate(p, [0, 1], [22, 0], CLAMP)}px)`,
                }}
              >
                <svg width={58} height={44} viewBox="0 0 58 44" style={{ flexShrink: 0, overflow: "visible" }}>
                  <path
                    d={pathD}
                    fill="none"
                    stroke={accent.primary}
                    strokeWidth={2}
                    strokeDasharray={evolved.strokeDasharray}
                    strokeDashoffset={evolved.strokeDashoffset}
                  />
                  <circle cx={54} cy={28} r={4.5} fill={accent.primary} opacity={lineProgress} />
                </svg>

                <AppleGlassSurface
                  inverted={inverted}
                  borderRadius={18}
                  padding="18px 24px"
                  sweepDelay={delay + 4}
                  style={{ flex: 1 }}
                >
                  <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 16 }}>
                    <span
                      style={{
                        fontFamily: fonts.display,
                        fontSize: 34,
                        fontWeight: 600,
                        letterSpacing: "-0.02em",
                        color: surface.text,
                      }}
                    >
                      {item.label}
                    </span>
                    {item.detail ? (
                      <span
                        style={{
                          fontFamily: fonts.mono,
                          fontSize: 20,
                          color: accent.primary,
                          letterSpacing: "0.06em",
                          flexShrink: 0,
                        }}
                      >
                        {item.detail}
                      </span>
                    ) : null}
                  </div>
                </AppleGlassSurface>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/** 3. BIG STAT COUNTER — Giant gradient figure counting smoothly up with keynote gravity. */
export const AppleStatScene: React.FC<{ scene: SceneSpec; accent: AppleAccentTokens }> = ({ scene, accent }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadAppleFonts();
  const inverted = Boolean(scene.invert);
  const surface = inverted ? APPLE_TOKENS.light : APPLE_TOKENS.dark;

  const targetVal =
    scene.number !== undefined ? scene.number : scene.stats?.[0] ? scene.stats[0].value : 100;
  const prefix = scene.prefix ?? scene.stats?.[0]?.prefix ?? "";
  const suffix = scene.suffix ?? scene.stats?.[0]?.suffix ?? "";

  const countP = easedCountProgress(frame, fps, 4, 0.95);
  const current = targetVal * countP;
  const formatted = Number.isInteger(targetVal) ? String(Math.round(current)) : current.toFixed(1);

  const scaleSpring = appleSpring(frame, fps, { delay: 2, preset: "hardware" });
  const numScale = interpolate(scaleSpring, [0, 1], [0.9, 1], CLAMP);

  return (
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        gap: 24,
      }}
    >
      {scene.badge ? <AppleEyebrow text={scene.badge} accent={accent} inverted={inverted} delay={0} /> : null}

      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "center",
          transform: `scale(${numScale})`,
          opacity: scaleSpring,
        }}
      >
        <span
          style={{
            fontFamily: fonts.display,
            fontSize: 230,
            fontWeight: 800,
            lineHeight: 0.92,
            letterSpacing: "-0.055em",
            ...(inverted
              ? { color: surface.text }
              : {
                  backgroundImage: accent.gradient,
                  WebkitBackgroundClip: "text",
                  backgroundClip: "text",
                  color: "transparent",
                }),
          }}
        >
          {prefix}
          {formatted}
        </span>
        {suffix ? (
          <span
            style={{
              fontFamily: fonts.display,
              fontSize: 72,
              fontWeight: 700,
              letterSpacing: "-0.03em",
              color: surface.textSubtle,
              marginLeft: 10,
            }}
          >
            {suffix}
          </span>
        ) : null}
      </div>

      <AppleHeadline
        text={scene.title}
        accent={accent}
        inverted={inverted}
        size={64}
        align="center"
        baseDelay={8}
      />

      {scene.sublabel || scene.body?.[0] ? (
        <AppleSubtitle
          text={scene.sublabel || scene.body?.join("  •  ") || ""}
          inverted={inverted}
          delay={14}
          size={34}
        />
      ) : null}
    </div>
  );
};

/** 4. SIDE-BY-SIDE COMPARISON — Muted baseline vs glowing elevated hero column. */
export const AppleCompareScene: React.FC<{ scene: SceneSpec; accent: AppleAccentTokens }> = ({ scene, accent }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadAppleFonts();
  const inverted = Boolean(scene.invert);
  const surface = inverted ? APPLE_TOKENS.light : APPLE_TOKENS.dark;

  const leftItems = scene.compareLeft ?? scene.before ?? scene.rows?.map((r) => r[0] ?? "") ?? ["Cloud APIs", "Monthly Fees", "Watermarks"];
  const rightItems = scene.compareRight ?? scene.after ?? scene.rows?.map((r) => r[1] ?? "") ?? ["100% Local", "$0 Per Video", "Full Control"];

  const leftTitle = scene.headers?.[0] ?? "BEFORE";
  const rightTitle = scene.headers?.[1] ?? "SOCTRA";

  const leftP = appleSpring(frame, fps, { delay: 6, preset: "hardware" });
  const rightP = appleSpring(frame, fps, { delay: 11, preset: "hardware" });

  return (
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 44,
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {scene.badge ? (
          <AppleEyebrow text={scene.badge} accent={accent} inverted={inverted} align="left" delay={0} />
        ) : null}
        <AppleHeadline
          text={scene.title}
          accent={accent}
          accentWord={scene.revealWord}
          inverted={inverted}
          size={84}
          align="left"
          baseDelay={2}
        />
      </div>

      <div style={{ display: "flex", gap: 22, alignItems: "stretch" }}>
        {/* Left: Muted baseline */}
        <div
          style={{
            flex: 1,
            opacity: leftP * 0.78,
            transform: `translateY(${interpolate(leftP, [0, 1], [28, 0], CLAMP)}px)`,
          }}
        >
          <AppleGlassSurface inverted={inverted} borderRadius={24} padding="28px 24px" sweepDelay={12} style={{ height: "100%" }}>
            <div
              style={{
                fontFamily: fonts.mono,
                fontSize: 22,
                fontWeight: 600,
                letterSpacing: "0.08em",
                color: surface.textMuted,
                marginBottom: 24,
              }}
            >
              {leftTitle}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
              {leftItems.slice(0, 4).map((item, idx) => (
                <div
                  key={idx}
                  style={{
                    fontFamily: fonts.display,
                    fontSize: 32,
                    fontWeight: 500,
                    color: surface.textMuted,
                    lineHeight: 1.25,
                  }}
                >
                  {item}
                </div>
              ))}
            </div>
          </AppleGlassSurface>
        </div>

        {/* Right: Highlighted Apple focus card */}
        <div
          style={{
            flex: 1.08,
            opacity: rightP,
            transform: `translateY(${interpolate(rightP, [0, 1], [36, 0], CLAMP)}px) scale(${interpolate(rightP, [0, 1], [0.95, 1], CLAMP)})`,
          }}
        >
          <AppleGlassSurface
            inverted={inverted}
            highlighted
            accent={accent}
            borderRadius={24}
            padding="28px 26px"
            sweepDelay={14}
            style={{ height: "100%" }}
          >
            <div
              style={{
                fontFamily: fonts.mono,
                fontSize: 22,
                fontWeight: 600,
                letterSpacing: "0.08em",
                color: accent.primary,
                marginBottom: 24,
              }}
            >
              {rightTitle}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
              {rightItems.slice(0, 4).map((item, idx) => {
                const rowRev = blurFocusReveal(frame, fps, 14 + staggerFrames(idx, 90, fps), 12);
                return (
                  <div
                    key={idx}
                    style={{
                      fontFamily: fonts.display,
                      fontSize: 34,
                      fontWeight: 700,
                      color: surface.text,
                      lineHeight: 1.22,
                      opacity: rowRev.opacity,
                      transform: `translateY(${rowRev.y}px)`,
                    }}
                  >
                    {item}
                  </div>
                );
              })}
            </div>
          </AppleGlassSurface>
        </div>
      </div>
    </div>
  );
};

/** 5. FLOATING 3D-TILTED MOCKUP — Device/UI window with subtle CSS perspective tilt + specular light sweep. */
export const AppleMockupScene: React.FC<{ scene: SceneSpec; accent: AppleAccentTokens }> = ({ scene, accent }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const fonts = loadAppleFonts();
  const inverted = Boolean(scene.invert);
  const surface = inverted ? APPLE_TOKENS.light : APPLE_TOKENS.dark;

  const enter = appleSpring(frame, fps, { delay: 4, preset: "hardware" });
  const scale = interpolate(enter, [0, 1], [0.91, 1], CLAMP);
  const rotX = interpolate(frame, [0, Math.max(1, durationInFrames)], [10, 4], {
    ...CLAMP,
    easing: APPLE_CURVES.easeInOut,
  });
  const rotY = interpolate(frame, [0, Math.max(1, durationInFrames)], [-9, 5], {
    ...CLAMP,
    easing: APPLE_CURVES.easeInOut,
  });

  const codeLines = scene.code
    ? scene.code.split("\n").slice(0, 6)
    : scene.command
      ? [`$ ${scene.command}`, ...(scene.output ?? [])]
      : scene.body && scene.body.length > 0
        ? scene.body
        : ["soctra render-plan keynote.json", "[OK] faster-whisper aligned", "[OK] 1080x1920 studio export"];

  return (
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 42,
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 12, alignItems: "center" }}>
        {scene.badge ? <AppleEyebrow text={scene.badge} accent={accent} inverted={inverted} delay={0} /> : null}
        <AppleHeadline
          text={scene.title}
          accent={accent}
          accentWord={scene.revealWord}
          inverted={inverted}
          size={80}
          align="center"
          baseDelay={2}
        />
      </div>

      {/* 3D Perspective Stage */}
      <div
        style={{
          perspective: 1400,
          display: "flex",
          justifyContent: "center",
          opacity: enter,
        }}
      >
        <div
          style={{
            width: "100%",
            transform: `scale(${scale}) rotateX(${rotX}deg) rotateY(${rotY}deg)`,
            transformStyle: "preserve-3d",
          }}
        >
          <AppleGlassSurface
            inverted={inverted}
            highlighted
            accent={accent}
            borderRadius={28}
            padding="0px"
            sweepDelay={10}
          >
            {/* macOS window bar */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "18px 24px",
                borderBottom: `1px solid ${surface.hairline}`,
              }}
            >
              <div style={{ display: "flex", gap: 10 }}>
                <span style={{ width: 13, height: 13, borderRadius: "50%", backgroundColor: "#FF5F57" }} />
                <span style={{ width: 13, height: 13, borderRadius: "50%", backgroundColor: "#FEBC2E" }} />
                <span style={{ width: 13, height: 13, borderRadius: "50%", backgroundColor: "#28C840" }} />
              </div>
              <div style={{ fontFamily: fonts.mono, fontSize: 20, color: surface.textMuted }}>
                {scene.sublabel || "soctra — local"}
              </div>
              <div style={{ width: 48 }} />
            </div>

            {scene.screenshot ? (
              <Img
                src={staticFile(scene.screenshot)}
                style={{ width: "100%", height: "auto", display: "block" }}
              />
            ) : (
              <div style={{ padding: "30px 30px 36px", display: "flex", flexDirection: "column", gap: 18 }}>
                {codeLines.map((ln, idx) => {
                  const rowP = blurFocusReveal(frame, fps, 10 + staggerFrames(idx, 100, fps), 12);
                  const isPrompt = ln.startsWith("$") || ln.startsWith("[OK]");
                  return (
                    <div
                      key={idx}
                      style={{
                        fontFamily: fonts.mono,
                        fontSize: 27,
                        fontWeight: isPrompt ? 600 : 500,
                        color: ln.startsWith("[OK]")
                          ? accent.primary
                          : isPrompt
                            ? surface.text
                            : surface.textSubtle,
                        opacity: rowP.opacity,
                        transform: `translateY(${rowP.y}px)`,
                        whiteSpace: "pre-wrap",
                      }}
                    >
                      {ln}
                    </div>
                  );
                })}
              </div>
            )}
          </AppleGlassSurface>
        </div>
      </div>
    </div>
  );
};

/** 6. OUTRO / CTA HOLD — Quiet, confident brand lockup & CTA. */
export const AppleOutroScene: React.FC<{ scene: SceneSpec; accent: AppleAccentTokens }> = ({ scene, accent }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadAppleFonts();
  const inverted = Boolean(scene.invert);
  const surface = inverted ? APPLE_TOKENS.light : APPLE_TOKENS.dark;

  const pillP = appleSpring(frame, fps, { delay: 12, preset: "ui" });

  return (
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        gap: 30,
      }}
    >
      {scene.badge ? <AppleEyebrow text={scene.badge} accent={accent} inverted={inverted} delay={0} /> : null}

      <AppleHeadline
        text={scene.title}
        accent={accent}
        accentWord={scene.revealWord}
        inverted={inverted}
        size={112}
        align="center"
        baseDelay={3}
      />

      {scene.sublabel || scene.body?.[0] ? (
        <AppleSubtitle text={scene.sublabel || scene.body?.[0] || ""} inverted={inverted} delay={10} size={36} />
      ) : null}

      {scene.body && scene.body.length > 0 ? (
        <div
          style={{
            marginTop: 12,
            opacity: pillP,
            transform: `scale(${interpolate(pillP, [0, 1], [0.94, 1], CLAMP)})`,
          }}
        >
          <AppleGlassSurface
            inverted={inverted}
            highlighted
            accent={accent}
            borderRadius={999}
            padding="18px 36px"
            sweepDelay={16}
          >
            <span
              style={{
                fontFamily: fonts.mono,
                fontSize: 26,
                fontWeight: 600,
                color: surface.text,
                letterSpacing: "0.02em",
              }}
            >
              {scene.body[scene.body.length - 1]}
            </span>
          </AppleGlassSurface>
        </div>
      ) : null}
    </div>
  );
};

/** Dispatches any SceneSpec cleanly onto the 6 Apple Keynote templates. */
export const AppleSceneRenderer: React.FC<{ scene: SceneSpec; accent: AppleAccentTokens }> = ({ scene, accent }) => {
  if (scene.type === "apple_outro") {
    return <AppleOutroScene scene={scene} accent={accent} />;
  }
  if (scene.type === "apple_callout" || scene.type === "diagram" || scene.type === "list") {
    return <AppleCalloutScene scene={scene} accent={accent} />;
  }
  if (scene.type === "apple_stat" || scene.type === "big_number" || scene.type === "stat") {
    return <AppleStatScene scene={scene} accent={accent} />;
  }
  if (scene.type === "apple_compare" || scene.type === "split" || scene.type === "table") {
    return <AppleCompareScene scene={scene} accent={accent} />;
  }
  if (
    scene.type === "apple_mockup" ||
    scene.type === "code" ||
    scene.type === "terminal" ||
    scene.mockup ||
    scene.screenshot
  ) {
    return <AppleMockupScene scene={scene} accent={accent} />;
  }
  return <AppleHeroScene scene={scene} accent={accent} />;
};
