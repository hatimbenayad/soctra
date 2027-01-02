import React from "react";
import { Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ResolvedAssetIcon } from "../../components/ResolvedAssetIcon";
import { computeFittedFontSize } from "../../motion";
import type { ResolvedAssetPayload, SceneSpec } from "../../types";
import { sampleAudioEnergy } from "../../utils/audioEnvelope";
import { DeskIcon } from "./icons";
import { InkCircle, InkDashedArrow, InkStrike, InkUnderline, RedTapeBadge } from "./ink";
import { DESK_COLORS, deskSpring, loadDeskFonts, paperCardEnter } from "./theme";

const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

function getMeta(scene: SceneSpec): Record<string, any> {
  return (scene.deskMeta as Record<string, any>) || {};
}

/** 1. STRIKE & SWAP HERO — Adapts its focal visual to any subject (icon, screenshot, badge_grid, orb, or clean type). */
export const DeskStrikeSwapScene: React.FC<{
  scene: SceneSpec;
  resolvedAsset?: ResolvedAssetPayload;
  audioEnvelope?: number[];
}> = ({ scene, resolvedAsset, audioEnvelope }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const fonts = loadDeskFonts();
  const meta = getMeta(scene);
  const globalFrame = Math.round(scene.start * fps) + frame;
  const energy = sampleAudioEnergy(audioEnvelope, globalFrame, 0);

  const oldWord = scene.before?.[0] || scene.compareLeft?.[0] || "";
  const newWord = scene.title.toUpperCase();
  const hasStrikeSwap = Boolean(oldWord) && scene.inkMarkup !== "none";
  const revealOffsetFrame =
    scene.revealTime !== undefined
      ? Math.max(4, Math.min(Math.max(8, durationInFrames - 8), Math.round((scene.revealTime - scene.start) * fps)))
      : null;
  const swapFrame = hasStrikeSwap
    ? revealOffsetFrame ?? Math.min(Math.round(fps * 1.1), Math.max(12, Math.round(durationInFrames * 0.34)))
    : 0;
  const isSwapped = frame >= swapFrame;

  const swapPop = isSwapped ? deskSpring(frame - swapFrame, fps, 0, 220, 18) : 0;
  const visualEnter = paperCardEnter(frame, fps, swapFrame + 4, -1.6);
  const pillEnter = paperCardEnter(frame, fps, swapFrame + 8, 0.6);

  const statBadge =
    scene.number !== undefined ? `${scene.prefix ?? ""}${scene.number}${scene.suffix ?? ""}` : null;

  // Dynamic visual selection: never forces an Ultron orb unless visualKind === "orb"
  const visualKind =
    scene.visualKind ??
    (scene.screenshot
      ? "screenshot"
      : scene.tiles && scene.tiles.length > 0
        ? "badge_grid"
        : resolvedAsset || scene.icon || meta.icon
          ? "icon"
          : statBadge
            ? "none"
            : "icon");

  const iconName = (meta.icon as string | undefined) ?? resolvedAsset?.lucideIcon ?? scene.icon ?? "sparkles";
  const orbPulse = 1 + Math.sin(frame / 10) * 0.03 + energy * 0.065;
  const newWordSize = computeFittedFontSize(newWord, 820, fonts.sans, "900", 54, 114);
  const ink = scene.inkMarkup ?? "auto";

  return (
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 36,
      }}
    >
      {/* Headline (optional strike-through -> swap) */}
      <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center" }}>
        {!isSwapped && hasStrikeSwap ? (
          <div style={{ position: "relative", display: "inline-block" }}>
            <div
              style={{
                fontFamily: fonts.sans,
                fontSize: oldWord.length > 10 ? 84 : 108,
                fontWeight: 900,
                letterSpacing: "-0.04em",
                color: DESK_COLORS.ink,
                lineHeight: 0.96,
                textAlign: "center",
              }}
            >
              {oldWord}
            </div>
            <div
              style={{
                position: "absolute",
                left: -18,
                right: -18,
                top: "50%",
                transform: "translateY(-50%)",
                display: "flex",
                justifyContent: "center",
              }}
            >
              <InkStrike width={Math.min(760, Math.max(260, oldWord.length * 56))} height={54} delay={5} strokeWidth={12} />
            </div>
          </div>
        ) : (
          <div
            style={{
              position: "relative",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 6,
              transform: `scale(${interpolate(swapPop, [0, 1], [0.88, 1], CLAMP)})`,
            }}
          >
            <div
              style={{
                fontFamily: fonts.sans,
                fontSize: newWordSize,
                fontWeight: 900,
                letterSpacing: "-0.04em",
                color: DESK_COLORS.ink,
                lineHeight: 0.96,
                textAlign: "center",
              }}
            >
              {newWord}
            </div>
            {ink === "circle" ? (
              <InkCircle
                width={Math.min(720, Math.max(260, newWord.length * 56))}
                height={130}
                delay={swapFrame + 2}
                strokeWidth={7}
                style={{ position: "absolute", top: -18 }}
              />
            ) : ink !== "none" ? (
              <InkUnderline
                width={Math.min(680, Math.max(240, newWord.length * 48))}
                double={ink === "auto" || ink === "double_underline"}
                delay={swapFrame + 2}
              />
            ) : null}
          </div>
        )}
      </div>

      {/* Subject-driven focal visual row */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 40, width: "100%" }}>
        {visualKind === "screenshot" && scene.screenshot ? (
          <div
            style={{
              maxWidth: 660,
              borderRadius: 16,
              overflow: "hidden",
              border: `2px solid ${DESK_COLORS.cardBorder}`,
              boxShadow: DESK_COLORS.cardShadow,
              opacity: visualEnter.opacity,
              transform: `translateY(${visualEnter.y}px) rotate(${visualEnter.rotate}deg)`,
            }}
          >
            <Img src={staticFile(scene.screenshot)} style={{ width: "100%", height: "auto", display: "block" }} />
          </div>
        ) : visualKind === "orb" ? (
          <div
            style={{
              width: statBadge && isSwapped ? 250 : 300,
              height: statBadge && isSwapped ? 250 : 300,
              borderRadius: "50%",
              background: isSwapped
                ? "radial-gradient(circle at 42% 38%, #FFD89B 0%, #FF6B35 34%, #B91C1C 68%, #180808 100%)"
                : "radial-gradient(circle at 46% 44%, #7F1D1D 0%, #3B0A0A 55%, #09090B 100%)",
              boxShadow: "0 24px 54px rgba(217, 43, 43, 0.30)",
              border: "5px solid #141414",
              transform: `scale(${orbPulse})`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <span
              style={{
                fontFamily: fonts.mono,
                fontSize: 22,
                fontWeight: 700,
                letterSpacing: "0.14em",
                color: "rgba(255,255,255,0.9)",
                textTransform: "uppercase",
              }}
            >
              {(meta.orb_label as string) || (isSwapped ? "ACTIVE" : "IDLE")}
            </span>
          </div>
        ) : visualKind === "badge_grid" && (scene.tiles?.length || scene.steps?.length) ? (
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 18 }}>
            {(scene.tiles?.length
              ? scene.tiles
              : (scene.steps || []).map((s) => ({ icon: iconName, label: s }))
            )
              .slice(0, 4)
              .map((tile, idx) => {
                const tp = paperCardEnter(frame, fps, swapFrame + 4 + idx * 4, idx % 2 === 0 ? -1.2 : 1.2);
                return (
                  <div
                    key={idx}
                    style={{
                      backgroundColor: DESK_COLORS.card,
                      border: `1.5px solid ${DESK_COLORS.cardBorder}`,
                      borderRadius: 14,
                      boxShadow: DESK_COLORS.cardShadow,
                      padding: "18px 24px",
                      display: "flex",
                      alignItems: "center",
                      gap: 14,
                      opacity: tp.opacity,
                      transform: `translateY(${tp.y}px) rotate(${tp.rotate}deg)`,
                    }}
                  >
                    <DeskIcon name={tile.icon} size={34} color={DESK_COLORS.crimson} />
                    <span style={{ fontFamily: fonts.sans, fontSize: 28, fontWeight: 700, color: DESK_COLORS.ink }}>
                      {tile.label}
                    </span>
                  </div>
                );
              })}
          </div>
        ) : visualKind === "icon" ? (
          <div
            style={{
              width: 220,
              height: 220,
              borderRadius: 26,
              backgroundColor: DESK_COLORS.card,
              border: `2px solid ${DESK_COLORS.ink}`,
              boxShadow: "10px 10px 0 #141414",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 14,
              opacity: visualEnter.opacity,
              transform: `translateY(${visualEnter.y}px) rotate(${visualEnter.rotate}deg)`,
            }}
          >
            {resolvedAsset?.svg ? (
              <ResolvedAssetIcon
                asset={resolvedAsset}
                size={104}
                color={DESK_COLORS.crimson}
                accentColor={DESK_COLORS.ink}
                animation={scene.illustrationAnimation}
                delayFrames={swapFrame + 4}
                energy={energy}
              />
            ) : (
              <DeskIcon name={iconName} size={92} color={DESK_COLORS.crimson} strokeWidth={2.1} />
            )}
            {meta.icon_label ? (
              <span
                style={{
                  fontFamily: fonts.mono,
                  fontSize: 20,
                  fontWeight: 700,
                  color: DESK_COLORS.ink,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                }}
              >
                {String(meta.icon_label)}
              </span>
            ) : null}
          </div>
        ) : null}

        {statBadge && isSwapped ? (
          <div
            style={{
              fontFamily: fonts.sans,
              fontSize: 144,
              fontWeight: 900,
              letterSpacing: "-0.05em",
              color: DESK_COLORS.ink,
              transform: `scale(${interpolate(swapPop, [0, 1], [0.76, 1], CLAMP)})`,
            }}
          >
            {statBadge}
          </div>
        ) : null}
      </div>

      {/* White paper cutout summary pill */}
      {scene.body?.[0] ? (
        <div
          style={{
            backgroundColor: DESK_COLORS.card,
            border: `1.5px solid ${DESK_COLORS.cardBorder}`,
            boxShadow: DESK_COLORS.cardShadow,
            borderRadius: 10,
            padding: "16px 28px",
            opacity: pillEnter.opacity,
            transform: `translateY(${pillEnter.y}px) rotate(${pillEnter.rotate}deg)`,
          }}
        >
          <span
            style={{
              fontFamily: fonts.sans,
              fontSize: 34,
              fontWeight: 700,
              color: DESK_COLORS.ink,
              letterSpacing: "-0.02em",
            }}
          >
            {scene.body[0]}
          </span>
        </div>
      ) : null}
    </div>
  );
};

/** 2. REPO / DOC / PACKAGE CUTOUT CARD — Clean structured sheet with selectable ink highlight. */
export const DeskRepoCardScene: React.FC<{ scene: SceneSpec; resolvedAsset?: ResolvedAssetPayload }> = ({
  scene,
  resolvedAsset,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadDeskFonts();
  const meta = getMeta(scene);

  const card = paperCardEnter(frame, fps, 2, -0.8);
  const strip = paperCardEnter(frame, fps, 16, 0.7);
  const rows =
    scene.body && scene.body.length > 0
      ? scene.body
      : scene.steps && scene.steps.length > 0
        ? scene.steps
        : ["core/ — engine modules", "docs/ — specifications", "README.md — quick start"];
  const ink = scene.inkMarkup ?? "auto";
  const iconName = (meta.icon as string | undefined) ?? resolvedAsset?.lucideIcon ?? scene.icon ?? "git";

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", gap: 28 }}>
      <div
        style={{
          backgroundColor: DESK_COLORS.card,
          border: `1.5px solid ${DESK_COLORS.cardBorder}`,
          borderRadius: 16,
          boxShadow: DESK_COLORS.cardShadow,
          overflow: "hidden",
          opacity: card.opacity,
          transform: `translateY(${card.y}px) scale(${card.scale}) rotate(${card.rotate}deg)`,
        }}
      >
        <div
          style={{
            padding: "24px 28px",
            borderBottom: `1px solid ${DESK_COLORS.cardBorder}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: 14 }}>
            {resolvedAsset?.svg ? (
              <ResolvedAssetIcon
                asset={resolvedAsset}
                size={36}
                color={DESK_COLORS.ink}
                accentColor={DESK_COLORS.crimson}
                animation={scene.illustrationAnimation}
                delayFrames={4}
              />
            ) : (
              <DeskIcon name={iconName} size={34} color={DESK_COLORS.ink} />
            )}
            <span
              style={{
                fontFamily: fonts.sans,
                fontSize: 36,
                fontWeight: 800,
                color: DESK_COLORS.ink,
                letterSpacing: "-0.02em",
              }}
            >
              {scene.title}
            </span>
            {ink === "auto" || ink === "circle" ? (
              <InkCircle
                width={Math.min(540, Math.max(240, scene.title.length * 25 + 56))}
                height={76}
                delay={10}
                strokeWidth={5}
                style={{ position: "absolute", left: 26, top: -18 }}
              />
            ) : null}
          </div>
          <span
            style={{
              fontFamily: fonts.mono,
              fontSize: 20,
              color: DESK_COLORS.muted,
              border: `1px solid ${DESK_COLORS.cardBorder}`,
              borderRadius: 999,
              padding: "4px 14px",
            }}
          >
            {(meta.card_badge as string) || "Public"}
          </span>
        </div>

        <div
          style={{
            padding: "14px 28px",
            backgroundColor: "#FAF9F6",
            borderBottom: `1px solid ${DESK_COLORS.cardBorder}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontFamily: fonts.mono,
            fontSize: 21,
            color: DESK_COLORS.inkSoft,
          }}
        >
          <span>{(meta.branch_label as string) || "main • open source"}</span>
          <span style={{ color: DESK_COLORS.muted }}>{rows.length} items</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          {rows.slice(0, 5).map((row, idx) => {
            const p = deskSpring(frame, fps, 6 + idx * 4, 210, 22);
            const [left, right] = row.includes("—") ? row.split("—") : [row, ""];
            return (
              <div
                key={idx}
                style={{
                  padding: "18px 28px",
                  borderBottom: idx < rows.length - 1 ? `1px solid rgba(20,18,15,0.08)` : "none",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 16,
                  opacity: p,
                  transform: `translateX(${interpolate(p, [0, 1], [16, 0], CLAMP)}px)`,
                }}
              >
                <span style={{ fontFamily: fonts.mono, fontSize: 24, fontWeight: 600, color: DESK_COLORS.ink }}>
                  {left.trim()}
                </span>
                {right.trim() ? (
                  <span style={{ fontFamily: fonts.sans, fontSize: 22, color: DESK_COLORS.muted }}>{right.trim()}</span>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      {scene.sublabel ? (
        <div
          style={{
            backgroundColor: DESK_COLORS.card,
            border: `1.5px solid ${DESK_COLORS.cardBorder}`,
            borderRadius: 10,
            boxShadow: DESK_COLORS.cardShadow,
            padding: "18px 26px",
            opacity: strip.opacity,
            transform: `translateY(${strip.y}px) rotate(${strip.rotate}deg)`,
            display: "flex",
            flexDirection: "column",
            gap: 6,
          }}
        >
          <span style={{ fontFamily: fonts.sans, fontSize: 30, fontWeight: 700, color: DESK_COLORS.ink }}>
            {scene.sublabel}
          </span>
          {ink !== "none" ? (
            <InkUnderline width={Math.min(720, scene.sublabel.length * 16)} delay={20} strokeWidth={5} />
          ) : null}
        </div>
      ) : null}
    </div>
  );
};

/** 3. SUBJECT-DRIVEN DESKTOP MONITOR — Switches between code, inbox, chart, calendar, app, or real screenshot. */
export const DeskMonitorScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadDeskFonts();
  const meta = getMeta(scene);

  const enter = paperCardEnter(frame, fps, 2, 0);
  const screenKind =
    scene.screenKind ??
    (scene.screenshot
      ? "screenshot"
      : scene.code
        ? "code"
        : scene.bars && scene.bars.length > 0
          ? "chart"
          : "app");

  const items =
    scene.rows && scene.rows.length > 0
      ? scene.rows.map((r) => r.join("  •  "))
      : scene.body && scene.body.length > 0
        ? scene.body
        : scene.steps && scene.steps.length > 0
          ? scene.steps
          : ["Primary workspace active", "Real-time output"];

  const activeRow = Math.min(items.length - 1, Math.floor((frame / Math.max(1, fps * 0.8)) % Math.max(1, items.length)));
  const statusTag = (meta.status_tag as string) || (screenKind === "code" ? "VERIFIED" : "LIVE");
  const showOrb = scene.visualKind === "orb";

  const renderScreenBody = () => {
    if (screenKind === "screenshot" && scene.screenshot) {
      return <Img src={staticFile(scene.screenshot)} style={{ width: "100%", height: "auto", display: "block" }} />;
    }

    if (screenKind === "code") {
      const codeLines = (scene.code ? scene.code.split("\n") : items).slice(0, 7);
      const callout = meta.callout as string | undefined;
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 14, flex: 1, justifyContent: "center" }}>
          {callout ? (
            <div style={{ alignSelf: "flex-start" }}>
              <RedTapeBadge text={callout} delay={12} size={18} />
            </div>
          ) : null}
          <div
            style={{
              borderRadius: 10,
              backgroundColor: "#0D1117",
              border: "1px solid rgba(255,255,255,0.12)",
              padding: "20px 22px",
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            {codeLines.map((ln, idx) => {
              const lp = deskSpring(frame, fps, 4 + idx * 4, 220, 22);
              const isHighlight = ln.includes("ensures") || ln.includes("requires") || ln.includes("return") || idx === 1;
              return (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    gap: 16,
                    fontFamily: fonts.mono,
                    fontSize: 23,
                    opacity: lp,
                    backgroundColor: isHighlight ? "rgba(217, 43, 43, 0.22)" : "transparent",
                    padding: "4px 8px",
                    borderRadius: 4,
                  }}
                >
                  <span style={{ color: "rgba(255,255,255,0.35)", width: 26, textAlign: "right" }}>{idx + 1}</span>
                  <span style={{ color: isHighlight ? "#FCA5A5" : "#E5E7EB", fontWeight: isHighlight ? 700 : 500 }}>
                    {ln}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (screenKind === "chart") {
      const bars =
        scene.bars && scene.bars.length > 0
          ? scene.bars
          : ((meta.bars as Array<{ label: string; value: number; suffix?: string }>) ?? [
              { label: "Before", value: 35, suffix: "%" },
              { label: "After", value: 94, suffix: "%" },
            ]);
      const maxVal = Math.max(1, ...bars.map((b) => Number(b.value) || 1));
      return (
        <div
          style={{
            flex: 1,
            backgroundColor: "#FFFFFF",
            borderRadius: 12,
            padding: "26px 28px",
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-around",
            gap: 24,
            minHeight: 330,
          }}
        >
          {bars.slice(0, 5).map((b, idx) => {
            const p = deskSpring(frame, fps, 6 + idx * 5, 180, 20);
            const hPct = Math.max(12, Math.round((Number(b.value) / maxVal) * 200 * p));
            const isTop = Number(b.value) === maxVal;
            return (
              <div key={idx} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, flex: 1 }}>
                <span style={{ fontFamily: fonts.mono, fontSize: 22, fontWeight: 700, color: isTop ? DESK_COLORS.crimson : DESK_COLORS.ink }}>
                  {Math.round(Number(b.value) * p)}
                  {b.suffix ?? ""}
                </span>
                <div
                  style={{
                    width: "75%",
                    height: hPct,
                    borderRadius: "8px 8px 0 0",
                    backgroundColor: isTop ? DESK_COLORS.crimson : "#CBD5E1",
                  }}
                />
                <span style={{ fontFamily: fonts.sans, fontSize: 21, fontWeight: 700, color: DESK_COLORS.inkSoft }}>
                  {b.label}
                </span>
              </div>
            );
          })}
        </div>
      );
    }

    if (screenKind === "inbox") {
      return (
        <div
          style={{
            marginTop: 18,
            borderRadius: 12,
            backgroundColor: "#FFFFFF",
            padding: "18px 20px",
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          {items.slice(0, 4).map((row, idx) => {
            const isFocus = idx === 1 || (items.length === 1 && idx === 0);
            return (
              <div
                key={idx}
                style={{
                  position: "relative",
                  padding: "14px 16px",
                  borderBottom: idx < items.length - 1 ? "1px solid rgba(20,18,15,0.08)" : "none",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  fontFamily: fonts.sans,
                  fontSize: 24,
                  fontWeight: isFocus ? 800 : 500,
                  color: DESK_COLORS.ink,
                }}
              >
                <span>{row}</span>
                {isFocus ? (
                  <InkCircle width={260} height={64} delay={12} strokeWidth={5} style={{ position: "absolute", left: -8, top: -6 }} />
                ) : null}
              </div>
            );
          })}
        </div>
      );
    }

    if (screenKind === "calendar") {
      const days = ["MON", "TUE", "WED", "THU", "FRI"];
      return (
        <div style={{ marginTop: 18, borderRadius: 12, backgroundColor: "#FFFFFF", padding: "18px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontFamily: fonts.mono, fontSize: 19, color: DESK_COLORS.muted }}>
            {days.map((d, i) => (
              <span key={d} style={{ color: i === 2 ? DESK_COLORS.crimson : DESK_COLORS.muted, fontWeight: i === 2 ? 800 : 500 }}>
                {d}
              </span>
            ))}
          </div>
          {items.slice(0, 3).map((ev, idx) => {
            const p = deskSpring(frame, fps, 6 + idx * 5, 200, 22);
            return (
              <div
                key={idx}
                style={{
                  padding: "12px 16px",
                  borderRadius: 8,
                  backgroundColor: idx === 0 ? DESK_COLORS.crimsonSoft : "#EFF6FF",
                  borderLeft: `5px solid ${idx === 0 ? DESK_COLORS.crimson : DESK_COLORS.blue}`,
                  fontFamily: fonts.sans,
                  fontSize: 23,
                  fontWeight: 700,
                  color: DESK_COLORS.ink,
                  opacity: p,
                  transform: `translateX(${interpolate(p, [0, 1], [16, 0], CLAMP)}px)`,
                }}
              >
                {ev}
              </div>
            );
          })}
        </div>
      );
    }

    // Default clean "app" view (icon badge instead of forced Ultron orb)
    return (
      <>
        <div
          style={{
            marginTop: 18,
            borderRadius: 12,
            backgroundColor: "rgba(255, 255, 255, 0.96)",
            padding: "20px 22px",
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          {items.slice(0, 4).map((item, idx) => {
            const isFocus = idx === activeRow;
            return (
              <div
                key={idx}
                style={{
                  padding: "12px 16px",
                  borderRadius: 8,
                  backgroundColor: isFocus ? DESK_COLORS.crimsonSoft : "#F8F8F6",
                  border: `1.5px solid ${isFocus ? DESK_COLORS.crimson : "rgba(20,18,15,0.08)"}`,
                  fontFamily: fonts.sans,
                  fontSize: 26,
                  fontWeight: isFocus ? 800 : 600,
                  color: DESK_COLORS.ink,
                }}
              >
                {item}
              </div>
            );
          })}
        </div>

        {showOrb || scene.icon || meta.icon ? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", marginTop: 12 }}>
            {scene.inkMarkup !== "none" ? <InkDashedArrow width={180} height={58} delay={12} style={{ marginRight: 8 }} /> : null}
            {showOrb ? (
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: "50%",
                  background: "radial-gradient(circle at 40% 40%, #FDE68A 0%, #EF4444 45%, #450A0A 100%)",
                  border: "3px solid rgba(255,255,255,0.3)",
                }}
              />
            ) : (
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 14,
                  backgroundColor: "#FFFFFF",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <DeskIcon name={(meta.icon as string) || scene.icon || "zap"} size={34} color={DESK_COLORS.crimson} />
              </div>
            )}
          </div>
        ) : null}
      </>
    );
  };

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28 }}>
      <div
        style={{
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          opacity: enter.opacity,
          transform: `translateY(${enter.y}px) scale(${enter.scale})`,
        }}
      >
        <div
          style={{
            width: "100%",
            borderRadius: 20,
            padding: 16,
            backgroundColor: DESK_COLORS.bezel,
            boxShadow: "0 30px 70px rgba(0, 0, 0, 0.28)",
          }}
        >
          <div
            style={{
              position: "relative",
              borderRadius: 10,
              overflow: "hidden",
              minHeight: 440,
              background:
                screenKind === "code"
                  ? "#111318"
                  : screenKind === "inbox" || screenKind === "calendar" || screenKind === "chart"
                    ? "#F1F5F9"
                    : "radial-gradient(circle at 50% 35%, #1E3A8A 0%, #0F172A 72%)",
              padding: screenKind === "screenshot" ? 0 : "24px 26px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            {screenKind !== "screenshot" ? (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <span
                  style={{
                    fontFamily: fonts.mono,
                    fontSize: 19,
                    fontWeight: 700,
                    color:
                      screenKind === "inbox" || screenKind === "calendar" || screenKind === "chart"
                        ? DESK_COLORS.inkSoft
                        : "rgba(255,255,255,0.72)",
                  }}
                >
                  {scene.title.toUpperCase()}
                </span>
                <span
                  style={{
                    fontFamily: fonts.mono,
                    fontSize: 17,
                    color: "#FFFFFF",
                    backgroundColor: DESK_COLORS.crimson,
                    padding: "4px 12px",
                    borderRadius: 4,
                    fontWeight: 700,
                  }}
                >
                  {statusTag}
                </span>
              </div>
            ) : null}

            {renderScreenBody()}
          </div>
        </div>

        <div style={{ width: 22, height: 64, backgroundColor: "#1F2024" }} />
        <div style={{ width: 230, height: 14, borderRadius: 4, backgroundColor: "#161618" }} />
      </div>

      {scene.badge || scene.sublabel ? (
        <div style={{ alignSelf: "flex-start" }}>
          <RedTapeBadge text={scene.badge || scene.sublabel || scene.title} delay={10} />
        </div>
      ) : null}
    </div>
  );
};

/** 4. TERMINAL / WORKFLOW RUNNER — Keycaps and progress counter are both optional and subject-driven. */
export const DeskTerminalInstallScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const fonts = loadDeskFonts();
  const meta = getMeta(scene);

  const term = paperCardEnter(frame, fps, 4, -0.5);
  const showKeycaps =
    meta.show_keycaps !== undefined ? Boolean(meta.show_keycaps) : Boolean(scene.steps && scene.steps.length >= 2);
  const showProgress = meta.show_progress !== undefined ? Boolean(meta.show_progress) : true;
  const progressDoneLabel = (meta.progress_label as string) || "✓ Done";
  const progressActiveLabel = (meta.progress_active as string) || "Running...";

  const progressP = interpolate(frame, [8, Math.max(20, Math.round(durationInFrames * 0.72))], [0, 100], {
    ...CLAMP,
    easing: Easing.out(Easing.cubic),
  });
  const pct = Math.round(progressP);
  const isDone = pct >= 98;

  const lines = [
    ...(scene.command ? [`$ ${scene.command}`] : []),
    ...(scene.output && scene.output.length > 0
      ? scene.output
      : scene.body && scene.body.length > 0
        ? scene.body
        : ["[OK] Completed successfully."]),
  ];

  const keycaps = scene.steps && scene.steps.length >= 2 ? scene.steps.slice(0, 2) : ["Ctrl", "V"];
  const badges = (meta.badges as string[] | undefined) ?? [];

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", gap: 26 }}>
      {showKeycaps || showProgress ? (
        <div style={{ display: "flex", alignItems: "center", justifyContent: showKeycaps ? "space-between" : "flex-end", gap: 20 }}>
          {showKeycaps ? (
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              {keycaps.map((cap, idx) => {
                const press = deskSpring(frame, fps, 4 + idx * 6, 260, 18);
                return (
                  <React.Fragment key={cap}>
                    {idx > 0 ? (
                      <span style={{ fontFamily: fonts.mono, fontSize: 30, fontWeight: 700, color: DESK_COLORS.muted }}>+</span>
                    ) : null}
                    <div
                      style={{
                        minWidth: 78,
                        padding: "14px 22px",
                        borderRadius: 10,
                        backgroundColor: DESK_COLORS.card,
                        border: `2px solid ${DESK_COLORS.ink}`,
                        boxShadow: "0 6px 0 #141414",
                        fontFamily: fonts.mono,
                        fontSize: 30,
                        fontWeight: 800,
                        color: DESK_COLORS.ink,
                        textAlign: "center",
                        transform: `translateY(${interpolate(press, [0, 1], [-12, 0], CLAMP)}px)`,
                      }}
                    >
                      {cap}
                    </div>
                  </React.Fragment>
                );
              })}
            </div>
          ) : null}

          {showProgress ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
              <span
                style={{
                  fontFamily: fonts.mono,
                  fontSize: 52,
                  fontWeight: 800,
                  color: isDone ? DESK_COLORS.crimson : DESK_COLORS.ink,
                  lineHeight: 1,
                }}
              >
                {pct}%
              </span>
              <span
                style={{
                  fontFamily: fonts.sans,
                  fontSize: 28,
                  fontWeight: 800,
                  color: isDone ? DESK_COLORS.crimson : DESK_COLORS.muted,
                }}
              >
                {isDone ? progressDoneLabel : progressActiveLabel}
              </span>
            </div>
          ) : null}
        </div>
      ) : null}

      <div
        style={{
          backgroundColor: DESK_COLORS.darkPanel,
          borderRadius: 16,
          border: `1.5px solid ${DESK_COLORS.darkBorder}`,
          boxShadow: "0 28px 66px rgba(0,0,0,0.26)",
          overflow: "hidden",
          opacity: term.opacity,
          transform: `translateY(${term.y}px) rotate(${term.rotate}deg)`,
        }}
      >
        <div
          style={{
            padding: "14px 20px",
            backgroundColor: DESK_COLORS.darkPanelAlt,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", gap: 8 }}>
            <span style={{ width: 12, height: 12, borderRadius: "50%", backgroundColor: "#FF5F57" }} />
            <span style={{ width: 12, height: 12, borderRadius: "50%", backgroundColor: "#FEBC2E" }} />
            <span style={{ width: 12, height: 12, borderRadius: "50%", backgroundColor: "#28C840" }} />
          </div>
          <span style={{ fontFamily: fonts.mono, fontSize: 19, color: "rgba(255,255,255,0.55)" }}>{scene.title}</span>
          <span style={{ width: 38 }} />
        </div>

        <div style={{ padding: "24px 26px", display: "flex", flexDirection: "column", gap: 16 }}>
          {lines.slice(0, 5).map((ln, idx) => {
            const lineP = deskSpring(frame, fps, 6 + idx * 7, 220, 22);
            const isOk = ln.startsWith("[OK]") || ln.startsWith("[PROOF]") || ln.startsWith("Done");
            return (
              <div
                key={idx}
                style={{
                  fontFamily: fonts.mono,
                  fontSize: 24,
                  fontWeight: isOk ? 700 : 500,
                  color: isOk ? "#4ADE80" : ln.startsWith("$") ? "#FFFFFF" : "rgba(255,255,255,0.78)",
                  opacity: lineP,
                  transform: `translateY(${interpolate(lineP, [0, 1], [10, 0], CLAMP)}px)`,
                }}
              >
                {ln}
              </div>
            );
          })}
        </div>
      </div>

      {showProgress ? (
        <div style={{ width: "100%", height: 10, borderRadius: 99, backgroundColor: "rgba(20,18,15,0.10)", overflow: "hidden" }}>
          <div style={{ width: `${pct}%`, height: "100%", backgroundColor: DESK_COLORS.crimson }} />
        </div>
      ) : null}

      {badges.length > 0 ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
          {badges.slice(0, 4).map((b, i) => (
            <span
              key={i}
              style={{
                fontFamily: fonts.mono,
                fontSize: 20,
                fontWeight: 700,
                padding: "8px 16px",
                borderRadius: 6,
                backgroundColor: DESK_COLORS.card,
                border: `1.5px solid ${DESK_COLORS.cardBorder}`,
                color: DESK_COLORS.ink,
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
