import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { maskRise, ruleDrawProgress } from "./animations";
import { loadStyle2Fonts, STYLE2 } from "./theme";

/** Small tracked uppercase supporting label paired with a thin coral horizontal line. */
export const EditorialLabel: React.FC<{
  text: string;
  delay?: number;
  align?: "left" | "center";
  accent?: boolean;
}> = ({ text, delay = 0, align = "left", accent = true }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadStyle2Fonts();
  const ruleP = ruleDrawProgress(frame, delay, 16);
  const rise = maskRise(frame, fps, delay + 2, 24);

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: align === "center" ? "center" : "flex-start",
        gap: 18,
      }}
    >
      <div
        style={{
          width: 44 * ruleP,
          height: 2.5,
          backgroundColor: accent ? STYLE2.colors.coral : STYLE2.colors.ink,
        }}
      />
      <span
        style={{
          fontFamily: fonts.mono,
          fontSize: STYLE2.typeScale.label,
          fontWeight: 600,
          letterSpacing: "0.14em",
          textTransform: "uppercase",
          color: STYLE2.colors.muted,
          opacity: rise.opacity,
          transform: `translateY(${rise.y}px)`,
        }}
      >
        {text}
      </span>
    </div>
  );
};

interface TextSegment {
  text: string;
  bold: boolean;
}

/**
 * Splits a line containing optional **bold** markers into mixed-weight spans.
 * If no markers are present, alternates emphasis on key nouns/last clause cleanly.
 */
function parseMixedSegments(line: string, highlightWords: Set<string>): TextSegment[] {
  if (line.includes("**")) {
    const parts = line.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
    return parts.map((p) =>
      p.startsWith("**") && p.endsWith("**")
        ? { text: p.slice(2, -2), bold: true }
        : { text: p, bold: false }
    );
  }
  const words = line.split(" ");
  return words.map((w, i) => {
    const clean = w.toLowerCase().replace(/[^a-z0-9]/g, "");
    const bold = highlightWords.has(clean) || (highlightWords.size === 0 && (words.length <= 2 || i === words.length - 1));
    return { text: (i > 0 ? " " : "") + w, bold };
  });
}

/**
 * Mixed-weight headline: contrasts light (300) and heavy (800) Inter/Space Grotesk
 * weights inside the same sentence with staggered clip-mask line reveals.
 */
export const MixedWeightHeadline: React.FC<{
  lines: string[];
  size?: number;
  delay?: number;
  align?: "left" | "center";
  accentKeywords?: string[];
  revealFrame?: number;
  useDisplayFont?: boolean;
}> = ({
  lines,
  size = STYLE2.typeScale.h1,
  delay = 4,
  align = "left",
  accentKeywords = [],
  revealFrame,
  useDisplayFont = true,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadStyle2Fonts();
  const kwSet = new Set(accentKeywords.map((k) => k.toLowerCase().replace(/[^a-z0-9]/g, "")).filter(Boolean));
  const revealActive = revealFrame === undefined || frame >= revealFrame;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: align === "center" ? "center" : "flex-start",
        textAlign: align,
        gap: Math.round(size * 0.08),
        width: "100%",
      }}
    >
      {lines.map((line, idx) => {
        const rise = maskRise(frame, fps, delay + idx * 5, size * 1.15);
        const segs = parseMixedSegments(line, kwSet);
        return (
          <div key={idx} style={{ overflow: "hidden", paddingBottom: Math.round(size * 0.1) }}>
            <div
              style={{
                fontFamily: useDisplayFont ? fonts.display : fonts.sans,
                fontSize: size,
                lineHeight: 0.98,
                letterSpacing: -size * 0.035,
                color: STYLE2.colors.ink,
                transform: `translateY(${rise.y}px)`,
                opacity: rise.opacity,
              }}
            >
              {segs.map((seg, sIdx) => {
                const normSeg = seg.text.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
                const matchesKeyword =
                  kwSet.size > 0 &&
                  (kwSet.has(normSeg) ||
                    seg.text
                      .trim()
                      .split(/\s+/)
                      .some((tok) => kwSet.has(tok.toLowerCase().replace(/[^a-z0-9]/g, ""))));
                return (
                  <span
                    key={sIdx}
                    style={{
                      fontWeight: seg.bold ? 700 : 300,
                      color: seg.bold && matchesKeyword && revealActive ? STYLE2.colors.coral : STYLE2.colors.ink,
                    }}
                  >
                    {seg.text}
                  </span>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};

/** Kinetic phrase line with smooth clip-mask reveal for secondary/body copy. */
export const KineticPhraseReveal: React.FC<{
  text: string;
  size?: number;
  delay?: number;
  align?: "left" | "center";
  muted?: boolean;
}> = ({ text, size = STYLE2.typeScale.body, delay = 14, align = "left", muted = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadStyle2Fonts();
  const rise = maskRise(frame, fps, delay, size * 0.9);

  return (
    <div style={{ overflow: "hidden", width: "100%", textAlign: align }}>
      <div
        style={{
          fontFamily: fonts.sans,
          fontSize: size,
          fontWeight: muted ? 400 : 500,
          lineHeight: 1.24,
          letterSpacing: -0.6,
          color: muted ? STYLE2.colors.muted : STYLE2.colors.ink,
          transform: `translateY(${rise.y}px)`,
          opacity: rise.opacity,
        }}
      >
        {text}
      </div>
    </div>
  );
};
