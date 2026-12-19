import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { SceneSpec } from "../../types";
import { DeskIcon } from "./icons";
import { InkCircle, InkCrossX, InkUnderline, RedTapeBadge } from "./ink";
import { DESK_COLORS, deskSpring, loadDeskFonts, paperCardEnter } from "./theme";

const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

function getMeta(scene: SceneSpec): Record<string, any> {
  return (scene.deskMeta as Record<string, any>) || {};
}

/** 5. TORN PAPER SNIPPETS / GUIDE SHEET — Stacked strips with selectable ink markup or printed guide card. */
export const DeskTornPaperScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadDeskFonts();

  const snippets =
    scene.before && scene.before.length > 0
      ? scene.before
      : scene.body && scene.body.length > 0
        ? scene.body
        : ["Manual step 1", "Manual step 2", "Manual step 3"];

  const showGuide = Boolean(scene.code);
  const ink = scene.inkMarkup ?? "auto";

  if (showGuide) {
    const g = paperCardEnter(frame, fps, 4, -0.5);
    return (
      <div style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: "center" }}>
        <div
          style={{
            backgroundColor: DESK_COLORS.card,
            border: `1.5px solid ${DESK_COLORS.cardBorder}`,
            borderRadius: 12,
            boxShadow: DESK_COLORS.cardShadow,
            padding: "28px 30px",
            opacity: g.opacity,
            transform: `translateY(${g.y}px) scale(${g.scale}) rotate(${g.rotate}deg)`,
            display: "flex",
            flexDirection: "column",
            gap: 20,
          }}
        >
          <div style={{ fontFamily: fonts.sans, fontSize: 40, fontWeight: 900, color: DESK_COLORS.ink }}>
            {scene.title}
          </div>
          <RedTapeBadge text={scene.badge || "THE BLUEPRINT"} delay={8} size={22} />
          <div
            style={{
              backgroundColor: "#FAF8F3",
              border: `2px solid ${DESK_COLORS.crimson}`,
              borderRadius: 8,
              padding: "22px 24px",
              fontFamily: fonts.mono,
              fontSize: 23,
              lineHeight: 1.48,
              color: DESK_COLORS.ink,
              whiteSpace: "pre-wrap",
            }}
          >
            {scene.code}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ position: "relative", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", gap: 24 }}>
      {snippets.slice(0, 3).map((snip, idx) => {
        const tilt = idx % 2 === 0 ? -1.4 : 1.1;
        const enter = paperCardEnter(frame, fps, 2 + idx * 5, tilt);
        return (
          <div
            key={idx}
            style={{
              backgroundColor: DESK_COLORS.card,
              borderTop: "3px dashed rgba(20,18,15,0.16)",
              borderBottom: "3px dashed rgba(20,18,15,0.16)",
              borderLeft: `1.5px solid ${DESK_COLORS.cardBorder}`,
              borderRight: `1.5px solid ${DESK_COLORS.cardBorder}`,
              boxShadow: DESK_COLORS.cardShadow,
              padding: "24px 28px",
              opacity: enter.opacity,
              transform: `translateY(${enter.y}px) rotate(${enter.rotate}deg)`,
            }}
          >
            <div style={{ fontFamily: fonts.mono, fontSize: 25, fontWeight: 600, color: DESK_COLORS.inkSoft }}>
              {snip}
            </div>
          </div>
        );
      })}

      {ink === "auto" || ink === "cross_x" ? (
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
          <InkCrossX size={420} delay={16} strokeWidth={18} />
        </div>
      ) : null}
    </div>
  );
};

/** 6. METRIC / CONFIG CALLOUT CARD — Subject-agnostic big number + typed config/formula bar + custom stamp. */
export const DeskKeyCardScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadDeskFonts();
  const meta = getMeta(scene);

  const card = paperCardEnter(frame, fps, 2, -0.5);
  const envEnter = paperCardEnter(frame, fps, 10, 0.4);
  const barText = scene.command || scene.body?.[1] || "";
  const typedLen = Math.min(barText.length, Math.max(4, Math.floor((frame - 8) * 1.4)));
  const shownBar = barText.slice(0, typedLen);
  const stampText = (meta.stamp as string | undefined) ?? scene.badge;

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", gap: 36 }}>
      <div
        style={{
          backgroundColor: DESK_COLORS.card,
          border: `1.5px solid ${DESK_COLORS.cardBorder}`,
          borderRadius: 14,
          boxShadow: DESK_COLORS.cardShadow,
          padding: "26px 30px",
          opacity: card.opacity,
          transform: `translateY(${card.y}px) rotate(${card.rotate}deg)`,
          display: "flex",
          flexDirection: "column",
          gap: 10,
        }}
      >
        <div style={{ fontFamily: fonts.sans, fontSize: 38, fontWeight: 800, color: DESK_COLORS.ink }}>
          {scene.title}
        </div>
        {scene.body?.[0] ? (
          <div style={{ fontFamily: fonts.sans, fontSize: 26, color: DESK_COLORS.inkSoft }}>{scene.body[0]}</div>
        ) : null}
        {scene.inkMarkup !== "none" ? <InkUnderline width={260} delay={14} strokeWidth={5} /> : null}
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 26,
          opacity: envEnter.opacity,
          transform: `translateY(${envEnter.y}px)`,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", minWidth: 120 }}>
          <span style={{ fontFamily: fonts.sans, fontSize: 128, fontWeight: 900, color: DESK_COLORS.ink, lineHeight: 0.85 }}>
            {scene.prefix ?? ""}
            {scene.number ?? 1}
          </span>
          <span style={{ fontFamily: fonts.mono, fontSize: 20, fontWeight: 700, color: DESK_COLORS.muted, marginTop: 6 }}>
            {scene.suffix || "STEP"}
          </span>
        </div>

        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 12 }}>
          {scene.sublabel ? (
            <span style={{ fontFamily: fonts.mono, fontSize: 20, color: DESK_COLORS.muted }}>{scene.sublabel}</span>
          ) : null}
          {barText ? (
            <div
              style={{
                backgroundColor: DESK_COLORS.darkPanel,
                borderRadius: 12,
                padding: "22px 24px",
                boxShadow: "0 18px 40px rgba(0,0,0,0.22)",
                fontFamily: fonts.mono,
                fontSize: 26,
                fontWeight: 600,
                color: "#FFFFFF",
              }}
            >
              {shownBar}
            </div>
          ) : null}
          {stampText ? (
            <div style={{ alignSelf: "flex-end", marginTop: 4 }}>
              <RedTapeBadge text={stampText} delay={18} size={24} />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

/** 7. UNIVERSAL ARCHITECTURE / COMPARISON DIAGRAM — All nodes, icons, and optional alert toast are subject-driven. */
export const DeskFallbackDiagramScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadDeskFonts();
  const meta = getMeta(scene);
  const diag = (meta.diagram as Record<string, any>) || {};

  const enter = paperCardEnter(frame, fps, 2, 0);
  const triggerFrame = Math.round(fps * 0.65);
  const active = frame >= triggerFrame;
  const toastP = active ? deskSpring(frame - triggerFrame, fps, 0, 220, 20) : 0;

  const topLabel = (diag.top_label as string | undefined) ?? scene.compareLeft?.[0] ?? scene.before?.[0];
  const topStatus = (diag.top_status as string | undefined) ?? (active ? "BYPASSED" : "LEGACY");
  const crossTop = diag.cross_top !== undefined ? Boolean(diag.cross_top) : Boolean(topLabel);

  const leftNode = (diag.left_node as string | undefined) ?? scene.steps?.[0] ?? "INPUT";
  const leftSub = (diag.left_sub as string | undefined) ?? "";
  const leftIcon = (diag.left_icon as string | undefined) ?? "layers";

  const rightNode = (diag.right_node as string | undefined) ?? scene.compareRight?.[0] ?? scene.after?.[0] ?? scene.steps?.[1] ?? "VERIFIED";
  const rightSub = (diag.right_sub as string | undefined) ?? "";
  const rightIcon = (diag.right_icon as string | undefined) ?? scene.icon ?? "shield";
  const circleRight = diag.circle_right !== undefined ? Boolean(diag.circle_right) : true;

  const toastTitle = diag.toast_title as string | undefined;
  const toastSub = diag.toast_sub as string | undefined;
  const bottomNote = scene.sublabel || scene.title;

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 24 }}>
      {/* Optional Top Legacy/External Node */}
      {topLabel ? (
        <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              padding: "14px 26px",
              borderRadius: 999,
              backgroundColor: DESK_COLORS.card,
              border: `2px solid ${DESK_COLORS.cardBorder}`,
              fontFamily: fonts.mono,
              fontSize: 23,
              fontWeight: 700,
              color: active && crossTop ? DESK_COLORS.muted : DESK_COLORS.ink,
              opacity: active && crossTop ? 0.55 : 1,
            }}
          >
            {topLabel}
            {topStatus ? ` • ${topStatus}` : ""}
          </div>
          {active && crossTop ? (
            <InkCrossX size={90} delay={triggerFrame} strokeWidth={9} style={{ position: "absolute", left: "38%", top: -16 }} />
          ) : null}
        </div>
      ) : null}

      {/* Monitor Diagram Canvas */}
      <div
        style={{
          position: "relative",
          width: "100%",
          borderRadius: 20,
          padding: 16,
          backgroundColor: DESK_COLORS.bezel,
          boxShadow: "0 28px 64px rgba(0,0,0,0.26)",
          opacity: enter.opacity,
          transform: `scale(${enter.scale})`,
        }}
      >
        <div
          style={{
            borderRadius: 10,
            minHeight: 350,
            background: "radial-gradient(circle at 30% 50%, #1E293B 0%, #0B1120 75%)",
            padding: "30px 28px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 18,
          }}
        >
          {/* Left Source Node */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
            {scene.visualKind === "orb" ? (
              <div
                style={{
                  width: 132,
                  height: 132,
                  borderRadius: "50%",
                  background: "radial-gradient(circle at 40% 38%, #FEF08A 0%, #EA580C 44%, #7F1D1D 80%, #111 100%)",
                }}
              />
            ) : (
              <div
                style={{
                  width: 108,
                  height: 108,
                  borderRadius: 20,
                  border: "2px solid rgba(255,255,255,0.28)",
                  backgroundColor: "rgba(255,255,255,0.08)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <DeskIcon name={leftIcon} size={50} color="#E2E8F0" />
              </div>
            )}
            <span style={{ fontFamily: fonts.mono, fontSize: 22, fontWeight: 700, color: "#FFFFFF", textAlign: "center" }}>
              {leftNode}
            </span>
            {leftSub ? (
              <span style={{ fontFamily: fonts.sans, fontSize: 18, color: "rgba(255,255,255,0.62)", textAlign: "center" }}>
                {leftSub}
              </span>
            ) : null}
          </div>

          {/* Dashed Connector */}
          <svg width={110} height={24} viewBox="0 0 110 24" style={{ flexShrink: 0 }}>
            <line x1={6} y1={12} x2={98} y2={12} stroke="#F87171" strokeWidth={4} strokeDasharray="9 7" />
            <circle cx={100} cy={12} r={6} fill="#F87171" />
          </svg>

          {/* Right Target / Verified Node */}
          <div style={{ position: "relative", flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
            <div
              style={{
                width: 112,
                height: 112,
                borderRadius: 20,
                border: "3px solid #FFFFFF",
                backgroundColor: "rgba(255,255,255,0.14)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <DeskIcon name={rightIcon} size={52} color="#FFFFFF" />
            </div>
            <span style={{ fontFamily: fonts.mono, fontSize: 22, fontWeight: 700, color: "#FFFFFF", textAlign: "center" }}>
              {rightNode}
            </span>
            {rightSub ? (
              <span style={{ fontFamily: fonts.sans, fontSize: 18, color: "#FCA5A5", textAlign: "center" }}>
                {rightSub}
              </span>
            ) : null}
            {circleRight ? (
              <InkCircle width={260} height={210} delay={triggerFrame + 6} strokeWidth={7} style={{ position: "absolute", top: -22 }} />
            ) : null}
          </div>
        </div>

        {/* Optional Status Toast (only rendered if script supplies toast_title) */}
        {active && toastTitle ? (
          <div
            style={{
              position: "absolute",
              right: 28,
              bottom: -26,
              backgroundColor: "#1F2024",
              border: "1.5px solid rgba(255,255,255,0.16)",
              borderRadius: 12,
              padding: "14px 22px",
              boxShadow: "0 18px 40px rgba(0,0,0,0.45)",
              opacity: toastP,
              transform: `translateY(${interpolate(toastP, [0, 1], [18, 0], CLAMP)}px)`,
            }}
          >
            <div style={{ fontFamily: fonts.sans, fontSize: 22, fontWeight: 700, color: "#FFFFFF" }}>{toastTitle}</div>
            {toastSub ? <div style={{ fontFamily: fonts.mono, fontSize: 18, color: "#F87171" }}>{toastSub}</div> : null}
          </div>
        ) : null}
      </div>

      {/* Bottom red-underlined takeaway */}
      <div style={{ alignSelf: "flex-start", marginTop: toastTitle ? 18 : 6, display: "flex", flexDirection: "column", gap: 4 }}>
        <span style={{ fontFamily: fonts.sans, fontSize: 38, fontWeight: 800, color: DESK_COLORS.ink }}>{bottomNote}</span>
        {scene.inkMarkup !== "none" ? (
          <InkUnderline width={Math.min(580, bottomNote.length * 21)} double delay={triggerFrame + 10} strokeWidth={6} />
        ) : null}
      </div>
    </div>
  );
};

/** 8. SOCIAL / RESOURCE CTA — Adapts cleanly to links, repos, comments, or sign-offs. */
export const DeskSocialCtaScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadDeskFonts();

  const card = paperCardEnter(frame, fps, 6, 0);
  const keyword = scene.revealWord || scene.title;
  const linkText = scene.body?.[0] || scene.title;

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", gap: 28 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 18, flexWrap: "wrap" }}>
        <span style={{ fontFamily: fonts.sans, fontSize: 52, fontWeight: 800, color: DESK_COLORS.ink }}>
          {scene.sublabel || "Explore"}
        </span>
        <div style={{ display: "inline-flex", flexDirection: "column" }}>
          <span
            style={{
              fontFamily: fonts.serif,
              fontStyle: "italic",
              fontSize: 80,
              color: DESK_COLORS.crimson,
              lineHeight: 0.95,
            }}
          >
            “{keyword}”
          </span>
          {scene.inkMarkup !== "none" ? (
            <InkUnderline width={Math.max(200, keyword.length * 36)} double delay={6} strokeWidth={6} />
          ) : null}
        </div>
      </div>

      <div
        style={{
          backgroundColor: DESK_COLORS.darkPanel,
          borderRadius: 20,
          border: `1.5px solid ${DESK_COLORS.darkBorder}`,
          boxShadow: "0 28px 66px rgba(0,0,0,0.28)",
          padding: "28px 30px",
          opacity: card.opacity,
          transform: `translateY(${card.y}px) scale(${card.scale})`,
          display: "flex",
          flexDirection: "column",
          gap: 22,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontFamily: fonts.sans, fontSize: 28, fontWeight: 700, color: "#FFFFFF" }}>{scene.title}</span>
          <RedTapeBadge text={scene.badge || "RESOURCE"} delay={10} size={18} />
        </div>

        <div
          style={{
            position: "relative",
            backgroundColor: DESK_COLORS.darkPanelAlt,
            borderRadius: 12,
            padding: "20px 22px",
            border: "1px solid rgba(255,255,255,0.12)",
          }}
        >
          <div style={{ fontFamily: fonts.mono, fontSize: 26, fontWeight: 700, color: "#FFFFFF" }}>{linkText}</div>
          {scene.body?.[1] ? (
            <div style={{ marginTop: 8, fontFamily: fonts.sans, fontSize: 22, color: "rgba(255,255,255,0.68)" }}>
              {scene.body[1]}
            </div>
          ) : null}
          {scene.inkMarkup !== "none" ? (
            <InkCircle width={560} height={82} delay={16} strokeWidth={5} style={{ position: "absolute", left: 10, top: 2 }} />
          ) : null}
        </div>
      </div>
    </div>
  );
};
