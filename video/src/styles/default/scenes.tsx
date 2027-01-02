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
import { ResolvedAssetIcon } from "../../components/ResolvedAssetIcon";
import { CUSTOM_SCENE_REGISTRY } from "../../custom/registry";
import {
  ComposableMotionScene,
  EASE_IN_OUT_CUBIC,
  EASE_OUT_CUBIC,
  EASE_OUT_EXPO,
  pressScaleForTarget,
  sampleCursorWaypoints,
  SPRING_CARD,
  SPRING_CHIP,
  SPRING_HEAVY,
  SPRING_SLAM,
  SPRING_SNAPPY,
  springWithPreset,
  steppedProgress,
  typedTextAtFrame,
} from "../../motion";
import type { ResolvedAssetPayload, SceneSpec } from "../../types";
import { PointerCursor, WritingPencil } from "./Cursor";
import { DEFAULT_COLORS, DEFAULT_FONTS } from "./theme";

const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

function renderSceneIcon(
  scene: SceneSpec,
  fallbackIcon: string,
  size: number,
  color: string,
  resolvedAsset?: ResolvedAssetPayload,
) {
  if (resolvedAsset?.svg) {
    return (
      <ResolvedAssetIcon
        asset={resolvedAsset}
        size={size}
        color={color}
        accentColor={DEFAULT_COLORS.navyOnDark}
        animation={scene.illustrationAnimation}
      />
    );
  }
  return renderIcon(resolvedAsset?.lucideIcon || scene.icon || fallbackIcon, size, color);
}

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
const PhoneScrollScene: React.FC<{ scene: SceneSpec; resolvedAsset?: ResolvedAssetPayload }> = ({
  scene,
  resolvedAsset,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const phoneEnter = springWithPreset(frame, fps, 0, SPRING_HEAVY);
  const scrollY = interpolate(frame, [6, Math.max(24, durationInFrames)], [0, -320], {
    ...CLAMP,
    easing: EASE_IN_OUT_CUBIC,
  });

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
        const pop = springWithPreset(frame, fps, 6 + idx * 5, SPRING_CHIP);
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
          display: "flex",
          flexDirection: "column",
          transform: `translateY(${interpolate(phoneEnter, [0, 1], [34, 0], CLAMP)}px) scale(${interpolate(phoneEnter, [0, 1], [0.94, 1], CLAMP)})`,
        }}
      >
        {/* Fixed status bar header so scrolled cards clip cleanly below the notch pill */}
        <div
          style={{
            height: 56,
            flexShrink: 0,
            backgroundColor: "#FFFFFF",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            position: "relative",
            zIndex: 10,
          }}
        >
          <div
            style={{
              width: 118,
              height: 24,
              borderRadius: 99,
              backgroundColor: "#111318",
            }}
          />
        </div>

        {/* Clipped scrolling feed viewport below the notch */}
        <div style={{ flex: 1, overflow: "hidden", position: "relative" }}>
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: 20,
              background: "linear-gradient(to bottom, #FFFFFF 0%, rgba(255,255,255,0) 100%)",
              zIndex: 5,
              pointerEvents: "none",
            }}
          />
          <div style={{ padding: "12px 24px 24px", transform: `translateY(${scrollY}px)` }}>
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
          transform: `rotate(${interpolate(phoneEnter, [0, 1], [-12, -5], CLAMP)}deg) scale(${springWithPreset(frame, fps, 10, SPRING_CHIP)})`,
          zIndex: 20,
        }}
      >
        {renderSceneIcon(scene, "sparkles", 52, "#FFFFFF", resolvedAsset)}
      </div>
    </div>
  );
};

/**
 * 2. default_window_click — Minimal macOS window + segmented tab toggle + animated cursor click + link pill
 */
const WindowClickScene: React.FC<{ scene: SceneSpec; resolvedAsset?: ResolvedAssetPayload }> = ({
  scene,
  resolvedAsset,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const winEnter = springWithPreset(frame, fps, 0, SPRING_CARD);

  const tabA = scene.before?.[0] || "Chat";
  const tabB = scene.after?.[0] || "Code";
  const promptText = scene.body?.[0] || "What are we building?";
  const linkText = scene.command || scene.body?.[1] || "github.com/hatimbenayad/soctra";

  const clickTabFrame = Math.round(fps * 0.9);
  const pasteFrame = Math.round(fps * 1.55);
  const tabBActive = frame >= clickTabFrame;
  const linkVisible = frame >= pasteFrame;

  const cursor = sampleCursorWaypoints(
    [
      { x: 680, y: 520, frame: 4 },
      { x: 540, y: 255, frame: clickTabFrame, click: true },
      { x: 540, y: 255, frame: clickTabFrame + 6 },
      { x: 620, y: 495, frame: pasteFrame },
    ],
    frame,
  );
  const linkPop = springWithPreset(frame, fps, pasteFrame, SPRING_SNAPPY);
  const tabPressScale = pressScaleForTarget(frame, clickTabFrame);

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
                    transform: i === 1 ? `scale(${tabPressScale})` : undefined,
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
              {renderSceneIcon(scene, "terminal", 24, "#FFFFFF", resolvedAsset)}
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

      <PointerCursor x={cursor.x} y={cursor.y} tiltDeg={cursor.tiltDeg} clickFrame={cursor.activeClickFrame} />
    </div>
  );
};

/**
 * 3. default_cartridge — Tactile hardware cartridge dropping into dark reader dock + live progress bar
 */
const CartridgeScene: React.FC<{ scene: SceneSpec; resolvedAsset?: ResolvedAssetPayload }> = ({
  scene,
  resolvedAsset,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const cardDrop = springWithPreset(frame, fps, 0, SPRING_HEAVY);
  const insertFrame = Math.round(fps * 1.0);
  const insertSpring = springWithPreset(frame, fps, insertFrame, SPRING_HEAVY);
  const insertY = interpolate(insertSpring, [0, 1], [0, 140], CLAMP);
  // Subtle dock recoil when cartridge seats into the slot.
  const seatFrame = insertFrame + 7;
  const dockRecoil =
    frame >= seatFrame && frame <= seatFrame + 14
      ? interpolate(frame, [seatFrame, seatFrame + 3, seatFrame + 14], [0, 10, 0], { ...CLAMP, easing: EASE_OUT_CUBIC })
      : 0;
  const rawPct = interpolate(frame, [insertFrame + 6, Math.max(insertFrame + 22, durationInFrames - 8)], [0, 1], CLAMP);
  const pct = Math.round(steppedProgress(rawPct) * 100);
  const badgePop = springWithPreset(frame, fps, 14, SPRING_CHIP);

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
            {renderSceneIcon(scene, "cpu", 36, DEFAULT_COLORS.navy, resolvedAsset)}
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
          transform: `translateY(${dockRecoil.toFixed(1)}px)`,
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
const CommandPaletteScene: React.FC<{ scene: SceneSpec; resolvedAsset?: ResolvedAssetPayload }> = ({
  scene,
  resolvedAsset,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cmd = scene.command || "/soctra";
  const desc = scene.body?.[0] || "Run local 9:16 video pipeline";
  const winEnter = springWithPreset(frame, fps, 0, SPRING_CARD);
  const typed = typedTextAtFrame(cmd, frame, 8, fps, 17, 13);
  const cardPop = springWithPreset(frame, fps, 14, SPRING_SNAPPY);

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
              {renderSceneIcon(scene, "terminal", 36, "#FFFFFF", resolvedAsset)}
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

  const p1 = springWithPreset(frame, fps, 0, SPRING_SNAPPY);
  const p2 = springWithPreset(frame, fps, 8, SPRING_CARD);
  const p3 = springWithPreset(frame, fps, 16, SPRING_CARD);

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
    : ["faster-whisper CPU", "Kokoro-82M 24kHz", "Wyzowl CC0 SFX", "Remotion 9:16"];

  const scanStart = Math.round(fps * 1.1);
  const magX = interpolate(frame, [scanStart, scanStart + 28], [160, 680], {
    ...CLAMP,
    easing: EASE_IN_OUT_CUBIC,
  });
  const magY = interpolate(frame, [scanStart, scanStart + 14, scanStart + 28], [260, 560, 420], {
    ...CLAMP,
    easing: EASE_IN_OUT_CUBIC,
  });
  const showMag = frame >= scanStart - 4;

  return (
    <div style={{ width: "100%", height: "100%", position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: 840, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
        {titles.map((t, idx) => {
          const cardPop = springWithPreset(frame, fps, 5 + idx * 5, SPRING_CARD);
          const revealPop = springWithPreset(frame, fps, scanStart + 6 + idx * 5, SPRING_SNAPPY);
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
const ProfileStackScene: React.FC<{ scene: SceneSpec; resolvedAsset?: ResolvedAssetPayload }> = ({
  scene,
  resolvedAsset,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerEnter = springWithPreset(frame, fps, 0, SPRING_SNAPPY);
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
          {renderSceneIcon(scene, "layers", 44, "#FFFFFF", resolvedAsset)}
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
        const pop = springWithPreset(frame, fps, 7 + idx * 8, SPRING_CARD);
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

  const stampFrame = Math.round(fps * 1.9);
  const stampPop = springWithPreset(frame, fps, stampFrame, SPRING_SLAM);
  const activeIdx = Math.min(lines.length - 1, Math.floor(frame / Math.max(12, Math.round(fps * 0.65))));

  return (
    <div style={{ width: "100%", height: "100%", position: "relative", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 22 }}>
      {lines.map((msg, idx) => {
        const startF = idx * Math.round(fps * 0.55);
        const pop = springWithPreset(frame, fps, startF, SPRING_CARD);
        const shownMsg = typedTextAtFrame(msg, frame, startF + 3, fps, 32, 31 + idx * 7);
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
              {shownMsg}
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

  const cursor = sampleCursorWaypoints(
    [
      { x: 500, y: 210, frame: 4 },
      { x: 720, y: 325, frame: copyClickFrame, click: true },
      { x: 720, y: 325, frame: copyClickFrame + 8 },
      { x: 755, y: 645, frame: sendClickFrame, click: true },
    ],
    frame,
  );
  const copyPress = pressScaleForTarget(frame, copyClickFrame);
  const sendPress = pressScaleForTarget(frame, sendClickFrame);
  const bubblePop = springWithPreset(frame, fps, sendClickFrame, SPRING_SNAPPY);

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
              transform: `scale(${copyPress})`,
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
              transform: `scale(${sendPress})`,
            }}
          >
            <ArrowRight size={26} color="#FFFFFF" />
          </div>
        </div>
      </div>

      <PointerCursor x={cursor.x} y={cursor.y} tiltDeg={cursor.tiltDeg} clickFrame={cursor.activeClickFrame} />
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
  const cardPop = springWithPreset(frame, fps, 14, SPRING_CARD);
  const starPress = pressScaleForTarget(frame, clickFrame);
  const cursor = sampleCursorWaypoints(
    [
      { x: 620, y: 240, frame: 4 },
      { x: 760, y: 128, frame: clickFrame, click: true },
    ],
    frame,
  );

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
            transform: `scale(${starPress})`,
          }}
        >
          {starred ? "Starred ★" : "Star Repo"}
        </div>
      </div>

      {/* Tactile black keyboard letter tiles */}
      <div style={{ display: "flex", gap: 14, justifyContent: "center" }}>
        {keyword.split("").map((ch, idx) => {
          const p = springWithPreset(frame, fps, 6 + idx * 3, SPRING_CHIP);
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

      <PointerCursor x={cursor.x} y={cursor.y} tiltDeg={cursor.tiltDeg} clickFrame={cursor.activeClickFrame} />
    </div>
  );
};

/**
 * Clean fallback for big_number / stat scenes in default mode
 */
const MinimalStatScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = springWithPreset(frame, fps, 2, SPRING_CARD);
  const rawVal = scene.number ?? scene.stats?.[0]?.value ?? 0;
  const shownVal = Math.round(
    interpolate(frame, [4, 26], [0, Number(rawVal)], { ...CLAMP, easing: EASE_OUT_EXPO }),
  );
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

export const DefaultSceneRenderer: React.FC<{
  scene: SceneSpec;
  resolvedAssets?: Record<string, ResolvedAssetPayload>;
  audioEnvelope?: number[];
}> = ({ scene, resolvedAssets, audioEnvelope }) => {
  const resolvedAsset = scene.illustrationId ? resolvedAssets?.[scene.illustrationId] : undefined;
  if (scene.type === "custom_motion") {
    const CustomComp = scene.customId ? CUSTOM_SCENE_REGISTRY[scene.customId] : undefined;
    if (CustomComp) {
      return <CustomComp scene={scene} resolvedAssets={resolvedAssets} audioEnvelope={audioEnvelope} />;
    }
    const dark = Boolean(scene.invert);
    return (
      <ComposableMotionScene
        scene={scene}
        resolvedAssets={resolvedAssets}
        audioEnvelope={audioEnvelope}
        palette={{
          bg: dark ? DEFAULT_COLORS.bgDark : DEFAULT_COLORS.bgLight,
          surface: dark ? DEFAULT_COLORS.surfaceDarkCard : "#FFFFFF",
          ink: dark ? DEFAULT_COLORS.inkDark : DEFAULT_COLORS.inkLight,
          muted: dark ? DEFAULT_COLORS.mutedDark : DEFAULT_COLORS.mutedLight,
          accent: dark ? DEFAULT_COLORS.navyOnDark : DEFAULT_COLORS.navy,
          accentInk: dark ? "#0E1525" : "#FFFFFF",
          border: dark ? DEFAULT_COLORS.borderDark : DEFAULT_COLORS.borderLight,
          sansFont: DEFAULT_FONTS.sans,
          serifFont: DEFAULT_FONTS.serifItalic,
          monoFont: DEFAULT_FONTS.mono,
        }}
      />
    );
  }
  switch (scene.type) {
    case "default_phone_scroll":
      return <PhoneScrollScene scene={scene} resolvedAsset={resolvedAsset} />;
    case "default_window_click":
      return <WindowClickScene scene={scene} resolvedAsset={resolvedAsset} />;
    case "default_cartridge":
      return <CartridgeScene scene={scene} resolvedAsset={resolvedAsset} />;
    case "default_command_palette":
      return <CommandPaletteScene scene={scene} resolvedAsset={resolvedAsset} />;
    case "default_url_extract":
      return <UrlExtractScene scene={scene} />;
    case "default_grid_scan":
    case "diagram":
      return <GridScanScene scene={scene} />;
    case "default_profile_stack":
    case "split":
      return <ProfileStackScene scene={scene} resolvedAsset={resolvedAsset} />;
    case "default_message_compose":
      return <MessageComposeScene scene={scene} />;
    case "default_copy_send":
      return <CopySendScene scene={scene} />;
    case "default_cta_tiles":
      return <CtaTilesScene scene={scene} />;
    case "big_number":
    case "stat":
      return <MinimalStatScene scene={scene} />;
    case "kinetic_text":
    default:
      return <ProfileStackScene scene={scene} resolvedAsset={resolvedAsset} />;
  }
};
