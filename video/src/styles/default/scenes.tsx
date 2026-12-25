import React from "react";
import {
  ArrowRight,
  Check,
  Code2,
  Cpu,
  Globe,
  Layers,
  Lock,
  Mic,
  Play,
  Search,
  Send,
  Sparkles,
  Star,
  Terminal,
  TriangleAlert,
  Video,
  Zap,
} from "lucide-react";
import { Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { SceneSpec } from "../../types";
import { PointerCursor, WritingPencil } from "./Cursor";
import { DEFAULT_COLORS, DEFAULT_FONTS, tactileSpring } from "./theme";

const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

function renderIcon(name: string | undefined, size = 34, color = "#FFFFFF") {
  const key = (name || "").toLowerCase().trim();
  const props = { size, color, strokeWidth: 2.2 };
  switch (key) {
    case "code":
    case "code2":
      return <Code2 {...props} />;
    case "cpu":
    case "chip":
      return <Cpu {...props} />;
    case "globe":
    case "web":
      return <Globe {...props} />;
    case "layers":
    case "modes":
      return <Layers {...props} />;
    case "lock":
    case "security":
      return <Lock {...props} />;
    case "mic":
    case "voice":
      return <Mic {...props} />;
    case "play":
    case "video":
      return <Video {...props} />;
    case "search":
    case "find":
      return <Search {...props} />;
    case "star":
      return <Star {...props} />;
    case "terminal":
      return <Terminal {...props} />;
    case "alert":
    case "warning":
      return <TriangleAlert {...props} />;
    case "zap":
    case "fast":
      return <Zap {...props} />;
    default:
      return <Sparkles {...props} />;
  }
}

/**
 * 1. default_phone_scroll — Scrolling minimal phone feed + orbiting icon badges + focus badge
 */
const PhoneScrollScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const phoneEnter = tactileSpring(frame, fps, 0, 170, 22);
  const scrollY = interpolate(frame, [6, Math.max(24, durationInFrames)], [0, -320], CLAMP);

  const items = scene.steps?.length
    ? scene.steps
    : scene.body?.length
      ? scene.body
      : ["Local Transcription", "Kokoro-82M Voice", "CC0 Sound Design", "6 Studio Modes"];

  const badgeIcons = scene.stepIcons?.length ? scene.stepIcons : ["mic", "code", "layers", "video"];

  return (
    <div style={{ width: "100%", height: "100%", position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
      {/* Orbiting minimalist monochrome/navy icon badges */}
      {badgeIcons.slice(0, 4).map((ic, idx) => {
        const pop = tactileSpring(frame, fps, 6 + idx * 7, 190, 20);
        const isLeft = idx % 2 === 0;
        const row = Math.floor(idx / 2);
        const x = isLeft ? 48 : 736;
        const y = 175 + row * 210 + Math.sin((frame + idx * 18) / 18) * 6;
        const bg = idx === 1 || idx === 2 ? DEFAULT_COLORS.navy : DEFAULT_COLORS.inkLight;
        return (
          <div
            key={idx}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: 112,
              height: 112,
              borderRadius: 28,
              backgroundColor: bg,
              boxShadow: DEFAULT_COLORS.shadowSoft,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transform: `scale(${pop})`,
              opacity: interpolate(pop, [0, 0.3], [0, 1], CLAMP),
              zIndex: 12,
            }}
          >
            {renderIcon(ic, 46, "#FFFFFF")}
          </div>
        );
      })}

      {/* Sleek minimalist smartphone frame */}
      <div
        style={{
          width: 450,
          height: 760,
          borderRadius: 56,
          backgroundColor: "#FFFFFF",
          border: "12px solid #111318",
          boxShadow: DEFAULT_COLORS.shadowHeavy,
          overflow: "hidden",
          position: "relative",
          transform: `translateY(${interpolate(phoneEnter, [0, 1], [34, 0], CLAMP)}px) scale(${interpolate(phoneEnter, [0, 1], [0.94, 1], CLAMP)})`,
        }}
      >
        {/* Top notch pill */}
        <div
          style={{
            position: "absolute",
            top: 16,
            left: "50%",
            transform: "translateX(-50%)",
            width: 118,
            height: 24,
            borderRadius: 99,
            backgroundColor: "#111318",
            zIndex: 10,
          }}
        />

        {/* Scrolling feed cards inside phone */}
        <div style={{ padding: "64px 24px 24px", transform: `translateY(${scrollY}px)` }}>
          {[...items, ...items].slice(0, 6).map((label, idx) => {
            const isNavy = idx % 2 === 1;
            return (
              <div
                key={idx}
                style={{
                  marginBottom: 22,
                  borderRadius: 24,
                  backgroundColor: isNavy ? DEFAULT_COLORS.navy : "#F3F4F6",
                  border: `1.5px solid ${isNavy ? "transparent" : DEFAULT_COLORS.borderLight}`,
                  padding: "26px 24px",
                  minHeight: 175,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div
                    style={{
                      width: 46,
                      height: 46,
                      borderRadius: 14,
                      backgroundColor: isNavy ? "rgba(255,255,255,0.16)" : "#111318",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Play size={22} color="#FFFFFF" fill="#FFFFFF" />
                  </div>
                  <span
                    style={{
                      fontFamily: DEFAULT_FONTS.mono,
                      fontSize: 18,
                      fontWeight: 600,
                      color: isNavy ? "rgba(255,255,255,0.75)" : DEFAULT_COLORS.mutedLight,
                    }}
                  >
                    0{idx + 1}
                  </span>
                </div>
                <div
                  style={{
                    fontFamily: DEFAULT_FONTS.sans,
                    fontSize: 28,
                    fontWeight: 700,
                    lineHeight: 1.2,
                    color: isNavy ? "#FFFFFF" : DEFAULT_COLORS.inkLight,
                  }}
                >
                  {label}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Floating dark-black foreground badge on lower-right edge of phone */}
      <div
        style={{
          position: "absolute",
          right: 172,
          bottom: 240,
          width: 120,
          height: 120,
          borderRadius: 30,
          backgroundColor: "#111318",
          border: "2px solid rgba(255,255,255,0.14)",
          boxShadow: DEFAULT_COLORS.shadowHeavy,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transform: `rotate(${interpolate(phoneEnter, [0, 1], [-12, -5], CLAMP)}deg) scale(${tactileSpring(frame, fps, 10, 190, 22)})`,
          zIndex: 20,
        }}
      >
        {renderIcon(scene.icon || "sparkles", 52, "#FFFFFF")}
      </div>
    </div>
  );
};

/**
 * 2. default_window_click — Minimal macOS window + segmented tab toggle + animated cursor click + link pill
 */
const WindowClickScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const winEnter = tactileSpring(frame, fps, 0, 180, 24);

  const tabA = scene.before?.[0] || "Chat";
  const tabB = scene.after?.[0] || "Code";
  const promptText = scene.body?.[0] || "What are we building?";
  const linkText = scene.command || scene.body?.[1] || "github.com/hatimbenayad/soctra";

  const clickTabFrame = Math.round(fps * 0.9);
  const pasteFrame = Math.round(fps * 1.55);
  const tabBActive = frame >= clickTabFrame;
  const linkVisible = frame >= pasteFrame;

  const cursorX = interpolate(
    frame,
    [4, clickTabFrame - 2, clickTabFrame + 6, pasteFrame - 2],
    [680, 540, 540, 620],
    CLAMP,
  );
  const cursorY = interpolate(
    frame,
    [4, clickTabFrame - 2, clickTabFrame + 6, pasteFrame - 2],
    [520, 255, 255, 495],
    CLAMP,
  );

  const linkPop = tactileSpring(frame, fps, pasteFrame, 210, 22);

  return (
    <div style={{ width: "100%", height: "100%", position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          width: 840,
          borderRadius: 32,
          backgroundColor: "#FFFFFF",
          border: `1.5px solid ${DEFAULT_COLORS.borderLight}`,
          boxShadow: DEFAULT_COLORS.shadowHeavy,
          overflow: "hidden",
          transform: `translateY(${interpolate(winEnter, [0, 1], [28, 0], CLAMP)}px) scale(${interpolate(winEnter, [0, 1], [0.95, 1], CLAMP)})`,
        }}
      >
        {/* macOS header bar */}
        <div
          style={{
            height: 60,
            padding: "0 26px",
            borderBottom: `1px solid ${DEFAULT_COLORS.borderLight}`,
            display: "flex",
            alignItems: "center",
            gap: 10,
            backgroundColor: "#F8FAFC",
          }}
        >
          <span style={{ width: 14, height: 14, borderRadius: "50%", backgroundColor: "#CBD5E1" }} />
          <span style={{ width: 14, height: 14, borderRadius: "50%", backgroundColor: "#CBD5E1" }} />
          <span style={{ width: 14, height: 14, borderRadius: "50%", backgroundColor: "#CBD5E1" }} />
          <span
            style={{
              marginLeft: 12,
              fontFamily: DEFAULT_FONTS.mono,
              fontSize: 20,
              fontWeight: 600,
              color: DEFAULT_COLORS.mutedLight,
            }}
          >
            {scene.badge || "Workspace"}
          </span>
        </div>

        {/* Body */}
        <div style={{ padding: "42px 44px 48px", display: "flex", flexDirection: "column", alignItems: "center" }}>
          {/* Segmented toggle */}
          <div
            style={{
              display: "flex",
              padding: 6,
              borderRadius: 99,
              backgroundColor: "#F1F5F9",
              border: `1px solid ${DEFAULT_COLORS.borderLight}`,
              marginBottom: 42,
            }}
          >
            {[tabA, tabB].map((tab, i) => {
              const active = i === 1 ? tabBActive : !tabBActive;
              return (
                <div
                  key={tab}
                  style={{
                    padding: "14px 44px",
                    borderRadius: 99,
                    backgroundColor: active ? "#FFFFFF" : "transparent",
                    boxShadow: active ? "0 4px 12px rgba(15,23,42,0.08)" : "none",
                    fontFamily: DEFAULT_FONTS.sans,
                    fontSize: 28,
                    fontWeight: 700,
                    color: active ? (i === 1 ? DEFAULT_COLORS.navy : DEFAULT_COLORS.inkLight) : DEFAULT_COLORS.mutedLight,
                  }}
                >
                  {tab}
                </div>
              );
            })}
          </div>

          {/* Prompt heading */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
              marginBottom: 34,
            }}
          >
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 14,
                backgroundColor: DEFAULT_COLORS.navy,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {renderIcon(scene.icon || "terminal", 24, "#FFFFFF")}
            </div>
            <span
              style={{
                fontFamily: DEFAULT_FONTS.serifItalic,
                fontStyle: "italic",
                fontSize: 48,
                color: DEFAULT_COLORS.inkLight,
              }}
            >
              {promptText}
            </span>
          </div>

          {/* Input box with pasted dark-blue pill */}
          <div
            style={{
              width: "100%",
              minHeight: 132,
              borderRadius: 22,
              border: `2px solid ${linkVisible ? DEFAULT_COLORS.navy : DEFAULT_COLORS.borderLight}`,
              backgroundColor: "#FAFAF9",
              padding: "24px 28px",
              display: "flex",
              alignItems: "center",
            }}
          >
            {linkVisible ? (
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 14,
                  padding: "18px 28px",
                  borderRadius: 16,
                  backgroundColor: DEFAULT_COLORS.navy,
                  color: "#FFFFFF",
                  fontFamily: DEFAULT_FONTS.mono,
                  fontSize: 26,
                  fontWeight: 600,
                  transform: `scale(${interpolate(linkPop, [0, 1], [0.9, 1], CLAMP)})`,
                  opacity: interpolate(linkPop, [0, 0.3], [0, 1], CLAMP),
                }}
              >
                <Globe size={24} color="#FFFFFF" />
                <span>{linkText}</span>
              </div>
            ) : (
              <span style={{ fontFamily: DEFAULT_FONTS.mono, fontSize: 28, color: "#94A3B8" }}>
                Describe a task or paste link...
              </span>
            )}
          </div>
        </div>
      </div>

      <PointerCursor x={cursorX} y={cursorY} clickFrame={clickTabFrame} />
    </div>
  );
};

/**
 * 3. default_cartridge — Tactile hardware cartridge dropping into dark reader dock + live progress bar
 */
const CartridgeScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const cardDrop = tactileSpring(frame, fps, 0, 160, 22);
  const insertFrame = Math.round(fps * 1.1);
  const insertY = interpolate(frame, [insertFrame, insertFrame + 16], [0, 140], CLAMP);
  const pct = Math.round(
    interpolate(frame, [insertFrame + 8, Math.max(insertFrame + 24, durationInFrames - 8)], [0, 100], CLAMP),
  );
  const badgePop = tactileSpring(frame, fps, 14, 210, 20);

  const moduleName = scene.body?.[0] || scene.title;
  const moduleTag = scene.badge || "LOCAL MODULE";

  return (
    <div style={{ width: "100%", height: "100%", position: "relative", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
      {/* Tactile Cartridge */}
      <div
        style={{
          width: 340,
          height: 390,
          borderRadius: 28,
          backgroundColor: DEFAULT_COLORS.navy,
          boxShadow: DEFAULT_COLORS.shadowHeavy,
          padding: "26px 26px 18px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          position: "relative",
          transform: `translateY(${interpolate(cardDrop, [0, 1], [-40, 0], CLAMP) + insertY}px)`,
          zIndex: 5,
        }}
      >
        {/* Top grip ridges */}
        <div style={{ display: "flex", justifyContent: "center", gap: 8 }}>
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} style={{ width: 10, height: 14, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.22)" }} />
          ))}
        </div>

        {/* Crisp white label sticker */}
        <div
          style={{
            backgroundColor: "#FFFFFF",
            borderRadius: 20,
            padding: "30px 22px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 14,
            textAlign: "center",
          }}
        >
          <div
            style={{
              width: 68,
              height: 68,
              borderRadius: 18,
              backgroundColor: "#F1F5F9",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {renderIcon(scene.icon || "cpu", 36, DEFAULT_COLORS.navy)}
          </div>
          <div style={{ fontFamily: DEFAULT_FONTS.sans, fontSize: 30, fontWeight: 800, color: DEFAULT_COLORS.inkLight }}>
            {moduleName}
          </div>
          <div style={{ fontFamily: DEFAULT_FONTS.mono, fontSize: 18, fontWeight: 600, color: DEFAULT_COLORS.mutedLight }}>
            {moduleTag}
          </div>
        </div>

        {/* Metallic connector pins */}
        <div style={{ display: "flex", justifyContent: "center", gap: 10 }}>
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} style={{ width: 14, height: 22, borderRadius: 3, backgroundColor: "#CBD5E1" }} />
          ))}
        </div>

        {/* Minimal badge chip */}
        {scene.prefix ? (
          <div
            style={{
              position: "absolute",
              top: 24,
              right: -46,
              padding: "14px 24px",
              borderRadius: 99,
              backgroundColor: "#111318",
              color: "#FFFFFF",
              fontFamily: DEFAULT_FONTS.mono,
              fontSize: 22,
              fontWeight: 700,
              boxShadow: DEFAULT_COLORS.shadowSoft,
              transform: `scale(${badgePop})`,
            }}
          >
            {scene.prefix}
          </div>
        ) : null}
      </div>

      {/* Dark Obsidian Reader Dock */}
      <div
        style={{
          width: 760,
          height: 220,
          marginTop: -24,
          borderRadius: 34,
          backgroundColor: "#111318",
          boxShadow: DEFAULT_COLORS.shadowHeavy,
          border: "2px solid rgba(255,255,255,0.10)",
          padding: "36px 40px",
          display: "flex",
          alignItems: "center",
          gap: 32,
          zIndex: 15,
        }}
      >
        <div
          style={{
            width: 118,
            height: 118,
            borderRadius: 26,
            backgroundColor: DEFAULT_COLORS.navy,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          {renderIcon("terminal", 52, "#FFFFFF")}
        </div>

        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontFamily: DEFAULT_FONTS.mono, fontSize: 30, fontWeight: 600, color: "#F8FAFC" }}>
              {frame >= insertFrame ? `Installing ${pct}%` : "Insert module_"}
            </span>
            <span
              style={{
                width: 14,
                height: 14,
                borderRadius: "50%",
                backgroundColor: pct >= 100 ? DEFAULT_COLORS.confirmGreen : DEFAULT_COLORS.navyOnDark,
              }}
            />
          </div>
          <div style={{ width: "100%", height: 14, borderRadius: 99, backgroundColor: "rgba(255,255,255,0.12)", overflow: "hidden" }}>
            <div
              style={{
                width: `${pct}%`,
                height: "100%",
                borderRadius: 99,
                backgroundColor: pct >= 100 ? DEFAULT_COLORS.confirmGreen : DEFAULT_COLORS.navyOnDark,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * 4. default_command_palette — Chat input typing `/command` + crisp autocomplete card
 */
const CommandPaletteScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cmd = scene.command || "/soctra";
  const desc = scene.body?.[0] || "Run local 9:16 video pipeline";
  const winEnter = tactileSpring(frame, fps, 0, 180, 24);
  const typedLen = Math.min(cmd.length, Math.max(0, Math.floor((frame - 10) / 2)));
  const typed = cmd.slice(0, typedLen);
  const cardPop = tactileSpring(frame, fps, 16, 195, 22);

  return (
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          width: 840,
          borderRadius: 32,
          backgroundColor: "#FFFFFF",
          border: `1.5px solid ${DEFAULT_COLORS.borderLight}`,
          boxShadow: DEFAULT_COLORS.shadowHeavy,
          overflow: "hidden",
          transform: `translateY(${interpolate(winEnter, [0, 1], [24, 0], CLAMP)}px)`,
        }}
      >
        <div
          style={{
            height: 56,
            padding: "0 24px",
            borderBottom: `1px solid ${DEFAULT_COLORS.borderLight}`,
            display: "flex",
            alignItems: "center",
            gap: 10,
            backgroundColor: "#F8FAFC",
          }}
        >
          <span style={{ width: 13, height: 13, borderRadius: "50%", backgroundColor: "#CBD5E1" }} />
          <span style={{ width: 13, height: 13, borderRadius: "50%", backgroundColor: "#CBD5E1" }} />
          <span style={{ width: 13, height: 13, borderRadius: "50%", backgroundColor: "#CBD5E1" }} />
          <span style={{ marginLeft: 10, fontFamily: DEFAULT_FONTS.mono, fontSize: 19, color: DEFAULT_COLORS.mutedLight }}>
            {scene.badge || "New session"}
          </span>
        </div>

        <div style={{ padding: "48px 40px 44px", display: "flex", flexDirection: "column", gap: 28 }}>
          {/* Autocomplete command card */}
          <div
            style={{
              borderRadius: 24,
              border: `2.5px solid ${DEFAULT_COLORS.navy}`,
              backgroundColor: "#F8FAFC",
              padding: "30px 32px",
              display: "flex",
              alignItems: "center",
              gap: 24,
              transform: `scale(${interpolate(cardPop, [0, 1], [0.94, 1], CLAMP)})`,
              opacity: interpolate(cardPop, [0, 0.3], [0, 1], CLAMP),
            }}
          >
            <div
              style={{
                width: 72,
                height: 72,
                borderRadius: 18,
                backgroundColor: DEFAULT_COLORS.navy,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              {renderIcon(scene.icon || "terminal", 36, "#FFFFFF")}
            </div>
            <div>
              <div style={{ fontFamily: DEFAULT_FONTS.mono, fontSize: 34, fontWeight: 700, color: DEFAULT_COLORS.inkLight }}>
                {cmd}
              </div>
              <div style={{ marginTop: 6, fontFamily: DEFAULT_FONTS.sans, fontSize: 25, color: DEFAULT_COLORS.mutedLight }}>
                {desc}
              </div>
            </div>
          </div>

          {/* Typing input bar */}
          <div
            style={{
              borderRadius: 20,
              border: `1.5px solid ${DEFAULT_COLORS.borderLight}`,
              backgroundColor: "#FAFAF9",
              padding: "26px 30px",
              fontFamily: DEFAULT_FONTS.mono,
              fontSize: 32,
              fontWeight: 600,
              color: DEFAULT_COLORS.navy,
            }}
          >
            {typed || "Type / for commands"}
            <span style={{ opacity: frame % 16 < 8 ? 1 : 0, color: DEFAULT_COLORS.inkLight }}>|</span>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * 5. default_url_extract — Command pill + mini browser card + 2 labeled insight cards
 */
const UrlExtractScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const p1 = tactileSpring(frame, fps, 0, 185, 24);
  const p2 = tactileSpring(frame, fps, 10, 185, 24);
  const p3 = tactileSpring(frame, fps, 20, 185, 24);

  const cmdText = scene.command || "/analyze github.com/hatimbenayad/soctra";
  const siteTitle = scene.body?.[0] || "100% Local AI Video Engine";
  const leftLabel = scene.before?.[0] || "WHAT IT DOES";
  const leftValue = scene.before?.[1] || "Transcribes, voices & renders 9:16";
  const rightLabel = scene.after?.[0] || "WHO IT HELPS";
  const rightValue = scene.after?.[1] || "Developers & solo creators";

  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 26 }}>
      {/* Top command pill */}
      <div
        style={{
          width: 840,
          borderRadius: 24,
          backgroundColor: "#FFFFFF",
          border: `1.5px solid ${DEFAULT_COLORS.borderLight}`,
          boxShadow: DEFAULT_COLORS.shadowSoft,
          padding: "24px 34px",
          fontFamily: DEFAULT_FONTS.mono,
          fontSize: 28,
          fontWeight: 600,
          color: DEFAULT_COLORS.navy,
          transform: `translateY(${interpolate(p1, [0, 1], [16, 0], CLAMP)}px)`,
          opacity: interpolate(p1, [0, 0.3], [0, 1], CLAMP),
        }}
      >
        {cmdText}
      </div>

      {/* Mini browser card */}
      <div
        style={{
          width: 840,
          borderRadius: 28,
          backgroundColor: "#FFFFFF",
          border: `1.5px solid ${DEFAULT_COLORS.borderLight}`,
          boxShadow: DEFAULT_COLORS.shadowSoft,
          overflow: "hidden",
          transform: `translateY(${interpolate(p2, [0, 1], [24, 0], CLAMP)}px)`,
          opacity: interpolate(p2, [0, 0.3], [0, 1], CLAMP),
        }}
      >
        <div style={{ height: 48, padding: "0 22px", backgroundColor: "#F8FAFC", borderBottom: `1px solid ${DEFAULT_COLORS.borderLight}`, display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ width: 11, height: 11, borderRadius: "50%", backgroundColor: "#CBD5E1" }} />
          <span style={{ width: 11, height: 11, borderRadius: "50%", backgroundColor: "#CBD5E1" }} />
          <span style={{ width: 11, height: 11, borderRadius: "50%", backgroundColor: "#CBD5E1" }} />
          <span style={{ marginLeft: 10, fontFamily: DEFAULT_FONTS.mono, fontSize: 18, color: DEFAULT_COLORS.mutedLight }}>
            {scene.badge || "soctra.dev"}
          </span>
        </div>
        <div style={{ padding: "34px 38px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 24 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: DEFAULT_FONTS.sans, fontSize: 38, fontWeight: 800, lineHeight: 1.15, color: DEFAULT_COLORS.inkLight }}>
              {siteTitle}
            </div>
          </div>
          {scene.imagePath ? (
            <Img src={staticFile(scene.imagePath)} style={{ width: 170, height: 170, objectFit: "contain", borderRadius: 20 }} />
          ) : (
            <div style={{ width: 150, height: 150, borderRadius: 24, backgroundColor: DEFAULT_COLORS.navy, display: "flex", alignItems: "center", justifyContent: "center" }}>
              {renderIcon(scene.icon || "globe", 64, "#FFFFFF")}
            </div>
          )}
        </div>
      </div>

      {/* 2-column insight cards */}
      <div style={{ width: 840, display: "flex", gap: 22 }}>
        {[
          { label: leftLabel, value: leftValue },
          { label: rightLabel, value: rightValue },
        ].map((card, i) => (
          <div
            key={i}
            style={{
              flex: 1,
              borderRadius: 24,
              backgroundColor: "#FFFFFF",
              border: `1.5px solid ${DEFAULT_COLORS.borderLight}`,
              boxShadow: DEFAULT_COLORS.shadowSoft,
              padding: "28px 30px",
              transform: `translateY(${interpolate(p3, [0, 1], [24, 0], CLAMP)}px)`,
              opacity: interpolate(p3, [0, 0.3], [0, 1], CLAMP),
            }}
          >
            <div style={{ fontFamily: DEFAULT_FONTS.mono, fontSize: 18, fontWeight: 700, letterSpacing: "0.08em", color: DEFAULT_COLORS.navy, marginBottom: 10 }}>
              {card.label}
            </div>
            <div style={{ fontFamily: DEFAULT_FONTS.sans, fontSize: 28, fontWeight: 700, lineHeight: 1.25, color: DEFAULT_COLORS.inkLight }}>
              {card.value}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/**
 * 6. default_grid_scan — 2x2 dashed slots -> dark cards -> sweeping dark-blue magnifying glass -> white reveal cards
 */
const GridScanScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const titles = scene.steps?.length
    ? scene.steps.slice(0, 4)
    : ["Transcribe", "Voiceover", "Sound Mix", "Render 9:16"];
  const quotes = scene.body?.length
    ? scene.body.slice(0, 4)
    : ["faster-whisper CPU", "Kokoro-82M 24kHz", "Wyzowl CC0 SFX", "Remotion + Blender"];

  const scanStart = Math.round(fps * 1.15);
  const magX = interpolate(frame, [scanStart, scanStart + 28], [160, 680], CLAMP);
  const magY = interpolate(frame, [scanStart, scanStart + 14, scanStart + 28], [260, 560, 420], CLAMP);
  const showMag = frame >= scanStart - 4;

  return (
    <div style={{ width: "100%", height: "100%", position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: 840, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
        {titles.map((t, idx) => {
          const cardPop = tactileSpring(frame, fps, 6 + idx * 6, 190, 22);
          const revealPop = tactileSpring(frame, fps, scanStart + 6 + idx * 5, 200, 22);
          const revealed = frame >= scanStart + 6 + idx * 5;
          return (
            <div
              key={idx}
              style={{
                height: 310,
                borderRadius: 28,
                border: "2px dashed rgba(15,23,42,0.18)",
                position: "relative",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {/* Dark card */}
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: 28,
                  backgroundColor: "#111318",
                  boxShadow: DEFAULT_COLORS.shadowSoft,
                  padding: "26px 24px",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  transform: `scale(${cardPop})`,
                  opacity: interpolate(cardPop, [0, 0.3], [0, 1], CLAMP),
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: DEFAULT_COLORS.navy, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    {renderIcon(scene.stepIcons?.[idx] || "layers", 22, "#FFFFFF")}
                  </div>
                  <span style={{ fontFamily: DEFAULT_FONTS.sans, fontSize: 28, fontWeight: 700, color: "#FFFFFF" }}>
                    {t}
                  </span>
                </div>

                {/* White insight card pops in after magnifying glass sweep */}
                {revealed ? (
                  <div
                    style={{
                      borderRadius: 18,
                      backgroundColor: "#FFFFFF",
                      padding: "20px 22px",
                      fontFamily: DEFAULT_FONTS.sans,
                      fontSize: 25,
                      fontWeight: 700,
                      lineHeight: 1.25,
                      color: DEFAULT_COLORS.inkLight,
                      transform: `translateY(${interpolate(revealPop, [0, 1], [16, 0], CLAMP)}px)`,
                      opacity: interpolate(revealPop, [0, 0.3], [0, 1], CLAMP),
                    }}
                  >
                    {quotes[idx] || t}
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <div style={{ height: 14, width: "80%", borderRadius: 99, backgroundColor: "rgba(255,255,255,0.12)" }} />
                    <div style={{ height: 14, width: "55%", borderRadius: 99, backgroundColor: "rgba(255,255,255,0.08)" }} />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Crisp dark-blue magnifying glass sweep */}
      {showMag ? (
        <div
          style={{
            position: "absolute",
            left: magX,
            top: magY,
            width: 112,
            height: 112,
            borderRadius: "50%",
            border: `7px solid ${DEFAULT_COLORS.navy}`,
            backgroundColor: "rgba(30, 58, 138, 0.10)",
            boxShadow: DEFAULT_COLORS.shadowSoft,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            pointerEvents: "none",
            zIndex: 30,
          }}
        >
          <Search size={42} color={DEFAULT_COLORS.navy} strokeWidth={2.6} />
        </div>
      ) : null}
    </div>
  );
};

/**
 * 7. default_profile_stack — Subject header + 3 stacked elevated callout cards
 */
const ProfileStackScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerEnter = tactileSpring(frame, fps, 0, 180, 24);
  const items = scene.callouts?.length
    ? scene.callouts.slice(0, 3)
    : (scene.body?.length ? scene.body : ["Zero monthly subscriptions", "Local Kokoro-82M voiceover", "Draft-first safety gate"]).slice(0, 3).map((d, i) => ({
        label: ["COST", "VOICE", "SAFETY"][i] || `POINT ${i + 1}`,
        detail: d,
      }));

  const iconPalette = [DEFAULT_COLORS.navy, "#111318", "#334155"];
  const icons = ["zap", "star", "lock"];

  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 22 }}>
      {/* Subject header row */}
      <div
        style={{
          width: 820,
          display: "flex",
          alignItems: "center",
          gap: 22,
          marginBottom: 8,
          transform: `translateY(${interpolate(headerEnter, [0, 1], [16, 0], CLAMP)}px)`,
          opacity: interpolate(headerEnter, [0, 0.3], [0, 1], CLAMP),
        }}
      >
        <div
          style={{
            width: 96,
            height: 96,
            borderRadius: "50%",
            backgroundColor: DEFAULT_COLORS.navy,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: DEFAULT_COLORS.shadowSoft,
          }}
        >
          {renderIcon(scene.icon || "layers", 44, "#FFFFFF")}
        </div>
        <div>
          <div style={{ fontFamily: DEFAULT_FONTS.sans, fontSize: 42, fontWeight: 800, color: scene.invert ? "#FFFFFF" : DEFAULT_COLORS.inkLight }}>
            {scene.badge || "Soctra Pipeline"}
          </div>
          <div style={{ fontFamily: DEFAULT_FONTS.mono, fontSize: 22, color: scene.invert ? DEFAULT_COLORS.mutedDark : DEFAULT_COLORS.mutedLight }}>
            {scene.quoteAuthor || "100% local · MIT licensed"}
          </div>
        </div>
      </div>

      {/* 3 stacked callout cards */}
      {items.map((item, idx) => {
        const pop = tactileSpring(frame, fps, 8 + idx * 10, 185, 22);
        return (
          <div
            key={idx}
            style={{
              width: 820,
              borderRadius: 26,
              backgroundColor: "#FFFFFF",
              border: `1.5px solid ${DEFAULT_COLORS.borderLight}`,
              boxShadow: DEFAULT_COLORS.shadowSoft,
              padding: "28px 30px",
              display: "flex",
              alignItems: "center",
              gap: 24,
              transform: `translateY(${interpolate(pop, [0, 1], [24, 0], CLAMP)}px)`,
              opacity: interpolate(pop, [0, 0.3], [0, 1], CLAMP),
            }}
          >
            <div
              style={{
                width: 72,
                height: 72,
                borderRadius: 20,
                backgroundColor: iconPalette[idx % iconPalette.length],
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              {renderIcon(icons[idx % icons.length], 34, "#FFFFFF")}
            </div>
            <div>
              <div style={{ fontFamily: DEFAULT_FONTS.mono, fontSize: 18, fontWeight: 700, letterSpacing: "0.08em", color: DEFAULT_COLORS.navy }}>
                {item.label}
              </div>
              <div style={{ marginTop: 4, fontFamily: DEFAULT_FONTS.sans, fontSize: 31, fontWeight: 700, lineHeight: 1.2, color: DEFAULT_COLORS.inkLight }}>
                {item.detail || item.label}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

/**
 * 8. default_message_compose — Stacked live pencil-typed message cards + crisp badge stamp (great on dark-navy flip!)
 */
const MessageComposeScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const lines = scene.body?.length
    ? scene.body.slice(0, 3)
    : [
        "Hook opens a verified curiosity loop.",
        "Kokoro-82M voices it locally on CPU.",
        "Motion QA checks every 0.5 seconds.",
      ];

  const stampFrame = Math.round(fps * 1.8);
  const stampPop = tactileSpring(frame, fps, stampFrame, 240, 20);
  const activeIdx = Math.min(lines.length - 1, Math.floor(frame / Math.max(12, Math.round(fps * 0.65))));

  return (
    <div style={{ width: "100%", height: "100%", position: "relative", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 22 }}>
      {lines.map((msg, idx) => {
        const startF = idx * Math.round(fps * 0.55);
        const pop = tactileSpring(frame, fps, startF, 185, 22);
        const chars = Math.min(msg.length, Math.max(0, Math.floor((frame - startF) * 1.4)));
        return (
          <div
            key={idx}
            style={{
              width: 820,
              minHeight: 152,
              borderRadius: 26,
              backgroundColor: "#FFFFFF",
              boxShadow: DEFAULT_COLORS.shadowHeavy,
              padding: "28px 34px",
              display: "flex",
              alignItems: "center",
              gap: 22,
              transform: `translateY(${interpolate(pop, [0, 1], [20, 0], CLAMP)}px)`,
              opacity: interpolate(pop, [0, 0.3], [0, 1], CLAMP),
            }}
          >
            <div
              style={{
                width: 66,
                height: 66,
                borderRadius: "50%",
                backgroundColor: idx % 2 === 0 ? DEFAULT_COLORS.navy : "#111318",
                color: "#FFFFFF",
                fontFamily: DEFAULT_FONTS.mono,
                fontSize: 24,
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              0{idx + 1}
            </div>
            <div style={{ fontFamily: DEFAULT_FONTS.sans, fontSize: 30, fontWeight: 700, lineHeight: 1.28, color: DEFAULT_COLORS.inkLight }}>
              {msg.slice(0, chars)}
            </div>
          </div>
        );
      })}

      {/* Animated writing pencil */}
      <WritingPencil x={690} y={190 + activeIdx * 174} active={frame < stampFrame} />

      {/* Minimalist dark-blue/white stamp badge */}
      {scene.badge && frame >= stampFrame ? (
        <div
          style={{
            position: "absolute",
            padding: "18px 40px",
            borderRadius: 18,
            backgroundColor: DEFAULT_COLORS.navy,
            border: "4px solid #FFFFFF",
            color: "#FFFFFF",
            fontFamily: DEFAULT_FONTS.sans,
            fontSize: 40,
            fontWeight: 800,
            boxShadow: DEFAULT_COLORS.shadowHeavy,
            transform: `scale(${interpolate(stampPop, [0, 1], [1.25, 1], CLAMP)})`,
            opacity: interpolate(stampPop, [0, 0.3], [0, 1], CLAMP),
            zIndex: 35,
          }}
        >
          {scene.badge}
        </div>
      ) : null}
    </div>
  );
};

/**
 * 9. default_copy_send — Interactive Copy -> ✓ Copied button flip + chat bubble send
 */
const CopySendScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const msg = scene.body?.[0] || "pip install -e .[dev,voice] && soctra publish --draft";
  const recipient = scene.badge || "Ready to ship";

  const copyClickFrame = Math.round(fps * 0.85);
  const sendClickFrame = Math.round(fps * 1.75);
  const isCopied = frame >= copyClickFrame;
  const isSent = frame >= sendClickFrame;

  const cursorX = interpolate(frame, [4, copyClickFrame, copyClickFrame + 8, sendClickFrame], [500, 720, 720, 755], CLAMP);
  const cursorY = interpolate(frame, [4, copyClickFrame, copyClickFrame + 8, sendClickFrame], [210, 325, 325, 645], CLAMP);
  const bubblePop = tactileSpring(frame, fps, sendClickFrame, 200, 22);

  return (
    <div style={{ width: "100%", height: "100%", position: "relative", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 30 }}>
      {/* Top card with Copy -> Copied button */}
      <div
        style={{
          width: 820,
          borderRadius: 28,
          backgroundColor: "#FFFFFF",
          border: `1.5px solid ${DEFAULT_COLORS.borderLight}`,
          boxShadow: DEFAULT_COLORS.shadowSoft,
          padding: "32px 36px",
          display: "flex",
          flexDirection: "column",
          gap: 24,
        }}
      >
        <div style={{ fontFamily: DEFAULT_FONTS.sans, fontSize: 31, fontWeight: 600, lineHeight: 1.35, color: DEFAULT_COLORS.inkLight }}>
          {msg}
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <div
            style={{
              padding: "14px 32px",
              borderRadius: 16,
              backgroundColor: isCopied ? DEFAULT_COLORS.confirmGreen : DEFAULT_COLORS.navy,
              color: "#FFFFFF",
              fontFamily: DEFAULT_FONTS.sans,
              fontSize: 26,
              fontWeight: 700,
              display: "inline-flex",
              alignItems: "center",
              gap: 10,
            }}
          >
            {isCopied ? <Check size={24} color="#FFFFFF" strokeWidth={2.8} /> : null}
            <span>{isCopied ? "Copied" : "Copy"}</span>
          </div>
        </div>
      </div>

      {/* Bottom chat send card */}
      <div
        style={{
          width: 820,
          borderRadius: 28,
          backgroundColor: "#FFFFFF",
          border: `1.5px solid ${DEFAULT_COLORS.borderLight}`,
          boxShadow: DEFAULT_COLORS.shadowSoft,
          padding: "28px 34px",
          display: "flex",
          flexDirection: "column",
          gap: 24,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 46, height: 46, borderRadius: "50%", backgroundColor: "#111318", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Send size={22} color="#FFFFFF" />
          </div>
          <span style={{ fontFamily: DEFAULT_FONTS.sans, fontSize: 28, fontWeight: 700, color: DEFAULT_COLORS.inkLight }}>
            {recipient}
          </span>
        </div>

        {isSent ? (
          <div
            style={{
              alignSelf: "flex-end",
              maxWidth: "86%",
              borderRadius: 22,
              backgroundColor: DEFAULT_COLORS.navy,
              color: "#FFFFFF",
              padding: "22px 28px",
              fontFamily: DEFAULT_FONTS.sans,
              fontSize: 26,
              fontWeight: 600,
              lineHeight: 1.3,
              transform: `scale(${interpolate(bubblePop, [0, 1], [0.92, 1], CLAMP)})`,
              opacity: interpolate(bubblePop, [0, 0.3], [0, 1], CLAMP),
            }}
          >
            {msg}
          </div>
        ) : null}

        <div
          style={{
            borderRadius: 99,
            backgroundColor: "#F3F4F6",
            padding: "14px 16px 14px 28px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <span style={{ fontFamily: DEFAULT_FONTS.sans, fontSize: 24, color: "#94A3B8" }}>
            {isSent ? "Sent" : "Paste & send..."}
          </span>
          <div
            style={{
              width: 54,
              height: 54,
              borderRadius: "50%",
              backgroundColor: DEFAULT_COLORS.navy,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ArrowRight size={26} color="#FFFFFF" />
          </div>
        </div>
      </div>

      <PointerCursor x={cursorX} y={cursorY} clickFrame={frame >= sendClickFrame - 2 ? sendClickFrame : copyClickFrame} />
    </div>
  );
};

/**
 * 10. default_cta_tiles — Clean repo/handle pill + bouncing black keycap letter tiles + dark-navy CTA card
 */
const CtaTilesScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const keyword = (scene.badge || "SOCTRA").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) || "SOCTRA";
  const handle = scene.quoteAuthor || "hatimbenayad/soctra";
  const urlText = scene.command || "github.com/hatimbenayad/soctra";
  const ctaHeadline = scene.body?.[0] || "Open-source under MIT";

  const clickFrame = Math.round(fps * 0.75);
  const starred = frame >= clickFrame;
  const cardPop = tactileSpring(frame, fps, 14, 185, 22);

  return (
    <div style={{ width: "100%", height: "100%", position: "relative", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 32 }}>
      {/* Repo / Follow pill */}
      <div
        style={{
          width: 800,
          borderRadius: 99,
          backgroundColor: "#FFFFFF",
          border: `1.5px solid ${DEFAULT_COLORS.borderLight}`,
          boxShadow: DEFAULT_COLORS.shadowSoft,
          padding: "18px 22px 18px 28px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ width: 64, height: 64, borderRadius: "50%", backgroundColor: "#111318", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Code2 size={30} color="#FFFFFF" />
          </div>
          <span style={{ fontFamily: DEFAULT_FONTS.mono, fontSize: 28, fontWeight: 700, color: DEFAULT_COLORS.inkLight }}>
            {handle}
          </span>
        </div>
        <div
          style={{
            padding: "14px 34px",
            borderRadius: 99,
            backgroundColor: starred ? "#111318" : DEFAULT_COLORS.navy,
            color: "#FFFFFF",
            fontFamily: DEFAULT_FONTS.sans,
            fontSize: 26,
            fontWeight: 700,
          }}
        >
          {starred ? "Starred ★" : "Star Repo"}
        </div>
      </div>

      {/* Tactile black keyboard letter tiles */}
      <div style={{ display: "flex", gap: 14, justifyContent: "center" }}>
        {keyword.split("").map((ch, idx) => {
          const p = tactileSpring(frame, fps, 6 + idx * 3, 210, 20);
          return (
            <div
              key={idx}
              style={{
                width: 96,
                height: 102,
                borderRadius: 20,
                backgroundColor: "#111318",
                borderBottom: "6px solid #020617",
                boxShadow: DEFAULT_COLORS.shadowSoft,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: DEFAULT_FONTS.sans,
                fontSize: 44,
                fontWeight: 800,
                color: "#FFFFFF",
                transform: `translateY(${interpolate(p, [0, 1], [28, 0], CLAMP)}px) scale(${interpolate(p, [0, 1], [0.85, 1], CLAMP)})`,
                opacity: interpolate(p, [0, 0.3], [0, 1], CLAMP),
              }}
            >
              {ch}
            </div>
          );
        })}
      </div>

      {/* Minimal dark-navy CTA card */}
      <div
        style={{
          width: 800,
          borderRadius: 30,
          backgroundColor: DEFAULT_COLORS.navy,
          boxShadow: DEFAULT_COLORS.shadowHeavy,
          padding: "36px 40px",
          display: "flex",
          flexDirection: "column",
          gap: 18,
          transform: `translateY(${interpolate(cardPop, [0, 1], [24, 0], CLAMP)}px)`,
          opacity: interpolate(cardPop, [0, 0.3], [0, 1], CLAMP),
        }}
      >
        <div style={{ fontFamily: DEFAULT_FONTS.sans, fontSize: 40, fontWeight: 800, color: "#FFFFFF" }}>
          {ctaHeadline}
        </div>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 12,
            padding: "16px 26px",
            borderRadius: 99,
            backgroundColor: "#FFFFFF",
            color: DEFAULT_COLORS.inkLight,
            fontFamily: DEFAULT_FONTS.mono,
            fontSize: 25,
            fontWeight: 700,
            alignSelf: "flex-start",
          }}
        >
          <Globe size={22} color={DEFAULT_COLORS.navy} />
          <span>{urlText}</span>
        </div>
      </div>

      <PointerCursor
        x={interpolate(frame, [4, clickFrame], [620, 760], CLAMP)}
        y={interpolate(frame, [4, clickFrame], [240, 128], CLAMP)}
        clickFrame={clickFrame}
      />
    </div>
  );
};

/**
 * Clean fallback for big_number / stat scenes in default mode
 */
const MinimalStatScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = tactileSpring(frame, fps, 2, 180, 24);
  const rawVal = scene.number ?? scene.stats?.[0]?.value ?? 0;
  const shownVal = Math.round(interpolate(frame, [4, 24], [0, Number(rawVal)], CLAMP));
  const prefix = scene.prefix ?? scene.stats?.[0]?.prefix ?? "";
  const suffix = scene.suffix ?? scene.stats?.[0]?.suffix ?? "";
  const label = scene.stats?.[0]?.label ?? scene.body?.[0] ?? scene.badge ?? "";

  return (
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          width: 800,
          borderRadius: 34,
          backgroundColor: "#FFFFFF",
          border: `1.5px solid ${DEFAULT_COLORS.borderLight}`,
          boxShadow: DEFAULT_COLORS.shadowHeavy,
          padding: "64px 48px",
          textAlign: "center",
          transform: `scale(${interpolate(pop, [0, 1], [0.92, 1], CLAMP)})`,
        }}
      >
        <div style={{ fontFamily: DEFAULT_FONTS.sans, fontSize: 164, fontWeight: 800, letterSpacing: "-0.04em", color: DEFAULT_COLORS.navy, lineHeight: 1 }}>
          {prefix}
          {shownVal}
          {suffix}
        </div>
        {label ? (
          <div style={{ marginTop: 22, fontFamily: DEFAULT_FONTS.mono, fontSize: 28, fontWeight: 600, color: DEFAULT_COLORS.mutedLight }}>
            {label}
          </div>
        ) : null}
      </div>
    </div>
  );
};

export const DefaultSceneRenderer: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  switch (scene.type) {
    case "default_phone_scroll":
      return <PhoneScrollScene scene={scene} />;
    case "default_window_click":
      return <WindowClickScene scene={scene} />;
    case "default_cartridge":
      return <CartridgeScene scene={scene} />;
    case "default_command_palette":
    case "terminal":
    case "code":
      return <CommandPaletteScene scene={scene} />;
    case "default_url_extract":
      return <UrlExtractScene scene={scene} />;
    case "default_grid_scan":
    case "diagram":
    case "icon_grid":
      return <GridScanScene scene={scene} />;
    case "default_profile_stack":
    case "list":
    case "table":
      return <ProfileStackScene scene={scene} />;
    case "default_message_compose":
    case "quote":
      return <MessageComposeScene scene={scene} />;
    case "default_copy_send":
      return <CopySendScene scene={scene} />;
    case "default_cta_tiles":
      return <CtaTilesScene scene={scene} />;
    case "big_number":
    case "stat":
      return <MinimalStatScene scene={scene} />;
    case "kinetic_text":
    case "popup":
    case "panel":
    default:
      return <ProfileStackScene scene={scene} />;
  }
};
