import React from "react";
import {
  AbsoluteFill,
  Audio,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadInstrumentSerif } from "@remotion/google-fonts/InstrumentSerif";
import { loadFont as loadJetBrainsMono } from "@remotion/google-fonts/JetBrainsMono";
import { loadFont as loadSpaceGrotesk } from "@remotion/google-fonts/SpaceGrotesk";
import { loadFont as loadCairo } from "@remotion/google-fonts/Cairo";
import { loadFont as loadNotoSansArabic } from "@remotion/google-fonts/NotoSansArabic";
import type {
  ExplainerProps,
  VoiceStudioSegment,
  VoiceStudioStyle,
  VoiceStudioWord,
} from "../../types";

const interFont = loadInter();
const instrumentSerifFont = loadInstrumentSerif();
const jetBrainsMonoFont = loadJetBrainsMono();
const spaceGroteskFont = loadSpaceGrotesk();
const cairoFont = loadCairo();
const notoSansArabicFont = loadNotoSansArabic();

const FONT_FAMILY_MAP: Record<string, string> = {
  Inter: interFont.fontFamily,
  "Instrument Serif": instrumentSerifFont.fontFamily,
  "JetBrains Mono": jetBrainsMonoFont.fontFamily,
  "Space Grotesk": spaceGroteskFont.fontFamily,
  Cairo: cairoFont.fontFamily,
  "Noto Sans Arabic": notoSansArabicFont.fontFamily,
};

function resolveFontFamily(style: VoiceStudioStyle, rtl: boolean): string {
  const requested = style.font_family || "Inter";
  if (FONT_FAMILY_MAP[requested]) {
    return FONT_FAMILY_MAP[requested];
  }
  if (rtl) {
    return cairoFont.fontFamily;
  }
  return requested;
}

function isRtlText(text: string): boolean {
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text);
}

function hexToRgba(hex: string, opacity: number): string {
  const clean = (hex || "#111318").replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const num = parseInt(full || "111318", 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, opacity))})`;
}

const ThemeBackground: React.FC<{ theme: string }> = ({ theme }) => {
  const frame = useCurrentFrame();
  const drift = Math.sin(frame / 90) * 18;

  if (theme === "dark_navy_grid") {
    return (
      <AbsoluteFill
        style={{
          backgroundColor: "#0B1220",
          backgroundImage:
            "linear-gradient(rgba(148,163,184,0.10) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.10) 1px, transparent 1px)",
          backgroundSize: "72px 72px",
          backgroundPosition: `${drift}px ${drift * 0.6}px`,
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "radial-gradient(circle at 50% 28%, rgba(30,58,138,0.35), rgba(11,18,32,0) 62%)",
          }}
        />
      </AbsoluteFill>
    );
  }

  if (theme === "dark_ide") {
    return (
      <AbsoluteFill style={{ backgroundColor: "#111318" }}>
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            bottom: 0,
            width: 110,
            backgroundColor: "#0F172A",
            borderRight: "1px solid rgba(148,163,184,0.15)",
          }}
        />
        <div style={{ position: "absolute", left: 150, top: 150, right: 120, bottom: 260, display: "flex", flexDirection: "column", gap: 34 }}>
          {Array.from({ length: 24 }).map((_, i) => (
            <div
              key={i}
              style={{
                width: `${34 + ((i * 19) % 52)}%`,
                height: 18,
                borderRadius: 6,
                backgroundColor: "rgba(51,65,85,0.42)",
                marginLeft: (i % 5) * 32,
              }}
            />
          ))}
        </div>
      </AbsoluteFill>
    );
  }

  if (theme === "editorial_desk") {
    return (
      <AbsoluteFill
        style={{
          backgroundColor: "#F5F1EA",
          backgroundImage:
            "linear-gradient(rgba(30,41,59,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(30,41,59,0.06) 1px, transparent 1px)",
          backgroundSize: "80px 80px",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 180,
            bottom: 260,
            left: 90,
            right: 90,
            backgroundColor: "#FAFAF9",
            border: "1px solid rgba(17,19,24,0.12)",
            boxShadow: "0 24px 60px rgba(17,19,24,0.08)",
          }}
        />
      </AbsoluteFill>
    );
  }

  // paper_grid default
  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#FAFAF9",
        backgroundImage:
          "linear-gradient(rgba(17,19,24,0.065) 1px, transparent 1px), linear-gradient(90deg, rgba(17,19,24,0.065) 1px, transparent 1px)",
        backgroundSize: "72px 72px",
        backgroundPosition: `${drift * 0.4}px ${drift * 0.4}px`,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 140,
          top: 0,
          bottom: 0,
          width: 2,
          backgroundColor: "rgba(200,70,70,0.16)",
        }}
      />
    </AbsoluteFill>
  );
};

const BackgroundRenderer: React.FC<{ config: ExplainerProps["voiceStudio"] }> = ({ config }) => {
  const bg = config?.background || {};
  const kind = bg.kind || "gradient";

  if (kind === "solid") {
    return <AbsoluteFill style={{ backgroundColor: bg.color || "#0F172A" }} />;
  }
  if (kind === "image" && bg.media_path) {
    return (
      <AbsoluteFill style={{ backgroundColor: "#0F172A" }}>
        <img
          src={staticFile(bg.media_path)}
          alt=""
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      </AbsoluteFill>
    );
  }
  if (kind === "video" && bg.media_path) {
    return (
      <AbsoluteFill style={{ backgroundColor: "#0F172A" }}>
        <OffthreadVideo
          muted
          src={staticFile(bg.media_path)}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      </AbsoluteFill>
    );
  }
  if (kind === "soctra_theme") {
    return <ThemeBackground theme={bg.soctra_theme || "paper_grid"} />;
  }

  // gradient (default)
  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(${bg.gradient_angle ?? 160}deg, ${bg.gradient_from || "#0F172A"} 0%, ${bg.gradient_to || "#1E3A8A"} 100%)`,
      }}
    />
  );
};

const CaptionItem: React.FC<{
  segment: VoiceStudioSegment;
  style: VoiceStudioStyle;
  rtl: boolean;
}> = ({ segment, style, rtl }) => {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame(); // local to Sequence (starts at seg.start)
  const absoluteNow = segment.start + frame / fps;

  const direction =
    style.direction === "rtl" ? true : style.direction === "ltr" ? false : rtl || isRtlText(segment.text);

  const position = style.position || "bottom";
  const posStyle: React.CSSProperties =
    position === "top"
      ? { top: 220, left: 72, right: 72 }
      : position === "center"
        ? { top: 0, bottom: 0, left: 72, right: 72 }
        : { bottom: 260, left: 72, right: 72 };

  const words: VoiceStudioWord[] =
    segment.words && segment.words.length
      ? segment.words
      : segment.text.split(/\s+/).filter(Boolean).map((t, i, arr) => {
          const step = Math.max(0.1, (segment.end - segment.start) / arr.length);
          return { text: t, start: segment.start + i * step, end: segment.start + (i + 1) * step };
        });

  const fontSize = style.font_size ?? 62;
  const fontWeight = style.font_weight ?? 800;
  const outlineWidth = style.outline_width ?? 4;
  const shadowDepth = style.shadow_depth ?? 2;
  const outlineColor = style.outline_color || "#111318";
  const baseColor = style.text_color || "#FFFFFF";
  const highlightColor = style.highlight_color || "#FACC15";
  const anim = style.animation || "highlight";
  const fontFamily = resolveFontFamily(style, direction);

  const textShadow = (() => {
    const parts: string[] = [];
    if (outlineWidth > 0) {
      parts.push(
        `0 0 ${outlineWidth}px ${outlineColor}`,
        `${outlineWidth}px ${outlineWidth}px 0px ${outlineColor}`,
        `${-outlineWidth}px ${outlineWidth}px 0px ${outlineColor}`,
        `${outlineWidth}px ${-outlineWidth}px 0px ${outlineColor}`,
        `${-outlineWidth}px ${-outlineWidth}px 0px ${outlineColor}`,
      );
    }
    if (shadowDepth > 0) {
      parts.push(`0px ${shadowDepth * 3}px ${shadowDepth * 4}px rgba(0,0,0,0.38)`);
    }
    return parts.length ? parts.join(", ") : "none";
  })();

  const fadeOpacity = anim === "fade" ? interpolate(frame, [0, 6], [0, 1], { extrapolateRight: "clamp" }) : 1;
  const segEntrance = spring({
    frame: Math.max(0, frame),
    fps,
    config: { damping: 12, stiffness: 180, mass: 0.8 },
  });

  return (
    <div
      style={{
        position: "absolute",
        ...posStyle,
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        pointerEvents: "none",
        opacity: fadeOpacity,
      }}
    >
      <div
        dir={direction ? "rtl" : "ltr"}
        style={{
          display: "block",
          textAlign: "center",
          direction: direction ? "rtl" : "ltr",
          unicodeBidi: "normal",
          fontFamily,
          fontSize: `${fontSize}px`,
          fontWeight,
          lineHeight: 1.24,
          maxWidth: "936px",
          padding: style.background_enabled ? "18px 30px" : "0px",
          borderRadius: style.background_enabled ? 22 : 0,
          backgroundColor: style.background_enabled
            ? hexToRgba(style.background_color || "#111318", style.background_opacity ?? 0.72)
            : "transparent",
          boxShadow:
            style.background_enabled && shadowDepth > 0
              ? `0 ${shadowDepth * 4}px ${shadowDepth * 8}px rgba(0,0,0,0.3)`
              : undefined,
          color: baseColor,
          textShadow: style.background_enabled
            ? shadowDepth > 0
              ? `0 ${shadowDepth}px ${shadowDepth * 2}px rgba(0,0,0,0.35)`
              : "none"
            : textShadow,
          wordBreak: "break-word",
        }}
      >
        {words.map((w, idx) => {
          const active = absoluteNow >= w.start && absoluteNow <= w.end;
          const spoken = anim === "karaoke" ? absoluteNow >= w.start : active;
          let scale = 1;
          let translateY = 0;

          if (active && !direction) {
            if (anim === "highlight" || anim === "pop") {
              scale = 1.1;
            } else if (anim === "bounce") {
              const bounceFrame = Math.max(0, (absoluteNow - w.start) * fps);
              const p = Math.min(bounceFrame, 14) / 14;
              scale = 1 + Math.sin(p * Math.PI) * 0.14;
              translateY = -Math.sin(p * Math.PI) * 14;
            } else {
              scale = 1.04;
            }
          }
          if (anim === "pop" && !direction) {
            scale *= 0.92 + segEntrance * 0.08;
          }

          return (
            <React.Fragment key={`${segment.id}-${idx}`}>
              {idx > 0 ? " " : null}
              <span
                style={
                  direction
                    ? {
                        color: spoken ? highlightColor : baseColor,
                        display: "inline",
                        fontSize:
                          active && (anim === "highlight" || anim === "pop" || anim === "bounce")
                            ? "1.06em"
                            : undefined,
                      }
                    : {
                        color: spoken ? highlightColor : baseColor,
                        display: "inline-block",
                        transform: `scale(${scale}) translateY(${translateY}px)`,
                        transformOrigin: "center bottom",
                      }
                }
              >
                {w.text}
              </span>
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

export const Mode8VoiceStudioVideo: React.FC<ExplainerProps> = (props) => {
  const config = props.voiceStudio || {};
  const segments = config.segments || [];
  const rtl = Boolean(config.rtl);
  const style = config.style || {};
  const audioFile = config.audioFile || props.audioFile;

  const { fps } = useVideoConfig();

  return (
    <AbsoluteFill style={{ backgroundColor: "#0F172A", overflow: "hidden" }}>
      {/* Background */}
      <BackgroundRenderer config={config} />

      {/* Original uploaded audio — never synthesized */}
      {audioFile ? <Audio src={staticFile(audioFile)} /> : null}

      {/* Caption segments */}
      {segments.map((seg) => {
        const from = Math.max(0, Math.round(seg.start * fps));
        const duration = Math.max(1, Math.round((seg.end - seg.start) * fps) + 2);
        return (
          <Sequence key={seg.id} from={from} durationInFrames={duration}>
            <CaptionItem segment={seg} style={style} rtl={rtl} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
