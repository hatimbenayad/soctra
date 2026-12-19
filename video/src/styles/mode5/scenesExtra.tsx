import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { SceneSpec } from "../../types";
import { InkCircle, InkCrossX, InkUnderline, RedTapeBadge } from "./ink";
import { DESK_COLORS, deskSpring, loadDeskFonts, paperCardEnter } from "./theme";

const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

/** 5. TORN PAPER CODE SNIPPETS + RED X — Stacked torn strips crossed out, or printed guide prompt box. */
export const DeskTornPaperScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadDeskFonts();

  const snippets =
    scene.before && scene.before.length > 0
      ? scene.before
      : scene.body && scene.body.length > 0
        ? scene.body
        : ["git clone repo && uv sync", "pip install --extra voice", "API_KEY=sk-xxxxxxxxxxxx"];

  const showGuide = Boolean(scene.code);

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
          <RedTapeBadge text={scene.badge || "THE PROMPT"} delay={8} size={22} />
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
    <div
      style={{
        position: "relative",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 24,
      }}
    >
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

      {/* Giant crimson pen X slashing over the intimidating code snippets */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          pointerEvents: "none",
        }}
      >
        <InkCrossX size={420} delay={16} strokeWidth={18} />
      </div>
    </div>
  );
};

/** 6. 1 x KEY CARD — Big "1 x KEY" typographic anchor + masked .env input + red FREE stamp. */
export const DeskKeyCardScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadDeskFonts();

  const card = paperCardEnter(frame, fps, 2, -0.5);
  const envEnter = paperCardEnter(frame, fps, 10, 0.4);
  const keyText = scene.command || "API_KEY=local-free-••••••••";
  const typedLen = Math.min(keyText.length, Math.max(4, Math.floor((frame - 8) * 1.4)));
  const shownKey = keyText.slice(0, typedLen);

  return (
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 36,
      }}
    >
      {/* Printed instruction card */}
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
          <div style={{ fontFamily: fonts.sans, fontSize: 26, color: DESK_COLORS.inkSoft }}>
            {scene.body[0]}
          </div>
        ) : null}
        <InkUnderline width={240} delay={14} strokeWidth={5} />
      </div>

      {/* Big "1 x KEY" + Dark .env key bar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 26,
          opacity: envEnter.opacity,
          transform: `translateY(${envEnter.y}px)`,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", minWidth: 110 }}>
          <span style={{ fontFamily: fonts.sans, fontSize: 132, fontWeight: 900, color: DESK_COLORS.ink, lineHeight: 0.85 }}>
            {scene.number ?? 1}
          </span>
          <span style={{ fontFamily: fonts.mono, fontSize: 20, fontWeight: 700, color: DESK_COLORS.muted }}>
            {scene.suffix || "KEY"}
          </span>
        </div>

        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 12 }}>
          <span style={{ fontFamily: fonts.mono, fontSize: 20, color: DESK_COLORS.muted }}>
            {scene.sublabel || "~/.soctra/config.toml"}
          </span>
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
            {shownKey}
          </div>
          <div style={{ alignSelf: "flex-end", marginTop: 4 }}>
            <RedTapeBadge text={scene.badge || "FREE"} delay={18} size={26} />
          </div>
        </div>
      </div>
    </div>
  );
};

/** 7. LOCAL FALLBACK DIAGRAM — Monitor with Cloud->Local switch, offline toast, red X & red circle. */
export const DeskFallbackDiagramScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadDeskFonts();

  const enter = paperCardEnter(frame, fps, 2, 0);
  const offline = frame >= Math.round(fps * 0.7);
  const toastP = offline ? deskSpring(frame - Math.round(fps * 0.7), fps, 0, 220, 20) : 0;

  const cloudLabel = scene.compareLeft?.[0] || scene.before?.[0] || "CLOUD API";
  const localLabel = scene.compareRight?.[0] || scene.after?.[0] || "LOCAL ENGINE";
  const bottomNote = scene.sublabel || "no internet needed";

  return (
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 24,
      }}
    >
      {/* Cloud node above monitor */}
      <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 16 }}>
        <div
          style={{
            padding: "14px 26px",
            borderRadius: 999,
            backgroundColor: DESK_COLORS.card,
            border: `2px solid ${DESK_COLORS.cardBorder}`,
            fontFamily: fonts.mono,
            fontSize: 24,
            fontWeight: 700,
            color: offline ? DESK_COLORS.muted : DESK_COLORS.ink,
            opacity: offline ? 0.5 : 1,
          }}
        >
          {cloudLabel} • {offline ? "OFFLINE" : "ONLINE"}
        </div>
        {offline ? (
          <InkCrossX size={94} delay={Math.round(fps * 0.7)} strokeWidth={9} style={{ position: "absolute", left: "36%", top: -18 }} />
        ) : null}
      </div>

      {/* Monitor with Local CPU chip circled in red */}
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
            background: "radial-gradient(circle at 32% 50%, #1D4ED8 0%, #0F172A 72%)",
            padding: "30px 32px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-around",
          }}
        >
          {/* Left glowing orb */}
          <div
            style={{
              width: 150,
              height: 150,
              borderRadius: "50%",
              background: "radial-gradient(circle at 40% 38%, #FEF08A 0%, #EA580C 44%, #7F1D1D 80%, #111 100%)",
              boxShadow: "0 0 42px rgba(234,88,12,0.5)",
            }}
          />

          {/* Right LOCAL CPU node with animated red InkCircle */}
          <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 112,
                height: 112,
                borderRadius: 18,
                border: "3px solid #FFFFFF",
                backgroundColor: "rgba(255,255,255,0.12)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: fonts.mono,
                fontSize: 28,
                fontWeight: 800,
                color: "#FFFFFF",
              }}
            >
              CPU
            </div>
            <span style={{ fontFamily: fonts.mono, fontSize: 24, fontWeight: 700, color: "#FFFFFF" }}>
              {localLabel}
            </span>
            <InkCircle width={270} height={210} delay={Math.round(fps * 0.9)} strokeWidth={7} style={{ position: "absolute", top: -28, left: -40 }} />
          </div>
        </div>

        {/* OS Offline Toast popping in */}
        {offline ? (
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
            <div style={{ fontFamily: fonts.sans, fontSize: 22, fontWeight: 700, color: "#FFFFFF" }}>
              No internet access
            </div>
            <div style={{ fontFamily: fonts.mono, fontSize: 18, color: "#F87171" }}>
              Switched to local model
            </div>
          </div>
        ) : null}
      </div>

      {/* Bottom red-underlined takeaway */}
      <div style={{ alignSelf: "flex-start", marginTop: 18, display: "flex", flexDirection: "column", gap: 4 }}>
        <span style={{ fontFamily: fonts.sans, fontSize: 40, fontWeight: 800, color: DESK_COLORS.ink }}>
          {bottomNote}
        </span>
        <InkUnderline width={Math.min(540, bottomNote.length * 22)} double delay={Math.round(fps * 1.1)} strokeWidth={6} />
      </div>
    </div>
  );
};

/** 8. SOCIAL / COMMENT-TO-LINK CTA — Bold keyword + red underline + dark social preview card. */
export const DeskSocialCtaScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadDeskFonts();

  const card = paperCardEnter(frame, fps, 6, 0);
  const keyword = scene.revealWord || scene.title;
  const linkText = scene.body?.[0] || "github.com/hatimbenayad/soctra";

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
      {/* Big CTA Headline with Crimson Double Underline */}
      <div style={{ display: "flex", alignItems: "baseline", gap: 18, flexWrap: "wrap" }}>
        <span style={{ fontFamily: fonts.sans, fontSize: 54, fontWeight: 800, color: DESK_COLORS.ink }}>
          {scene.sublabel || "Check"}
        </span>
        <div style={{ display: "inline-flex", flexDirection: "column" }}>
          <span
            style={{
              fontFamily: fonts.serif,
              fontStyle: "italic",
              fontSize: 82,
              color: DESK_COLORS.crimson,
              lineHeight: 0.95,
            }}
          >
            “{keyword}”
          </span>
          <InkUnderline width={Math.max(200, keyword.length * 36)} double delay={6} strokeWidth={6} />
        </div>
      </div>

      {/* Dark Social / Resource Preview Card */}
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
          <span style={{ fontFamily: fonts.sans, fontSize: 28, fontWeight: 700, color: "#FFFFFF" }}>
            {scene.title}
          </span>
          <RedTapeBadge text={scene.badge || "OPEN SOURCE"} delay={10} size={18} />
        </div>

        {/* Highlighted Link Strip with hand-drawn red circle */}
        <div
          style={{
            position: "relative",
            backgroundColor: DESK_COLORS.darkPanelAlt,
            borderRadius: 12,
            padding: "20px 22px",
            border: "1px solid rgba(255,255,255,0.12)",
          }}
        >
          <div style={{ fontFamily: fonts.mono, fontSize: 26, fontWeight: 700, color: "#FFFFFF" }}>
            {linkText}
          </div>
          {scene.body?.[1] ? (
            <div style={{ marginTop: 8, fontFamily: fonts.sans, fontSize: 22, color: "rgba(255,255,255,0.68)" }}>
              {scene.body[1]}
            </div>
          ) : null}
          <InkCircle width={560} height={82} delay={16} strokeWidth={5} style={{ position: "absolute", left: 10, top: 2 }} />
        </div>
      </div>
    </div>
  );
};
