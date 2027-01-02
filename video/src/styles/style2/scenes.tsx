import React from "react";
import { fitText } from "@remotion/layout-utils";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { activeIndex } from "../../anim";
import { ResolvedAssetIcon } from "../../components/ResolvedAssetIcon";
import { CUSTOM_SCENE_REGISTRY } from "../../custom/registry";
import { ComposableMotionScene } from "../../motion";
import type { ResolvedAssetPayload, SceneSpec } from "../../types";
import { maskRise, ruleDrawProgress, smoothSpring } from "./animations";
import { CoralStarburst, GeometricFlow, ThinRule } from "./graphics";
import { BrowserMockup, FloatingScreenshot, SmartphoneMockup } from "./media";
import { loadStyle2Fonts, STYLE2 } from "./theme";
import { EditorialLabel, KineticPhraseReveal, MixedWeightHeadline } from "./typography";

interface WordToken {
  word: string;
  bold: boolean;
}

/** Tokenize title with **multi word bold** spans BEFORE splitting into balanced lines so ** never breaks across lines. */
function tokenizeAndBreak(text: string, maxPerLine = 3, accentKeywords: string[] = []): { word: string; bold: boolean }[][] {
  const kwSet = new Set(accentKeywords.map((k) => k.toLowerCase().replace(/[^a-z0-9]/g, "")).filter(Boolean));
  const rawLines = text.includes("\n") ? text.split("\n").map((s) => s.trim()).filter(Boolean) : null;

  const tokenizeSegment = (segStr: string): WordToken[] => {
    const tokens: WordToken[] = [];
    const parts = segStr.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
    const hasMarkers = segStr.includes("**");
    for (const part of parts) {
      const isBoldSpan = part.startsWith("**") && part.endsWith("**");
      const inner = isBoldSpan ? part.slice(2, -2) : part;
      for (const w of inner.trim().split(/\s+/).filter(Boolean)) {
        const clean = w.toLowerCase().replace(/[^a-z0-9]/g, "");
        tokens.push({ word: w, bold: isBoldSpan || (!hasMarkers && kwSet.has(clean)) });
      }
    }
    if (!hasMarkers && kwSet.size === 0 && tokens.length > 0) {
      tokens[tokens.length - 1] = { ...tokens[tokens.length - 1], bold: true };
    }
    return tokens;
  };

  if (rawLines) {
    return rawLines.map(tokenizeSegment);
  }
  const all = tokenizeSegment(text);
  if (all.length <= 2) return [all];
  const lines: WordToken[][] = [];
  for (let i = 0; i < all.length; i += maxPerLine) {
    lines.push(all.slice(i, i + maxPerLine));
  }
  return lines;
}

function tokensToMarkedLines(tokenLines: WordToken[][]): string[] {
  return tokenLines.map((ln) => ln.map((t) => (t.bold ? `**${t.word}**` : t.word)).join(" "));
}

function autoBreakLines(text: string, maxPerLine = 3): string[] {
  return tokensToMarkedLines(tokenizeAndBreak(text, maxPerLine));
}

/** Layout 1: Centered full-screen mixed-weight statement + coral starburst or resolved SVG asset. */
const CenteredStatementScene: React.FC<{ scene: SceneSpec; resolvedAsset?: ResolvedAssetPayload }> = ({
  scene,
  resolvedAsset,
}) => {
  const { fps } = useVideoConfig();
  const lines = autoBreakLines(scene.title, 3);
  const size = lines.length >= 3 ? 96 : 114;
  const revealFrame =
    scene.revealTime !== undefined ? Math.max(0, Math.round((scene.revealTime - scene.start) * fps)) : undefined;

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        alignItems: "center",
        paddingTop: 32,
        paddingBottom: 24,
        boxSizing: "border-box",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 26 }}>
        {resolvedAsset?.svg ? (
          <ResolvedAssetIcon
            asset={resolvedAsset}
            size={92}
            color={STYLE2.colors.ink}
            accentColor={STYLE2.colors.coral}
            animation={scene.illustrationAnimation}
            delayFrames={2}
          />
        ) : (
          <CoralStarburst size={84} delay={0} />
        )}
        {scene.badge ? <EditorialLabel text={scene.badge} delay={4} align="center" /> : null}
      </div>

      <MixedWeightHeadline
        lines={lines}
        size={size}
        delay={6}
        align="center"
        accentKeywords={scene.revealWord ? [scene.revealWord] : []}
        revealFrame={revealFrame}
      />

      <div style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center", gap: 20 }}>
        <ThinRule delay={16} coral />
        {scene.body?.length ? (
          <KineticPhraseReveal text={scene.body.join(" · ")} size={42} delay={18} align="center" muted />
        ) : null}
      </div>
    </div>
  );
};

/** Layout 2: Asymmetric editorial composition (top bar, left headline, offset right accent). */
const AsymmetricEditorialScene: React.FC<{ scene: SceneSpec; resolvedAsset?: ResolvedAssetPayload }> = ({
  scene,
  resolvedAsset,
}) => {
  const { fps } = useVideoConfig();
  const lines = autoBreakLines(scene.title, 2);
  const revealFrame =
    scene.revealTime !== undefined ? Math.max(0, Math.round((scene.revealTime - scene.start) * fps)) : undefined;
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        paddingTop: 24,
        paddingBottom: 24,
        boxSizing: "border-box",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <EditorialLabel text={scene.badge || "EDITORIAL"} delay={0} />
          {resolvedAsset?.svg ? (
            <ResolvedAssetIcon
              asset={resolvedAsset}
              size={68}
              color={STYLE2.colors.ink}
              accentColor={STYLE2.colors.coral}
              animation={scene.illustrationAnimation}
              delayFrames={4}
            />
          ) : (
            <CoralStarburst size={62} delay={4} />
          )}
        </div>
        <ThinRule delay={4} />
      </div>

      <MixedWeightHeadline
        lines={lines}
        size={lines.length >= 3 ? 102 : 120}
        delay={6}
        align="left"
        accentKeywords={scene.revealWord ? [scene.revealWord] : []}
        revealFrame={revealFrame}
      />

      <div style={{ paddingLeft: 180, display: "flex", flexDirection: "column", gap: 18 }}>
        <ThinRule delay={16} coral thickness={2} />
        {scene.body?.length ? (
          <KineticPhraseReveal text={scene.body.join("\n")} size={42} delay={18} muted />
        ) : null}
      </div>
    </div>
  );
};

/** Layout 3: Oversized Studio Number (`Space Grotesk`) + thin coral bar + muted label. */
const OversizedStatScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadStyle2Fonts();

  const target = scene.number !== undefined ? scene.number : scene.stats?.[0]?.value ?? 0;
  const prefix = scene.prefix || scene.stats?.[0]?.prefix || "";
  const suffix = scene.suffix || scene.stats?.[0]?.suffix || "";
  const p = smoothSpring(frame, fps, 4, 34);
  const current = Number.isInteger(target)
    ? Math.round(interpolate(p, [0, 1], [0, target]))
    : Number(interpolate(p, [0, 1], [0, target]).toFixed(1));
  const finalStr = `${prefix}${target.toLocaleString("en-US")}`;
  const { fontSize } = fitText({
    text: finalStr,
    withinWidth: STYLE2.safeBox.width - (suffix ? 240 : 40),
    fontFamily: fonts.display,
    fontWeight: "700",
  });
  const heroSize = Math.max(STYLE2.typeScale.hero, Math.min(fontSize, 320));
  const barW = ruleDrawProgress(frame, 8, 28);

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        paddingTop: 28,
        paddingBottom: 24,
        boxSizing: "border-box",
      }}
    >
      <EditorialLabel text={scene.badge || scene.title} delay={0} />

      <div style={{ width: "100%" }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 18, flexWrap: "wrap" }}>
          <span
            style={{
              fontFamily: fonts.display,
              fontSize: heroSize,
              fontWeight: 700,
              lineHeight: 0.88,
              letterSpacing: -heroSize * 0.045,
              fontVariantNumeric: "tabular-nums",
              color: STYLE2.colors.ink,
            }}
          >
            {prefix}
            {current.toLocaleString("en-US")}
          </span>
          {suffix ? (
            <span style={{ fontFamily: fonts.sans, fontSize: 68, fontWeight: 300, color: STYLE2.colors.coral }}>
              {suffix}
            </span>
          ) : null}
        </div>
        <div style={{ marginTop: 34, width: "100%", height: 3, backgroundColor: STYLE2.colors.hairline }}>
          <div style={{ width: `${barW * 100}%`, height: "100%", backgroundColor: STYLE2.colors.coral }} />
        </div>
      </div>

      <KineticPhraseReveal
        text={scene.body?.length ? scene.body.join(" · ") : scene.title}
        size={46}
        delay={18}
        muted
      />
    </div>
  );
};

/** Layout 4: Product / UI Mockup Showcase (`browser`, `phone`, or real `screenshot`). */
const MockupShowcaseScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const lines = autoBreakLines(scene.title, 3);
  const mockupKind = scene.mockup || (scene.screenshot ? "screenshot" : "browser");

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        paddingTop: 24,
        paddingBottom: 20,
        boxSizing: "border-box",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        <EditorialLabel text={scene.badge || "INTERFACE"} delay={0} />
        <MixedWeightHeadline lines={lines} size={74} delay={4} />
      </div>

      <div style={{ width: "100%", display: "flex", justifyContent: mockupKind === "phone" ? "center" : "flex-start" }}>
        {mockupKind === "phone" ? (
          <SmartphoneMockup
            title={scene.sublabel || "Preview"}
            screenshot={scene.screenshot}
            items={scene.body?.length ? scene.body : scene.steps ?? []}
            delay={10}
          />
        ) : mockupKind === "screenshot" && scene.screenshot ? (
          <FloatingScreenshot src={scene.screenshot} alt={scene.title} delay={10} />
        ) : (
          <BrowserMockup
            url={scene.sublabel || "local://soctra"}
            screenshot={scene.screenshot}
            accentTitle={scene.badge}
            lines={scene.steps?.length ? scene.steps : scene.body?.length ? scene.body : [scene.title]}
            delay={10}
          />
        )}
      </div>

      {scene.body?.length ? (
        <KineticPhraseReveal text={scene.body[0]} size={38} delay={20} muted />
      ) : (
        <div />
      )}
    </div>
  );
};

/** Layout 5: Concept Diagram (`GeometricFlow` hairline sequence + typography). */
const ConceptDiagramScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const steps = scene.steps ?? [];
  const active = activeIndex(frame / Math.max(1, durationInFrames), steps.length, 0.18, 0.94);

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        paddingTop: 24,
        paddingBottom: 24,
        boxSizing: "border-box",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        <EditorialLabel text={scene.badge || "ARCHITECTURE"} delay={0} />
        <MixedWeightHeadline lines={autoBreakLines(scene.title, 3)} size={78} delay={4} />
      </div>

      <GeometricFlow steps={steps} activeIndex={active} />

      <ThinRule delay={20} />
    </div>
  );
};

/** Layout 6: Two-column Swiss Hairline Comparison (`before` vs `after`). */
const VisualComparisonScene: React.FC<{ scene: SceneSpec }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadStyle2Fonts();
  const leftItems = scene.compareLeft ?? scene.before ?? ["Manual workflow"];
  const rightItems = scene.compareRight ?? scene.after ?? ["Automated local flow"];
  const rightP = maskRise(frame, fps, 14, 40);

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        paddingTop: 24,
        paddingBottom: 24,
        boxSizing: "border-box",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        <EditorialLabel text={scene.badge || "COMPARISON"} delay={0} />
        <MixedWeightHeadline lines={autoBreakLines(scene.title, 3)} size={80} delay={4} />
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 36,
          width: "100%",
          borderTop: `1.5px solid ${STYLE2.colors.hairline}`,
          borderBottom: `1.5px solid ${STYLE2.colors.hairline}`,
          padding: "36px 0",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <span style={{ fontFamily: fonts.mono, fontSize: 24, color: STYLE2.colors.muted, fontWeight: 600 }}>
            BEFORE
          </span>
          {leftItems.map((item, i) => (
            <div key={i} style={{ fontFamily: fonts.sans, fontSize: 38, fontWeight: 300, color: STYLE2.colors.muted }}>
              {item}
            </div>
          ))}
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 18,
            borderLeft: `2px solid ${STYLE2.colors.coral}`,
            paddingLeft: 28,
            opacity: rightP.opacity,
            transform: `translateY(${rightP.y}px)`,
          }}
        >
          <span style={{ fontFamily: fonts.mono, fontSize: 24, color: STYLE2.colors.coral, fontWeight: 700 }}>
            AFTER
          </span>
          {rightItems.map((item, i) => (
            <div key={i} style={{ fontFamily: fonts.sans, fontSize: 38, fontWeight: 700, color: STYLE2.colors.ink }}>
              {item}
            </div>
          ))}
        </div>
      </div>

      <KineticPhraseReveal text={scene.body?.join(" · ") || ""} size={38} delay={22} muted />
    </div>
  );
};

export const Style2SceneRenderer: React.FC<{
  scene: SceneSpec;
  index: number;
  resolvedAssets?: Record<string, ResolvedAssetPayload>;
  audioEnvelope?: number[];
}> = ({ scene, index, resolvedAssets, audioEnvelope }) => {
  const resolvedAsset = scene.illustrationId ? resolvedAssets?.[scene.illustrationId] : undefined;
  const fonts = loadStyle2Fonts();
  if (scene.type === "custom_motion") {
    const CustomComp = scene.customId ? CUSTOM_SCENE_REGISTRY[scene.customId] : undefined;
    if (CustomComp) {
      return <CustomComp scene={scene} resolvedAssets={resolvedAssets} audioEnvelope={audioEnvelope} />;
    }
    return (
      <ComposableMotionScene
        scene={scene}
        resolvedAssets={resolvedAssets}
        audioEnvelope={audioEnvelope}
        palette={{
          bg: STYLE2.colors.bg,
          surface: STYLE2.colors.surface,
          ink: STYLE2.colors.ink,
          muted: STYLE2.colors.muted,
          accent: STYLE2.colors.coral,
          accentInk: STYLE2.colors.coralInk,
          border: STYLE2.colors.hairline,
          sansFont: fonts.display,
          serifFont: fonts.sans,
          monoFont: fonts.mono,
        }}
      />
    );
  }
  const layout = scene.layout;
  if (layout === "mockup" || scene.mockup || scene.screenshot) {
    return <MockupShowcaseScene scene={scene} />;
  }
  if (layout === "compare" || scene.type === "split" || scene.compareLeft || scene.before) {
    return <VisualComparisonScene scene={scene} />;
  }
  if (layout === "asymmetric") {
    return <AsymmetricEditorialScene scene={scene} resolvedAsset={resolvedAsset} />;
  }
  if (scene.type === "big_number" || scene.type === "stat") {
    return <OversizedStatScene scene={scene} />;
  }
  if (scene.type === "diagram") {
    return <ConceptDiagramScene scene={scene} />;
  }
  return index % 2 === 0 ? (
    <CenteredStatementScene scene={scene} resolvedAsset={resolvedAsset} />
  ) : (
    <AsymmetricEditorialScene scene={scene} resolvedAsset={resolvedAsset} />
  );
};
