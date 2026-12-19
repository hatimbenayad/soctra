import React from "react";
import { Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { SceneSpec } from "../../types";
import { InkCircle, InkDashedArrow, InkStrike, InkUnderline, RedTapeBadge } from "./ink";
import { DESK_COLORS, deskSpring, loadDeskFonts, paperCardEnter } from "./theme";

const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

/** 1. STRIKE & SWAP HERO — Old word slashed in red -> swaps to new hero + double underline + $0 cutout. */
export const DeskStrikeSwapScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const fonts = loadDeskFonts();

  const oldWord = scene.before?.[0] || scene.compareLeft?.[0] || "OLD WAY";
  const newWord = scene.title.toUpperCase();
  const swapFrame = Math.min(Math.round(fps * 1.15), Math.max(12, Math.round(durationInFrames * 0.36)));
  const isSwapped = frame >= swapFrame;

  const swapPop = isSwapped ? deskSpring(frame - swapFrame, fps, 0, 220, 18) : 0;
  const orbPulse = 1 + Math.sin(frame / 10) * 0.035;
  const pillEnter = paperCardEnter(frame, fps, swapFrame + 6, -0.6);

  const statBadge =
    scene.number !== undefined ? `${scene.prefix ?? ""}${scene.number}${scene.suffix ?? ""}` : null;

  return (
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 34,
      }}
    >
      {/* Strike -> Swap Main Title */}
      <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center" }}>
        {!isSwapped ? (
          <div style={{ position: "relative", display: "inline-block" }}>
            <div
              style={{
                fontFamily: fonts.sans,
                fontSize: 112,
                fontWeight: 900,
                letterSpacing: "-0.04em",
                color: DESK_COLORS.ink,
                lineHeight: 0.96,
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
              <InkStrike width={Math.max(280, oldWord.length * 64)} height={54} delay={6} strokeWidth={12} />
            </div>
          </div>
        ) : (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 6,
              transform: `scale(${interpolate(swapPop, [0, 1], [0.86, 1], CLAMP)})`,
            }}
          >
            <div
              style={{
                fontFamily: fonts.sans,
                fontSize: newWord.length > 10 ? 86 : 114,
                fontWeight: 900,
                letterSpacing: "-0.04em",
                color: DESK_COLORS.ink,
                lineHeight: 0.96,
                textAlign: "center",
              }}
            >
              {newWord}
            </div>
            <InkUnderline width={Math.min(680, Math.max(260, newWord.length * 52))} double delay={swapFrame + 2} />
          </div>
        )}
      </div>

      {/* Tactile circular dark emblem/orb + optional giant $0 stat beside it */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 44 }}>
        <div
          style={{
            width: statBadge && isSwapped ? 270 : 320,
            height: statBadge && isSwapped ? 270 : 320,
            borderRadius: "50%",
            background: isSwapped
              ? "radial-gradient(circle at 42% 38%, #FFD89B 0%, #FF6B35 34%, #B91C1C 68%, #180808 100%)"
              : "radial-gradient(circle at 46% 44%, #7F1D1D 0%, #3B0A0A 55%, #09090B 100%)",
            boxShadow: isSwapped
              ? "0 26px 60px rgba(217, 43, 43, 0.34), inset 0 0 40px rgba(255,215,150,0.35)"
              : "0 22px 50px rgba(0, 0, 0, 0.28), inset 0 0 32px rgba(217, 43, 43, 0.25)",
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
              color: "rgba(255,255,255,0.88)",
              textTransform: "uppercase",
            }}
          >
            {isSwapped ? "ACTIVE" : "IDLE"}
          </span>
        </div>

        {statBadge && isSwapped ? (
          <div
            style={{
              fontFamily: fonts.sans,
              fontSize: 148,
              fontWeight: 900,
              letterSpacing: "-0.05em",
              color: DESK_COLORS.ink,
              transform: `scale(${interpolate(swapPop, [0, 1], [0.75, 1], CLAMP)})`,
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

/** 2. GITHUB / WEB REPO CUTOUT CARD — Clean repo tree with hand-drawn red oval + attribution strip. */
export const DeskRepoCardScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadDeskFonts();

  const card = paperCardEnter(frame, fps, 2, -0.8);
  const strip = paperCardEnter(frame, fps, 16, 0.7);
  const rows =
    scene.body && scene.body.length > 0
      ? scene.body
      : scene.steps && scene.steps.length > 0
        ? scene.steps
        : ["src/core — main engine", "configs/ — local presets", "README.md — quick start"];

  return (
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 28,
      }}
    >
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
        {/* Repo Header */}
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
            <span
              style={{
                width: 34,
                height: 34,
                borderRadius: "50%",
                backgroundColor: "#141414",
                color: "#FFFFFF",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: fonts.mono,
                fontSize: 18,
                fontWeight: 700,
              }}
            >
              GH
            </span>
            <span
              style={{
                fontFamily: fonts.sans,
                fontSize: 38,
                fontWeight: 800,
                color: DESK_COLORS.ink,
                letterSpacing: "-0.02em",
              }}
            >
              {scene.title}
            </span>
            <InkCircle
              width={Math.min(540, Math.max(240, scene.title.length * 26 + 56))}
              height={76}
              delay={10}
              strokeWidth={5}
              style={{ position: "absolute", left: 26, top: -18 }}
            />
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
            Public
          </span>
        </div>

        {/* Branch bar */}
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
          <span>main • open source</span>
          <span style={{ color: DESK_COLORS.muted }}>{rows.length} modules</span>
        </div>

        {/* File / feature rows */}
        <div style={{ display: "flex", flexDirection: "column" }}>
          {rows.slice(0, 5).map((row, idx) => {
            const p = deskSpring(frame, fps, 6 + idx * 4, 210, 22);
            const [left, right] = row.includes("—") ? row.split("—") : [row, "verified"];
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
                <span style={{ fontFamily: fonts.sans, fontSize: 22, color: DESK_COLORS.muted }}>
                  {right.trim()}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Stacked paper attribution / footnote cutout with red underline */}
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
          <InkUnderline width={Math.min(720, scene.sublabel.length * 16)} delay={20} strokeWidth={5} />
        </div>
      ) : null}
    </div>
  );
};

/** 3. DESKTOP MONITOR STAGE — Minimal black monitor showing live app/code UI + red tape label. */
export const DeskMonitorScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadDeskFonts();

  const enter = paperCardEnter(frame, fps, 2, 0);
  const items =
    scene.rows && scene.rows.length > 0
      ? scene.rows.map((r) => r.join("  •  "))
      : scene.body && scene.body.length > 0
        ? scene.body
        : scene.steps && scene.steps.length > 0
          ? scene.steps
          : ["127.0.0.1 ONLY", "Local process active", "Zero data leaves PC"];

  const activeRow = Math.min(items.length - 1, Math.floor((frame / Math.max(1, fps * 0.75)) % Math.max(1, items.length)));

  return (
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 30,
      }}
    >
      {/* Monitor Chassis */}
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
          {/* Screen Content */}
          <div
            style={{
              position: "relative",
              borderRadius: 10,
              overflow: "hidden",
              minHeight: 440,
              background: "radial-gradient(circle at 50% 35%, #1E3A8A 0%, #0F172A 72%)",
              padding: "26px 28px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            {scene.screenshot ? (
              <Img src={staticFile(scene.screenshot)} style={{ width: "100%", height: "auto", display: "block" }} />
            ) : (
              <>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span style={{ fontFamily: fonts.mono, fontSize: 20, color: "rgba(255,255,255,0.68)" }}>
                    {scene.title.toUpperCase()}
                  </span>
                  <span
                    style={{
                      fontFamily: fonts.mono,
                      fontSize: 18,
                      color: "#FFFFFF",
                      backgroundColor: DESK_COLORS.crimson,
                      padding: "4px 12px",
                      borderRadius: 4,
                      fontWeight: 700,
                    }}
                  >
                    LOCAL
                  </span>
                </div>

                {/* Inner app card */}
                <div
                  style={{
                    marginTop: 22,
                    borderRadius: 12,
                    backgroundColor: "rgba(255, 255, 255, 0.96)",
                    padding: "20px 22px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 14,
                    boxShadow: "0 14px 36px rgba(0,0,0,0.35)",
                  }}
                >
                  {items.slice(0, 4).map((item, idx) => {
                    const isFocus = idx === activeRow;
                    return (
                      <div
                        key={idx}
                        style={{
                          position: "relative",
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

                {/* Dashed red arrow pointing to corner agent orb */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", marginTop: 14 }}>
                  <InkDashedArrow width={200} height={64} delay={12} style={{ marginRight: 8 }} />
                  <div
                    style={{
                      width: 68,
                      height: 68,
                      borderRadius: "50%",
                      background: "radial-gradient(circle at 40% 40%, #FDE68A 0%, #EF4444 45%, #450A0A 100%)",
                      border: "3px solid rgba(255,255,255,0.3)",
                      boxShadow: "0 0 28px rgba(239,68,68,0.65)",
                    }}
                  />
                </div>
              </>
            )}
          </div>
        </div>

        {/* Minimal monitor neck + foot */}
        <div style={{ width: 22, height: 68, backgroundColor: "#1F2024" }} />
        <div style={{ width: 230, height: 14, borderRadius: 4, backgroundColor: "#161618" }} />
      </div>

      {/* Bottom solid red tape label */}
      <div style={{ alignSelf: "flex-start" }}>
        <RedTapeBadge text={scene.badge || scene.sublabel || scene.title} delay={10} />
      </div>
    </div>
  );
};

/** 4. KEYCAPS + TERMINAL INSTALL — 3D Ctrl+V keycaps, dark CLI stream, and 0%->100% Installed counter. */
export const DeskTerminalInstallScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const fonts = loadDeskFonts();

  const term = paperCardEnter(frame, fps, 4, -0.5);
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
        : ["[OK] Dependencies synced locally", "[OK] Models cached on disk", "Done. Ready to run."]),
  ];

  const keycaps = scene.steps && scene.steps.length >= 2 ? scene.steps.slice(0, 2) : ["Ctrl", "V"];

  return (
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 28,
      }}
    >
      {/* Top row: 3D keycaps + 0%->100% crimson install status */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 20 }}>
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
            {isDone ? "✓ Installed" : "Installing..."}
          </span>
        </div>
      </div>

      {/* Dark Terminal Card */}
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
          <span style={{ fontFamily: fonts.mono, fontSize: 19, color: "rgba(255,255,255,0.55)" }}>
            {scene.title}
          </span>
          <span style={{ width: 38 }} />
        </div>

        <div style={{ padding: "24px 26px", display: "flex", flexDirection: "column", gap: 16 }}>
          {lines.slice(0, 5).map((ln, idx) => {
            const lineP = deskSpring(frame, fps, 6 + idx * 7, 220, 22);
            const isOk = ln.startsWith("[OK]") || ln.startsWith("Done");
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

      {/* Progress bar strip */}
      <div style={{ width: "100%", height: 10, borderRadius: 99, backgroundColor: "rgba(20,18,15,0.10)", overflow: "hidden" }}>
        <div style={{ width: `${pct}%`, height: "100%", backgroundColor: DESK_COLORS.crimson }} />
      </div>
    </div>
  );
};
