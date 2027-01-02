import React from "react";
import { evolvePath } from "@remotion/paths";
import {
  Code2,
  Cpu,
  Database,
  Globe,
  Layers,
  Lock,
  Mic,
  Rocket,
  Search,
  Shield,
  Sparkles,
  Star,
  Terminal,
  Zap,
} from "lucide-react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { ResolvedAssetIcon } from "../components/ResolvedAssetIcon";
import type { MotionTrackSpec, ResolvedAssetPayload, SceneSpec } from "../types";
import { sampleAudioEnergy } from "../utils/audioEnvelope";
import { CameraStage, ParallaxDepthLayer } from "./camera";
import { BezierCursor, sampleCursorWaypoints } from "./cursor";
import { computeFittedFontSize } from "./fitText";
import {
  EASE_OUT_CUBIC,
  EASE_OUT_EXPO,
  MOTION_CLAMP,
  seededUnit,
  SPRING_CARD,
  SPRING_CHIP,
  SPRING_SLAM,
  SPRING_SNAPPY,
  springWithPreset,
  typedTextAtFrame,
} from "./physics";

export interface ComposablePalette {
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  accent: string;
  accentInk: string;
  border: string;
  sansFont: string;
  serifFont: string;
  monoFont: string;
}

function resolveCoord(val: number | undefined, span: number, fallback: number): number {
  if (val === undefined || !Number.isFinite(val)) return fallback;
  return val >= 0 && val <= 1 ? val * span : val;
}

function renderMiniIcon(name: string | undefined, size: number, color: string) {
  const key = (name || "").toLowerCase().trim();
  const props = { size, color, strokeWidth: 2.2 };
  switch (key) {
    case "code":
      return <Code2 {...props} />;
    case "cpu":
    case "chip":
      return <Cpu {...props} />;
    case "db":
    case "database":
      return <Database {...props} />;
    case "globe":
    case "web":
      return <Globe {...props} />;
    case "layers":
      return <Layers {...props} />;
    case "lock":
      return <Lock {...props} />;
    case "mic":
    case "voice":
      return <Mic {...props} />;
    case "rocket":
      return <Rocket {...props} />;
    case "search":
      return <Search {...props} />;
    case "shield":
      return <Shield {...props} />;
    case "star":
      return <Star {...props} />;
    case "terminal":
      return <Terminal {...props} />;
    case "zap":
    case "fast":
      return <Zap {...props} />;
    default:
      return <Sparkles {...props} />;
  }
}

const KineticPhrasePrimitive: React.FC<{
  track: MotionTrackSpec;
  palette: ComposablePalette;
  stageW: number;
  stageH: number;
  startFrame: number;
  energy: number;
}> = ({ track, palette, stageW, startFrame, energy }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const text = track.text || "";
  const words = text.split(/\s+/).filter(Boolean);
  const maxW = Math.min(stageW - 40, track.width ?? stageW - 40);
  const size = computeFittedFontSize(text, maxW * 1.45, palette.sansFont, "800", 42, 78);

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        alignItems: "center",
        gap: "8px 14px",
        maxWidth: maxW,
        textAlign: "center",
        transform: `scale(${(1 + energy * 0.025).toFixed(4)})`,
      }}
    >
      {words.map((w, i) => {
        const delay = startFrame + i * 3;
        const p = springWithPreset(frame, fps, delay, SPRING_CHIP);
        // Decaying slide offset mimics a camera settling.
        const slideX = Math.max(8, 44 - i * 8) * (1 - p);
        const isBold = w.startsWith("**") && w.endsWith("**");
        const clean = isBold ? w.slice(2, -2) : w;
        return (
          <div key={`${i}-${clean}`} style={{ overflow: "hidden", paddingBottom: 4 }}>
            <span
              style={{
                display: "inline-block",
                fontFamily: isBold ? palette.serifFont : palette.sansFont,
                fontStyle: isBold ? "italic" : "normal",
                fontSize: isBold ? size + 8 : size,
                fontWeight: isBold ? 400 : 800,
                lineHeight: 1.08,
                letterSpacing: isBold ? "-0.01em" : "-0.03em",
                color: isBold ? track.accent || palette.accent : track.color || palette.ink,
                opacity: interpolate(p, [0, 0.28], [0, 1], MOTION_CLAMP),
                transform: `translate3d(${slideX.toFixed(1)}px, ${(interpolate(p, [0, 1], [28, 0], MOTION_CLAMP)).toFixed(1)}px, 0)`,
              }}
            >
              {clean}
            </span>
          </div>
        );
      })}
    </div>
  );
};

const MorphCardPrimitive: React.FC<{
  track: MotionTrackSpec;
  palette: ComposablePalette;
  stageW: number;
  startFrame: number;
  energy: number;
  resolvedAsset?: ResolvedAssetPayload;
}> = ({ track, palette, stageW, startFrame, energy, resolvedAsset }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = springWithPreset(frame, fps, startFrame, SPRING_CARD);
  const cardW = Math.min(stageW - 24, track.width ?? 760);
  const typed = track.subtext ? typedTextAtFrame(track.subtext, frame, startFrame + 8, fps, 24) : "";
  const accent = track.accent || palette.accent;

  return (
    <div
      style={{
        width: cardW,
        borderRadius: 28,
        backgroundColor: track.color || palette.surface,
        border: `1.5px solid ${palette.border}`,
        boxShadow: "0 24px 60px rgba(15, 23, 42, 0.16)",
        padding: "30px 34px",
        display: "flex",
        flexDirection: "column",
        gap: 14,
        opacity: interpolate(p, [0, 0.3], [0, 1], MOTION_CLAMP),
        transform: `translate3d(0, ${(interpolate(p, [0, 1], [34, 0], MOTION_CLAMP)).toFixed(1)}px, 0) scale(${(interpolate(p, [0, 1], [0.9, 1], MOTION_CLAMP) * (1 + energy * 0.018)).toFixed(4)})`,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 58,
              height: 58,
              borderRadius: 16,
              backgroundColor: accent,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            {resolvedAsset?.svg ? (
              <ResolvedAssetIcon asset={resolvedAsset} size={32} color={palette.accentInk} animation="draw-on" delayFrames={startFrame + 4} />
            ) : (
              renderMiniIcon(track.icon, 28, palette.accentInk)
            )}
          </div>
          <div style={{ fontFamily: palette.sansFont, fontSize: 34, fontWeight: 800, color: palette.ink }}>
            {track.text || "Card"}
          </div>
        </div>
        {track.badge ? (
          <span
            style={{
              padding: "6px 14px",
              borderRadius: 99,
              backgroundColor: accent,
              color: palette.accentInk,
              fontFamily: palette.monoFont,
              fontSize: 18,
              fontWeight: 700,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
            }}
          >
            {track.badge}
          </span>
        ) : null}
      </div>
      {typed ? (
        <div style={{ fontFamily: palette.monoFont, fontSize: 24, lineHeight: 1.4, color: palette.muted }}>
          {typed}
          {typed.length < (track.subtext || "").length ? (
            <span style={{ opacity: frame % 12 < 6 ? 1 : 0, color: accent }}>|</span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};

const SvgPathDiagramPrimitive: React.FC<{
  track: MotionTrackSpec;
  palette: ComposablePalette;
  stageW: number;
  startFrame: number;
}> = ({ track, palette, stageW, startFrame }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const nodes = (track.items && track.items.length ? track.items : ["Input", "Engine", "Output"]).slice(0, 4);
  const accent = track.accent || palette.accent;
  const w = Math.min(stageW - 32, track.width ?? 780);
  const rowH = 104;
  const svgH = Math.max(120, (nodes.length - 1) * rowH + 64);

  return (
    <div style={{ position: "relative", width: w, height: svgH }}>
      <svg width={w} height={svgH} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        {nodes.slice(0, -1).map((_, i) => {
          const y0 = 32 + i * rowH + 26;
          const y1 = 32 + (i + 1) * rowH - 26;
          const d = `M 44 ${y0} C 44 ${y0 + 26}, 44 ${y1 - 26}, 44 ${y1}`;
          const segP = interpolate(frame, [startFrame + i * 10 + 4, startFrame + i * 10 + 18], [0, 1], {
            ...MOTION_CLAMP,
            easing: EASE_OUT_CUBIC,
          });
          const ev = evolvePath(segP, d);
          return (
            <path
              key={i}
              d={d}
              fill="none"
              stroke={accent}
              strokeWidth={5}
              strokeLinecap="round"
              strokeDasharray={ev.strokeDasharray}
              strokeDashoffset={ev.strokeDashoffset}
            />
          );
        })}
      </svg>

      {nodes.map((label, i) => {
        const p = springWithPreset(frame, fps, startFrame + i * 10, SPRING_SNAPPY);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 0,
              top: 6 + i * rowH,
              width: w,
              display: "flex",
              alignItems: "center",
              gap: 22,
              opacity: interpolate(p, [0, 0.3], [0, 1], MOTION_CLAMP),
              transform: `translate3d(${(interpolate(p, [0, 1], [24, 0], MOTION_CLAMP)).toFixed(1)}px, 0, 0)`,
            }}
          >
            <div
              style={{
                width: 88,
                height: 54,
                borderRadius: 99,
                backgroundColor: i === nodes.length - 1 ? accent : palette.surface,
                border: `2.5px solid ${accent}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: palette.monoFont,
                fontSize: 22,
                fontWeight: 700,
                color: i === nodes.length - 1 ? palette.accentInk : accent,
                flexShrink: 0,
              }}
            >
              0{i + 1}
            </div>
            <div
              style={{
                flex: 1,
                borderRadius: 18,
                backgroundColor: palette.surface,
                border: `1.5px solid ${palette.border}`,
                padding: "16px 24px",
                fontFamily: palette.sansFont,
                fontSize: 29,
                fontWeight: 700,
                color: palette.ink,
                boxShadow: "0 12px 30px rgba(15, 23, 42, 0.08)",
              }}
            >
              {label}
            </div>
          </div>
        );
      })}
    </div>
  );
};

const SplitComparePrimitive: React.FC<{
  track: MotionTrackSpec;
  palette: ComposablePalette;
  stageW: number;
  startFrame: number;
}> = ({ track, palette, stageW, startFrame }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const leftP = springWithPreset(frame, fps, startFrame, SPRING_CARD);
  const rightP = springWithPreset(frame, fps, startFrame + 6, SPRING_CARD);
  const leftItems = track.leftItems ?? ["Old way"];
  const rightItems = track.rightItems ?? ["New way"];
  const accent = track.accent || palette.accent;
  const w = Math.min(stageW - 24, track.width ?? 820);
  const float = Math.sin((frame - startFrame) / 18) * 5;

  return (
    <div style={{ width: w, display: "flex", gap: 22, perspective: 1000 }}>
      {[
        { title: "BEFORE", items: leftItems, p: leftP, tilt: 7, isRight: false, fy: float },
        { title: "AFTER", items: rightItems, p: rightP, tilt: -7, isRight: true, fy: -float },
      ].map((col) => (
        <div
          key={col.title}
          style={{
            flex: 1,
            borderRadius: 24,
            backgroundColor: col.isRight ? accent : palette.surface,
            border: `1.5px solid ${col.isRight ? "transparent" : palette.border}`,
            padding: "26px 24px",
            boxShadow: "0 20px 48px rgba(15,23,42,0.14)",
            opacity: interpolate(col.p, [0, 0.3], [0, 1], MOTION_CLAMP),
            transform: `translate3d(${(interpolate(col.p, [0, 1], [col.isRight ? 40 : -40, 0], MOTION_CLAMP)).toFixed(1)}px, ${col.fy.toFixed(1)}px, 0) rotateY(${(col.tilt * col.p).toFixed(1)}deg)`,
          }}
        >
          <div
            style={{
              fontFamily: palette.monoFont,
              fontSize: 18,
              fontWeight: 700,
              letterSpacing: "0.08em",
              color: col.isRight ? palette.accentInk : palette.muted,
              opacity: col.isRight ? 0.85 : 1,
              marginBottom: 14,
            }}
          >
            {col.title}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {col.items.map((item, idx) => (
              <div
                key={idx}
                style={{
                  fontFamily: palette.sansFont,
                  fontSize: 26,
                  fontWeight: col.isRight ? 800 : 600,
                  lineHeight: 1.25,
                  color: col.isRight ? palette.accentInk : palette.ink,
                }}
              >
                {item}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

const DepthStackPrimitive: React.FC<{
  track: MotionTrackSpec;
  palette: ComposablePalette;
  stageW: number;
  startFrame: number;
}> = ({ track, palette, stageW, startFrame }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const items = (track.items ?? ["Layer 1", "Layer 2", "Layer 3"]).slice(0, 4);
  const w = Math.min(stageW - 60, track.width ?? 700);
  const accent = track.accent || palette.accent;

  return (
    <div style={{ width: w, display: "flex", flexDirection: "column", gap: 14, perspective: 1000 }}>
      {items.map((label, i) => {
        const p = springWithPreset(frame, fps, startFrame + i * 5, SPRING_CARD);
        const startZ = -180 - i * 40;
        const startRotX = 28 - i * 6;
        return (
          <div
            key={i}
            style={{
              borderRadius: 22,
              backgroundColor: i === 0 ? accent : palette.surface,
              border: `1.5px solid ${i === 0 ? "transparent" : palette.border}`,
              padding: "22px 26px",
              boxShadow: "0 18px 42px rgba(15, 23, 42, 0.14)",
              fontFamily: palette.sansFont,
              fontSize: 28,
              fontWeight: 700,
              color: i === 0 ? palette.accentInk : palette.ink,
              opacity: interpolate(p, [0, 0.3], [0, 1], MOTION_CLAMP),
              transform: `translate3d(0, ${(interpolate(p, [0, 1], [36 + i * 16, 0], MOTION_CLAMP)).toFixed(1)}px, ${(interpolate(p, [0, 1], [startZ, 0], MOTION_CLAMP)).toFixed(1)}px) rotateX(${(interpolate(p, [0, 1], [startRotX, 0], MOTION_CLAMP)).toFixed(1)}deg)`,
            }}
          >
            {label}
          </div>
        );
      })}
    </div>
  );
};

const DataChartPrimitive: React.FC<{
  track: MotionTrackSpec;
  palette: ComposablePalette;
  stageW: number;
  startFrame: number;
}> = ({ track, palette, stageW, startFrame }) => {
  const frame = useCurrentFrame();
  const values = (track.values && track.values.length ? track.values : [{ label: "Speed", value: 92, suffix: "%" }]).slice(0, 5);
  const maxVal = Math.max(1, ...values.map((v) => Math.abs(v.value)));
  const w = Math.min(stageW - 32, track.width ?? 760);
  const accent = track.accent || palette.accent;

  return (
    <div
      style={{
        width: w,
        borderRadius: 26,
        backgroundColor: palette.surface,
        border: `1.5px solid ${palette.border}`,
        padding: "28px 30px",
        boxShadow: "0 20px 50px rgba(15, 23, 42, 0.12)",
        display: "flex",
        flexDirection: "column",
        gap: 18,
      }}
    >
      {values.map((item, i) => {
        const p = interpolate(frame, [startFrame + i * 5, startFrame + i * 5 + 22], [0, 1], {
          ...MOTION_CLAMP,
          easing: EASE_OUT_EXPO,
        });
        const shown = Math.round(item.value * p);
        const pct = Math.max(0.04, Math.abs(item.value) / maxVal);
        return (
          <div key={i} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <span style={{ fontFamily: palette.sansFont, fontSize: 25, fontWeight: 700, color: palette.ink }}>
                {item.label}
              </span>
              <span
                style={{
                  fontFamily: palette.monoFont,
                  fontSize: 26,
                  fontWeight: 800,
                  fontVariantNumeric: "tabular-nums",
                  color: i === values.length - 1 ? accent : palette.ink,
                }}
              >
                {shown}
                {item.suffix || ""}
              </span>
            </div>
            <div style={{ height: 18, borderRadius: 99, backgroundColor: "rgba(148,163,184,0.18)", overflow: "hidden" }}>
              <div
                style={{
                  width: `${(pct * 100).toFixed(1)}%`,
                  height: "100%",
                  borderRadius: 99,
                  backgroundColor: i === values.length - 1 ? accent : palette.ink,
                  transform: `scaleX(${p.toFixed(4)})`,
                  transformOrigin: "left center",
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

const ParticleBurstPrimitive: React.FC<{
  track: MotionTrackSpec;
  palette: ComposablePalette;
  stageW: number;
  stageH: number;
  startFrame: number;
}> = ({ track, palette, stageW, stageH, startFrame }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const age = Math.max(0, (frame - startFrame) / Math.max(1, fps));
  if (frame < startFrame || age > 1.5) return null;

  const count = Math.min(32, Math.max(8, track.count ?? 22));
  const cx = resolveCoord(track.x, stageW, stageW * 0.5);
  const cy = resolveCoord(track.y, stageH, stageH * 0.5);
  const accent = track.accent || palette.accent;
  const colors = [accent, palette.ink, "#38BDF8", "#FACC15", "#34D399"];

  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 40 }}>
      {Array.from({ length: count }).map((_, i) => {
        const angle = seededUnit(101, i) * Math.PI * 2;
        const speed = 200 + seededUnit(202, i) * 320;
        const vx = Math.cos(angle) * speed;
        const vy = Math.sin(angle) * speed - 180;
        const gravity = 560;
        const px = cx + vx * age;
        const py = cy + vy * age + 0.5 * gravity * age * age;
        const size = 8 + seededUnit(303, i) * 10;
        const opacity = interpolate(age, [0, 0.25, 1.3], [0, 1, 0], MOTION_CLAMP);
        const rot = age * (seededUnit(404, i) - 0.5) * 420;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: px - size / 2,
              top: py - size / 2,
              width: size,
              height: size * (i % 3 === 0 ? 1 : 0.55),
              borderRadius: i % 2 === 0 ? 99 : 3,
              backgroundColor: colors[i % colors.length],
              opacity,
              transform: `rotate(${rot.toFixed(0)}deg)`,
            }}
          />
        );
      })}
    </div>
  );
};

const SpotlightMaskPrimitive: React.FC<{
  track: MotionTrackSpec;
  palette: ComposablePalette;
  stageW: number;
  stageH: number;
  startFrame: number;
  energy: number;
}> = ({ track, palette, stageW, stageH, startFrame, energy }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = springWithPreset(frame, fps, startFrame, SPRING_CARD);
  const cx = resolveCoord(track.x, stageW, stageW * 0.5);
  const cy = resolveCoord(track.y, stageH, stageH * 0.45);
  const radius = (track.width ?? 360) * (0.65 + p * 0.35 + energy * 0.08);
  const accent = track.accent || palette.accent;
  return (
    <div
      style={{
        position: "absolute",
        left: cx - radius,
        top: cy - radius,
        width: radius * 2,
        height: radius * 2,
        borderRadius: "50%",
        background: `radial-gradient(circle, ${accent}38 0%, ${accent}14 40%, transparent 72%)`,
        opacity: interpolate(p, [0, 1], [0, 0.9], MOTION_CLAMP),
        pointerEvents: "none",
      }}
    />
  );
};

/**
 * Composable Generative Scene renderer driven by declarative `motionTracks`.
 * AI agents can invent bespoke multi-beat visual metaphors safely from JSON/Python without
 * authoring brittle raw TSX or CSS transitions.
 */
export const ComposableMotionScene: React.FC<{
  scene: SceneSpec;
  palette: ComposablePalette;
  resolvedAssets?: Record<string, ResolvedAssetPayload>;
  audioEnvelope?: number[];
  stageW?: number;
  stageH?: number;
}> = ({
  scene,
  palette,
  resolvedAssets,
  audioEnvelope,
  stageW = 900,
  stageH = 1040,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const globalFrame = Math.round(scene.start * fps) + frame;
  const energy = sampleAudioEnergy(audioEnvelope, globalFrame, 0);

  const tracks: MotionTrackSpec[] = scene.motionTracks?.length
    ? scene.motionTracks
    : [
        { kind: "spotlight_mask", atSec: 0, x: 0.5, y: 0.42 },
        { kind: "kinetic_phrase", atSec: 0.05, text: scene.title },
        ...(scene.steps?.length
          ? [{ kind: "svg_path_diagram" as const, atSec: 0.35, items: scene.steps }]
          : scene.body?.length
            ? [{ kind: "depth_stack" as const, atSec: 0.35, items: scene.body }]
            : []),
      ];

  const overlays = tracks.filter(
    (tr) => tr.kind === "bezier_cursor" || tr.kind === "particle_burst" || tr.kind === "spotlight_mask",
  );
  const flowTracks = tracks.filter(
    (tr) => tr.kind !== "bezier_cursor" && tr.kind !== "particle_burst" && tr.kind !== "spotlight_mask",
  );

  return (
    <CameraStage focus={scene.cameraFocus} seed={`cm-${scene.title}`}>
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 28,
        }}
      >
        {/* Background spotlight overlays */}
        {overlays
          .filter((tr) => tr.kind === "spotlight_mask")
          .map((tr, i) => (
            <SpotlightMaskPrimitive
              key={`spot-${tr.id || i}`}
              track={tr}
              palette={palette}
              stageW={stageW}
              stageH={stageH}
              startFrame={Math.round((tr.atSec ?? 0) * fps)}
              energy={energy}
            />
          ))}

        {/* Flow primitives arranged with depth parallax */}
        {flowTracks.map((tr, i) => {
          const startFrame = Math.round((tr.atSec ?? i * 0.25) * fps);
          const asset = tr.illustrationId ? resolvedAssets?.[tr.illustrationId] : undefined;
          const depth = (i - (flowTracks.length - 1) / 2) * 0.28;
          let node: React.ReactNode = null;

          switch (tr.kind) {
            case "kinetic_phrase":
              node = (
                <KineticPhrasePrimitive
                  track={tr}
                  palette={palette}
                  stageW={stageW}
                  stageH={stageH}
                  startFrame={startFrame}
                  energy={energy}
                />
              );
              break;
            case "morph_card":
              node = (
                <MorphCardPrimitive
                  track={tr}
                  palette={palette}
                  stageW={stageW}
                  startFrame={startFrame}
                  energy={energy}
                  resolvedAsset={asset}
                />
              );
              break;
            case "svg_path_diagram":
              node = (
                <SvgPathDiagramPrimitive
                  track={tr}
                  palette={palette}
                  stageW={stageW}
                  startFrame={startFrame}
                />
              );
              break;
            case "split_compare":
              node = (
                <SplitComparePrimitive
                  track={tr}
                  palette={palette}
                  stageW={stageW}
                  startFrame={startFrame}
                />
              );
              break;
            case "depth_stack":
              node = (
                <DepthStackPrimitive
                  track={tr}
                  palette={palette}
                  stageW={stageW}
                  startFrame={startFrame}
                />
              );
              break;
            case "data_chart":
              node = (
                <DataChartPrimitive
                  track={tr}
                  palette={palette}
                  stageW={stageW}
                  startFrame={startFrame}
                />
              );
              break;
            case "svg_icon": {
              const pop = springWithPreset(frame, fps, startFrame, SPRING_SLAM);
              node = (
                <div
                  style={{
                    width: tr.width ?? 150,
                    height: tr.height ?? 150,
                    borderRadius: 34,
                    backgroundColor: tr.color || palette.accent,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: "0 22px 48px rgba(15, 23, 42, 0.20)",
                    transform: `scale(${(interpolate(pop, [0, 1], [0.6, 1], MOTION_CLAMP) * (1 + energy * 0.04)).toFixed(4)})`,
                  }}
                >
                  {asset?.svg ? (
                    <ResolvedAssetIcon
                      asset={asset}
                      size={(tr.width ?? 150) * 0.56}
                      color={palette.accentInk}
                      animation="draw-on"
                      delayFrames={startFrame}
                      energy={energy}
                    />
                  ) : (
                    renderMiniIcon(tr.icon, Math.round((tr.width ?? 150) * 0.48), palette.accentInk)
                  )}
                </div>
              );
              break;
            }
            default:
              return null;
          }

          return (
            <ParallaxDepthLayer key={tr.id || `${tr.kind}-${i}`} depth={depth} travelPx={10} tiltDeg={1.8} seed={`p-${i}`}>
              {node}
            </ParallaxDepthLayer>
          );
        })}

        {/* Foreground particle bursts & curved Bézier cursor actors */}
        {overlays
          .filter((tr) => tr.kind === "particle_burst")
          .map((tr, i) => (
            <ParticleBurstPrimitive
              key={`burst-${tr.id || i}`}
              track={tr}
              palette={palette}
              stageW={stageW}
              stageH={stageH}
              startFrame={Math.round((tr.atSec ?? 0.5) * fps)}
            />
          ))}

        {overlays
          .filter((tr) => tr.kind === "bezier_cursor")
          .map((tr, i) => {
            const sf = Math.round((tr.atSec ?? 0.2) * fps);
            const durF = Math.max(12, Math.round((tr.durationSec ?? 0.85) * fps));
            const cur = sampleCursorWaypoints(
              [
                {
                  x: resolveCoord(tr.fromX, stageW, stageW * 0.25),
                  y: resolveCoord(tr.fromY, stageH, stageH * 0.72),
                  frame: sf,
                },
                {
                  x: resolveCoord(tr.toX ?? tr.x, stageW, stageW * 0.62),
                  y: resolveCoord(tr.toY ?? tr.y, stageH, stageH * 0.46),
                  frame: sf + durF,
                  click: true,
                },
              ],
              frame,
            );
            return (
              <BezierCursor
                key={`cur-${tr.id || i}`}
                x={cur.x}
                y={cur.y}
                tiltDeg={cur.tiltDeg}
                clickFrame={cur.activeClickFrame}
                rippleColor={tr.accent || palette.accent}
              />
            );
          })}
      </div>
    </CameraStage>
  );
};
