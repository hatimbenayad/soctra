import React from "react";
import { Img, interpolate, OffthreadVideo, useCurrentFrame, useVideoConfig } from "remotion";
import { CUSTOM_SCENE_REGISTRY } from "../../custom/registry";
import { ComposableMotionScene, computeFittedFontSize } from "../../motion";
import type { ResolvedAssetPayload, SceneSpec, WordTiming } from "../../types";
import { CodeBlock } from "./CodeBlock";
import { BrushPartBadge, StampSlam } from "./SketchAnnotations";
import { MotionBlurSwipe } from "./Stage";
import { CREATOR_CLAMP, creatorSpring, isVideoMedia, MODE7_COLORS, MODE7_FONTS, MODE7_LAYOUT, resolveMediaSrc } from "./theme";

const nowSeconds = (frame: number, fps: number): number => frame / fps;

const MediaCard: React.FC<{
  src?: string;
  width?: number;
  height?: number;
  placeholder?: string;
  style?: React.CSSProperties;
}> = ({ src, width = 820, height = 410, placeholder = "CLIP / MEME", style }) => {
  const resolved = resolveMediaSrc(src);
  return (
    <div
      style={{
        width,
        height,
        borderRadius: 20,
        overflow: "hidden",
        backgroundColor: "#16181B",
        border: `3px solid ${MODE7_COLORS.ink}`,
        boxShadow: "0 26px 54px rgba(15, 23, 42, 0.28)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        ...style,
      }}
    >
      {resolved ? (
        isVideoMedia(src) ? (
          <OffthreadVideo muted src={resolved} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <Img src={resolved} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        )
      ) : (
        <div style={{ textAlign: "center", color: MODE7_COLORS.white }}>
          <div style={{ fontSize: 84, lineHeight: 1 }}>🎬</div>
          <div
            style={{
              marginTop: 14,
              fontFamily: MODE7_FONTS.sans,
              fontWeight: 900,
              letterSpacing: "0.12em",
              fontSize: 28,
              opacity: 0.8,
            }}
          >
            {placeholder}
          </div>
        </div>
      )}
    </div>
  );
};

/** 1. creator_meme_hook — shadow media card, rubber stamp, progressive italic serif hook. */
const CreatorMemeHook: React.FC<{ scene: SceneSpec; words: WordTiming[] }> = ({ scene, words }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const now = frame / fps;
  const globalNow = scene.start + now;
  const hookWords = (scene.title || "").trim().split(/\s+/).filter(Boolean);
  const spoken = words.filter((w) => w.start >= scene.start - 0.05 && w.end <= scene.end + 0.3);
  const revealCount = spoken.length
    ? spoken.filter((w) => w.start <= globalNow).length
    : Math.min(hookWords.length, Math.floor(now * 3.2) + 1);
  const cardScale = interpolate(creatorSpring(frame, fps, 0, 190, 20), [0, 1], [0.92, 1], CREATOR_CLAMP);

  return (
    <div
      style={{
        position: "absolute",
        top: MODE7_LAYOUT.topBand.top,
        left: MODE7_LAYOUT.topBand.left,
        width: MODE7_LAYOUT.topBand.width,
        height: MODE7_LAYOUT.topBand.height,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 30,
      }}
    >
      <MotionBlurSwipe>
        <div style={{ position: "relative", transform: `scale(${cardScale})` }}>
          <MediaCard src={scene.mediaPath || scene.imagePath} placeholder={scene.badge || "MEME / REACTION"} />
          {scene.stampText ? (
            <div style={{ position: "absolute", right: 16, bottom: 14 }}>
              <StampSlam text={scene.stampText} />
            </div>
          ) : null}
        </div>
      </MotionBlurSwipe>
      <div
        style={{
          width: "100%",
          minHeight: 230,
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          alignContent: "flex-start",
          gap: "6px 18px",
          textAlign: "center",
          fontFamily: MODE7_FONTS.serifItalic,
          fontStyle: "italic",
          fontSize: 74,
          lineHeight: 1.08,
          color: MODE7_COLORS.ink,
        }}
      >
        {hookWords.map((w, i) => (
          <span
            key={`${i}-${w}`}
            style={{
              color: i < revealCount ? MODE7_COLORS.ink : "rgba(17,19,24,0.24)",
              opacity: i < revealCount ? 1 : 0.65,
            }}
          >
            {w}
          </span>
        ))}
      </div>
    </div>
  );
};

/** 2. creator_title_bumper — editorial mixed serif title + 2.5D puzzle parallax + part badge. */
const CreatorTitleBumper: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const drift = Math.sin(frame / (fps * 1.6)) * 18;
  const rise = creatorSpring(frame, fps, 0, 190, 18);
  const propScale = interpolate(creatorSpring(frame, fps, 6, 180, 22), [0, 1], [0.82, 1], CREATOR_CLAMP);
  const propSrc = resolveMediaSrc(scene.imagePath);

  return (
    <div
      style={{
        position: "absolute",
        top: MODE7_LAYOUT.topBand.top,
        left: MODE7_LAYOUT.topBand.left,
        width: MODE7_LAYOUT.topBand.width,
        height: MODE7_LAYOUT.topBand.height,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 22,
      }}
    >
      {/* Blurred 2.5D geometric puzzle-piece parallax */}
      <svg
        width={MODE7_LAYOUT.topBand.width}
        height={MODE7_LAYOUT.topBand.height}
        viewBox="0 0 952 790"
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <g transform={`translate(${drift} ${-drift * 0.5})`} opacity={0.22} filter="blur(6px)">
          <path
            d="M 70 90 h 110 a 34 34 0 1 1 34 34 h 70 v 130 a 34 34 0 1 0 -34 34 v 80 H 70 Z"
            fill={MODE7_COLORS.blueBrush}
          />
          <path
            d="M 680 480 h 190 v 150 a 34 34 0 1 1 34 34 h 30 v 90 H 680 a 34 34 0 1 0 -34 -34 V 514 a 34 34 0 1 1 34 -34 Z"
            fill="#111318"
          />
        </g>
        <g transform={`translate(${-drift * 0.7} ${drift * 0.4})`} opacity={0.13}>
          <circle cx="820" cy="150" r="96" fill="none" stroke={MODE7_COLORS.blueBrush} strokeWidth="14" />
          <rect x="90" y="600" width="190" height="120" rx="28" fill="none" stroke="#111318" strokeWidth="12" />
        </g>
      </svg>

      {scene.partBadge || scene.badge ? (
        <BrushPartBadge text={scene.partBadge || scene.badge || ""} delaySec={0.05} />
      ) : null}

      <div
        style={{
          transform: `translateY(${interpolate(rise, [0, 1], [34, 0], CREATOR_CLAMP)}px)`,
          textAlign: "center",
          zIndex: 2,
        }}
      >
        <div
          style={{
            fontFamily: MODE7_FONTS.serif,
            fontWeight: 700,
            fontSize: computeFittedFontSize(scene.title, 1280, MODE7_FONTS.serif, "700", 68, 114),
            lineHeight: 0.98,
            letterSpacing: "-0.03em",
            color: MODE7_COLORS.ink,
          }}
        >
          {scene.title}
        </div>
        {scene.sublabel ? (
          <div
            style={{
              marginTop: 12,
              fontFamily: MODE7_FONTS.serifItalic,
              fontStyle: "italic",
              fontSize: 98,
              lineHeight: 1,
              color: MODE7_COLORS.white,
              WebkitTextStroke: `3px ${MODE7_COLORS.ink}`,
              paintOrder: "stroke fill",
              textShadow: "0 10px 18px rgba(15,23,42,0.16)",
            }}
          >
            {scene.sublabel}
          </div>
        ) : null}
      </div>

      {propSrc ? (
        <div
          style={{
            marginTop: 18,
            width: 260,
            height: 260,
            transform: `scale(${propScale}) rotate(${Math.sin(frame / (fps * 1.8)) * 3}deg)`,
            filter: "drop-shadow(0 20px 30px rgba(15,23,42,0.24))",
            zIndex: 2,
          }}
        >
          <Img src={propSrc} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        </div>
      ) : null}
    </div>
  );
};

/** 3. creator_ui_zoom — 3D tilted dark docs/feature card list or screenshot with focus zoom. */
const CreatorUiZoom: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const now = frame / fps;
  const steps = scene.steps ?? [];
  const body = scene.body ?? [];
  const items = steps.length ? steps : body.length ? body : [scene.title];
  const focus = Math.min(items.length - 1, Math.floor(Math.max(0, now) / 1.45));
  const focusP = interpolate(frame, [0, 14], [0, 1], CREATOR_CLAMP);
  const tiltY = Math.sin(frame / (fps * 1.2)) * 5;
  const tiltX = Math.cos(frame / (fps * 1.5)) * 3;
  const shotSrc = resolveMediaSrc(scene.imagePath);

  if (shotSrc && !steps.length) {
    return (
      <div
        style={{
          position: "absolute",
          top: MODE7_LAYOUT.topBand.top,
          left: MODE7_LAYOUT.topBand.left,
          width: MODE7_LAYOUT.topBand.width,
          height: MODE7_LAYOUT.topBand.height,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          perspective: 1100,
        }}
      >
        <div
          style={{
            width: 900,
            borderRadius: 20,
            overflow: "hidden",
            border: `2px solid ${MODE7_COLORS.ideBorder}`,
            boxShadow: "0 30px 70px rgba(0,0,0,0.6)",
            transform: `rotateY(${tiltY}deg) rotateX(${tiltX}deg) scale(${interpolate(focusP, [0, 1], [0.94, 1.04], CREATOR_CLAMP)})`,
          }}
        >
          <Img src={shotSrc} style={{ width: "100%", display: "block" }} />
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        position: "absolute",
        top: MODE7_LAYOUT.topBand.top,
        left: MODE7_LAYOUT.topBand.left,
        width: MODE7_LAYOUT.topBand.width,
        height: MODE7_LAYOUT.topBand.height,
        display: "flex",
        flexDirection: "column",
        gap: 18,
        perspective: 1100,
      }}
    >
      <div style={{ fontFamily: MODE7_FONTS.sans, fontWeight: 800, fontSize: 32, color: MODE7_COLORS.white }}>
        {scene.title}
      </div>
      {items.slice(0, 6).map((item, i) => {
        const isFocus = i === focus;
        const cardSpring = creatorSpring(frame, fps, i * 5, 190, 20);
        const scaleVal = (isFocus ? 1.04 : 0.97) * interpolate(cardSpring, [0, 1], [0.94, 1], CREATOR_CLAMP);
        return (
          <div
            key={`${i}-${item}`}
            style={{
              backgroundColor: MODE7_COLORS.ideSurface,
              border: `2px solid ${isFocus ? MODE7_COLORS.blueBrush : MODE7_COLORS.ideBorder}`,
              borderRadius: 18,
              padding: "22px 28px",
              display: "flex",
              alignItems: "center",
              gap: 20,
              boxShadow: isFocus ? "0 18px 44px rgba(59,130,246,0.25)" : "0 8px 20px rgba(0,0,0,0.28)",
              transform: `rotateY(${tiltY * (isFocus ? 1.6 : 0.6)}deg) rotateX(${tiltX}deg) scale(${scaleVal.toFixed(4)})`,
              filter: isFocus ? "none" : "blur(1.4px)",
              opacity: isFocus ? 1 : 0.58,
              zIndex: isFocus ? 3 : 1,
            }}
          >
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: 12,
                backgroundColor: isFocus ? MODE7_COLORS.blueBrush : "rgba(255,255,255,0.08)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: MODE7_COLORS.white,
                fontWeight: 900,
                fontSize: 24,
                fontFamily: MODE7_FONTS.sans,
                flexShrink: 0,
              }}
            >
              {i + 1}
            </div>
            <div style={{ color: MODE7_COLORS.ideText, fontFamily: MODE7_FONTS.sans, fontWeight: 700, fontSize: 29 }}>
              {item}
            </div>
          </div>
        );
      })}
      {scene.sublabel ? (
        <div style={{ color: MODE7_COLORS.ideMuted, fontFamily: MODE7_FONTS.mono, fontSize: 20, marginTop: 6 }}>
          {scene.sublabel}
        </div>
      ) : null}
    </div>
  );
};

/** 4. creator_code_walkthrough — dark IDE code block with white hand-drawn markup. */
const CreatorCodeWalkthrough: React.FC<{ scene: SceneSpec }> = ({ scene }) => (
  <div
    style={{
      position: "absolute",
      top: MODE7_LAYOUT.topBand.top,
      left: MODE7_LAYOUT.topBand.left,
      width: MODE7_LAYOUT.topBand.width,
      height: MODE7_LAYOUT.topBand.height,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "flex-start",
      gap: 20,
    }}
  >
    <CodeBlock
      code={scene.code}
      language={scene.language}
      badge={scene.badge}
      highlightLines={scene.highlightLines}
      insertLines={scene.insertLines}
      codeAnnotations={scene.codeAnnotations}
      width={920}
      height={700}
      fontSize={25}
      lineHeight={44}
    />
    {scene.sublabel ? (
      <div
        style={{
          alignSelf: "flex-start",
          color: MODE7_COLORS.ideMuted,
          fontFamily: MODE7_FONTS.mono,
          fontSize: 22,
        }}
      >
        {scene.sublabel}
      </div>
    ) : null}
  </div>
);

const FILE_COLORS = ["#E5C07B", "#61AFEF", "#98C379", "#C678DD", "#56B6C2", "#E06C75"];

/** 5. creator_file_tree — dark IDE Explorer file tree or problem checklist card. */
const CreatorFileTree: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const steps = scene.steps ?? [];
  const body = scene.body ?? [];
  const reactionSrc = resolveMediaSrc(scene.mediaPath || scene.imagePath);

  if (!steps.length) {
    return (
      <div
        style={{
          position: "absolute",
          top: MODE7_LAYOUT.topBand.top,
          left: MODE7_LAYOUT.topBand.left,
          width: MODE7_LAYOUT.topBand.width,
          height: MODE7_LAYOUT.topBand.height,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 24,
        }}
      >
        {reactionSrc ? <MediaCard src={scene.mediaPath || scene.imagePath} width={760} height={300} placeholder="REACTION" /> : null}
        <div
          style={{
            width: 860,
            backgroundColor: MODE7_COLORS.ideSurface,
            border: `2px solid ${MODE7_COLORS.ideBorder}`,
            borderRadius: 18,
            padding: "28px 34px",
            boxShadow: "0 24px 50px rgba(0,0,0,0.45)",
          }}
        >
          <div style={{ color: MODE7_COLORS.white, fontFamily: MODE7_FONTS.sans, fontWeight: 800, fontSize: 34, marginBottom: 20 }}>
            {scene.title}
          </div>
          {body.map((item, i) => {
            const ok = /^(\+|\✓|fixed|done|yes)/i.test(item);
            const p = creatorSpring(frame, fps, 6 + i * 10, 190, 22);
            return (
              <div
                key={`${i}-${item}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 18,
                  padding: "14px 0",
                  borderTop: `1px solid ${MODE7_COLORS.ideBorder}`,
                  opacity: interpolate(p, [0, 1], [0, 1], CREATOR_CLAMP),
                  transform: `translateX(${interpolate(p, [0, 1], [-20, 0], CREATOR_CLAMP)}px)`,
                }}
              >
                <span style={{ fontSize: 32 }}>{ok ? "✓" : "❌"}</span>
                <span style={{ color: ok ? "#6EE7B7" : "#FCA5A5", fontFamily: MODE7_FONTS.sans, fontWeight: 700, fontSize: 28 }}>
                  {item.replace(/^[+✓❌\-\s]+/, "")}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        position: "absolute",
        top: MODE7_LAYOUT.topBand.top,
        left: MODE7_LAYOUT.topBand.left,
        width: MODE7_LAYOUT.topBand.width,
        height: MODE7_LAYOUT.topBand.height,
        backgroundColor: MODE7_COLORS.ideSurface,
        border: `2px solid ${MODE7_COLORS.ideBorder}`,
        borderRadius: 18,
        padding: "24px 28px",
        boxShadow: "0 26px 60px rgba(0,0,0,0.5)",
      }}
    >
      <div style={{ color: MODE7_COLORS.ideMuted, fontFamily: MODE7_FONTS.mono, fontSize: 20, letterSpacing: "0.12em", marginBottom: 22 }}>
        EXPLORER
      </div>
      <div style={{ color: MODE7_COLORS.white, fontFamily: MODE7_FONTS.mono, fontWeight: 700, fontSize: 30, marginBottom: 20 }}>
        ▾ {scene.title}
      </div>
      {steps.slice(0, 8).map((file, i) => {
        const p = creatorSpring(frame, fps, i * 6, 190, 22);
        return (
          <div
            key={`${i}-${file}`}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
              padding: "13px 14px 13px 30px",
              borderRadius: 8,
              backgroundColor: i === Math.floor(Math.max(0, nowSeconds(frame, fps) - 0.8) / 1.2) % steps.length ? "rgba(59,130,246,0.14)" : "transparent",
              opacity: interpolate(p, [0, 1], [0, 1], CREATOR_CLAMP),
              transform: `translateX(${interpolate(p, [0, 1], [-24, 0], CREATOR_CLAMP)}px)`,
            }}
          >
            <span style={{ color: FILE_COLORS[i % FILE_COLORS.length], fontSize: 24 }}>◆</span>
            <span style={{ color: MODE7_COLORS.ideText, fontFamily: MODE7_FONTS.mono, fontSize: 25 }}>{file}</span>
          </div>
        );
      })}
      {scene.sublabel ? (
        <div style={{ marginTop: 18, color: MODE7_COLORS.ideMuted, fontFamily: MODE7_FONTS.mono, fontSize: 21 }}>
          {scene.sublabel}
        </div>
      ) : null}
    </div>
  );
};

/** 6. creator_split_reaction — top reaction media, bottom blurred scrolling code, delayed pop-over. */
const CreatorSplitReaction: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = creatorSpring(frame, fps, Math.round(1.1 * fps), 180, 24);
  const popSrc = resolveMediaSrc(scene.screenshot || (scene.mediaPath ? scene.imagePath : undefined));

  return (
    <div
      style={{
        position: "absolute",
        top: MODE7_LAYOUT.topBand.top,
        left: MODE7_LAYOUT.topBand.left,
        width: MODE7_LAYOUT.topBand.width,
        height: MODE7_LAYOUT.topBand.height,
        display: "flex",
        flexDirection: "column",
        gap: 18,
      }}
    >
      <MediaCard src={scene.mediaPath || scene.imagePath} width={920} height={325} placeholder={scene.badge || "REACTION"} />
      <div style={{ position: "relative", flex: 1 }}>
        <CodeBlock
          code={scene.code}
          language={scene.language}
          highlightLines={scene.highlightLines}
          width={920}
          height={420}
          fontSize={21}
          lineHeight={36}
          dimUnfocused
        />
        {popSrc || scene.badge ? (
          <div
            style={{
              position: "absolute",
              right: 24,
              bottom: 16,
              transform: `scale(${interpolate(pop, [0, 1], [0.7, 1], CREATOR_CLAMP)}) rotate(-3deg)`,
              opacity: interpolate(pop, [0, 0.5], [0, 1], CREATOR_CLAMP),
              backgroundColor: "#FFFFFF",
              border: `3px solid ${MODE7_COLORS.ink}`,
              borderRadius: 14,
              padding: popSrc ? 8 : "14px 22px",
              boxShadow: "0 18px 36px rgba(0,0,0,0.45)",
              zIndex: 5,
            }}
          >
            {popSrc ? (
              <Img src={popSrc} style={{ width: 250, height: 160, objectFit: "cover", borderRadius: 8, display: "block" }} />
            ) : (
              <span style={{ color: MODE7_COLORS.crimson, fontFamily: MODE7_FONTS.sans, fontWeight: 900, fontSize: 28 }}>
                {scene.badge}
              </span>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
};

/** 7. creator_outro_cta — light graph-paper italic serif CTA + blue brush part badge. */
const CreatorOutroCta: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = creatorSpring(frame, fps, 0, 190, 18);
  const body = scene.body ?? [];
  return (
    <div
      style={{
        position: "absolute",
        top: MODE7_LAYOUT.topBand.top,
        left: MODE7_LAYOUT.topBand.left,
        width: MODE7_LAYOUT.topBand.width,
        height: MODE7_LAYOUT.topBand.height,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 34,
        transform: `translateY(${interpolate(p, [0, 1], [30, 0], CREATOR_CLAMP)}px)`,
      }}
    >
      {scene.partBadge || scene.badge ? <BrushPartBadge text={scene.partBadge || scene.badge || ""} delaySec={0.1} /> : null}
      <div
        style={{
          fontFamily: MODE7_FONTS.serifItalic,
          fontStyle: "italic",
          fontSize: 128,
          lineHeight: 1.02,
          textAlign: "center",
          color: MODE7_COLORS.ink,
        }}
      >
        {scene.title}
      </div>
      {scene.sublabel ? (
        <div
          style={{
            fontFamily: MODE7_FONTS.sans,
            fontWeight: 800,
            fontSize: 40,
            color: MODE7_COLORS.inkMuted,
            textAlign: "center",
          }}
        >
          {scene.sublabel}
        </div>
      ) : null}
      {body.length ? (
        <div style={{ display: "flex", gap: 18, flexWrap: "wrap", justifyContent: "center" }}>
          {body.map((b, i) => (
            <span
              key={`${i}-${b}`}
              style={{
                backgroundColor: MODE7_COLORS.ink,
                color: MODE7_COLORS.white,
                borderRadius: 999,
                padding: "12px 26px",
                fontFamily: MODE7_FONTS.sans,
                fontWeight: 700,
                fontSize: 26,
              }}
            >
              {b}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
};

export const CreatorSceneRenderer: React.FC<{
  scene: SceneSpec;
  words: WordTiming[];
  resolvedAssets?: Record<string, ResolvedAssetPayload>;
  audioEnvelope?: number[];
}> = ({ scene, words, resolvedAssets, audioEnvelope }) => {
  if (scene.type === "custom_motion") {
    const CustomComp = scene.customId ? CUSTOM_SCENE_REGISTRY[scene.customId] : undefined;
    if (CustomComp) {
      return (
        <div
          style={{
            position: "absolute",
            top: MODE7_LAYOUT.topBand.top,
            left: MODE7_LAYOUT.topBand.left,
            width: MODE7_LAYOUT.topBand.width,
            height: MODE7_LAYOUT.topBand.height,
          }}
        >
          <CustomComp scene={scene} resolvedAssets={resolvedAssets} audioEnvelope={audioEnvelope} />
        </div>
      );
    }
    const dark = Boolean(scene.invert);
    return (
      <div
        style={{
          position: "absolute",
          top: MODE7_LAYOUT.topBand.top,
          left: MODE7_LAYOUT.topBand.left,
          width: MODE7_LAYOUT.topBand.width,
          height: MODE7_LAYOUT.topBand.height,
        }}
      >
        <ComposableMotionScene
          scene={scene}
          resolvedAssets={resolvedAssets}
          audioEnvelope={audioEnvelope}
          stageW={MODE7_LAYOUT.topBand.width}
          stageH={MODE7_LAYOUT.topBand.height}
          palette={{
            bg: dark ? MODE7_COLORS.ide : MODE7_COLORS.paper,
            surface: dark ? MODE7_COLORS.ideSurface : "#FFFFFF",
            ink: dark ? MODE7_COLORS.white : MODE7_COLORS.ink,
            muted: dark ? MODE7_COLORS.ideMuted : MODE7_COLORS.inkMuted,
            accent: MODE7_COLORS.blueBrush,
            accentInk: "#FFFFFF",
            border: dark ? MODE7_COLORS.ideBorder : "rgba(15,23,42,0.12)",
            sansFont: MODE7_FONTS.sans,
            serifFont: MODE7_FONTS.serifItalic,
            monoFont: MODE7_FONTS.mono,
          }}
        />
      </div>
    );
  }
  switch (scene.type) {
    case "creator_meme_hook":
      return <CreatorMemeHook scene={scene} words={words} />;
    case "creator_title_bumper":
      return <CreatorTitleBumper scene={scene} />;
    case "creator_ui_zoom":
      return <CreatorUiZoom scene={scene} />;
    case "creator_code_walkthrough":
      return <CreatorCodeWalkthrough scene={scene} />;
    case "creator_file_tree":
      return <CreatorFileTree scene={scene} />;
    case "creator_split_reaction":
      return <CreatorSplitReaction scene={scene} />;
    case "creator_outro_cta":
      return <CreatorOutroCta scene={scene} />;
    default:
      return <CreatorTitleBumper scene={scene} />;
  }
};
