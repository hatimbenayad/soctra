import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { CreatorCodeAnnotation, CreatorInsertLine } from "../../types";
import { EASE_IN_OUT_CUBIC } from "../../motion";
import { SketchArrowCallout, SketchBox, SketchOval } from "./SketchAnnotations";
import { CREATOR_CLAMP, MODE7_COLORS, MODE7_FONTS } from "./theme";

const KEYWORDS = new Set([
  "async", "await", "break", "case", "catch", "class", "const", "continue", "default", "delete",
  "do", "else", "export", "extends", "false", "finally", "for", "from", "function", "if",
  "import", "in", "instanceof", "interface", "let", "new", "null", "of", "private", "public",
  "return", "static", "super", "switch", "this", "throw", "true", "try", "type", "typeof",
  "undefined", "var", "void", "while", "yield", "def", "elif", "pass", "raise", "with", "as",
  "int", "str", "bool", "None", "True", "False", "print",
]);

const TOKEN_RE =
  /(\/\/.*$|#.*$|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`|\b\d+(?:\.\d+)?\b|[A-Za-z_$][A-Za-z0-9_$]*|[{}()[\].,:;=<>!+\-*/&|?]+)/g;

const tokenColor = (token: string, nextToken: string | undefined): string => {
  if (token.startsWith("//") || token.startsWith("#")) return MODE7_COLORS.syntaxComment;
  if (/^["'`]/.test(token)) return MODE7_COLORS.syntaxString;
  if (/^\d/.test(token)) return MODE7_COLORS.syntaxNumber;
  if (KEYWORDS.has(token)) return MODE7_COLORS.syntaxKeyword;
  if (/^[A-Z]/.test(token)) return MODE7_COLORS.syntaxType;
  if (nextToken === "(") return MODE7_COLORS.syntaxFunction;
  if (/^[{}()[\].,:;=<>!+\-*/&|?]+$/.test(token)) return MODE7_COLORS.syntaxPunctuation;
  return MODE7_COLORS.ideText;
};

const HighlightedLine: React.FC<{ text: string }> = ({ text }) => {
  const parts: React.ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  const re = new RegExp(TOKEN_RE.source, "g");
  let k = 0;
  while ((match = re.exec(text)) !== null) {
    if (match.index > last) parts.push(<span key={`t-${k++}`}>{text.slice(last, match.index)}</span>);
    const token = match[0];
    const ahead = text.slice(re.lastIndex).trimStart().startsWith("(") ? "(" : undefined;
    parts.push(
      <span key={`t-${k++}`} style={{ color: tokenColor(token, ahead) }}>
        {token}
      </span>,
    );
    last = re.lastIndex;
  }
  if (last < text.length) parts.push(<span key={`t-${k++}`}>{text.slice(last)}</span>);
  return <>{parts}</>;
};

type DisplayLine = {
  lineNo: number;
  text: string;
  inserted: boolean;
  delaySec: number;
};

export interface CodeBlockProps {
  code?: string | null;
  language?: string | null;
  badge?: string | null;
  highlightLines?: number[];
  insertLines?: CreatorInsertLine[];
  codeAnnotations?: CreatorCodeAnnotation[];
  width?: number;
  height?: number;
  fontSize?: number;
  lineHeight?: number;
  dimUnfocused?: boolean;
  showLineNumbers?: boolean;
  style?: React.CSSProperties;
}

export const CodeBlock: React.FC<CodeBlockProps> = ({
  code,
  language,
  badge,
  highlightLines = [],
  insertLines = [],
  codeAnnotations = [],
  width = 920,
  height = 720,
  fontSize = 26,
  lineHeight = 46,
  dimUnfocused = true,
  showLineNumbers = true,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const now = frame / fps;

  const headerH = badge ? 84 : 44;
  const padY = 20;
  const gutter = showLineNumbers ? 62 : 20;

  const baseLines = (code || "console.log('Hello, creator!');").split("\n");
  const insertsByAfter = new Map<number, CreatorInsertLine[]>();
  for (const ins of insertLines) {
    const list = insertsByAfter.get(ins.afterLine) || [];
    list.push(ins);
    insertsByAfter.set(ins.afterLine, list);
  }

  const display: DisplayLine[] = [];
  for (let i = 0; i < baseLines.length; i++) {
    display.push({ lineNo: i + 1, text: baseLines[i], inserted: false, delaySec: 0 });
    const ins = insertsByAfter.get(i + 1) || [];
    for (const item of ins) {
      display.push({ lineNo: i + 1, text: item.text, inserted: true, delaySec: item.delaySec ?? 0.8 });
    }
  }

  const visibleDisplay = display.filter((d) => !d.inserted || now >= d.delaySec);
  const revealedInserts = visibleDisplay.filter((d) => d.inserted);
  const activeSet = new Set<number>(highlightLines);
  for (const d of revealedInserts) activeSet.add(d.lineNo);
  const insertCenter = revealedInserts.length ? visibleDisplay.findIndex((d) => d.inserted) : -1;

  const visibleH = height - headerH;
  const totalH = visibleDisplay.length * lineHeight + padY * 2;
  const maxScroll = Math.max(0, totalH - visibleH);
  const focusIdx =
    insertCenter >= 0
      ? insertCenter
      : highlightLines.length
        ? Math.max(0, highlightLines[0] - 1)
        : 0;
  const desiredScroll = Math.min(
    maxScroll,
    Math.max(0, padY + focusIdx * lineHeight - visibleH * 0.35),
  );
  const scrollY = interpolate(frame, [0, Math.min(28, Math.max(1, fps))], [0, desiredScroll], {
    ...CREATOR_CLAMP,
    easing: EASE_IN_OUT_CUBIC,
  });

  return (
    <div
      style={{
        position: "relative",
        width,
        height,
        backgroundColor: MODE7_COLORS.ideSurface,
        border: `2px solid ${MODE7_COLORS.ideBorder}`,
        borderRadius: 16,
        overflow: "hidden",
        boxShadow: "0 26px 60px rgba(0,0,0,0.45)",
        fontFamily: MODE7_FONTS.mono,
        ...style,
      }}
    >
      {/* IDE title bar */}
      <div
        style={{
          height: headerH,
          display: "flex",
          alignItems: "center",
          gap: 14,
          padding: "0 22px",
          backgroundColor: "#1F2124",
          borderBottom: `1px solid ${MODE7_COLORS.ideBorder}`,
        }}
      >
        <div style={{ display: "flex", gap: 7 }}>
          {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => (
            <div key={c} style={{ width: 11, height: 11, borderRadius: "50%", backgroundColor: c }} />
          ))}
        </div>
        <span style={{ color: MODE7_COLORS.ideMuted, fontSize: 18, fontFamily: MODE7_FONTS.mono }}>
          {language || "index.ts"}
        </span>
        {badge ? (
          <span
            style={{
              marginLeft: "auto",
              backgroundColor: badge.startsWith("❌") ? "rgba(220,38,38,0.22)" : "rgba(59,130,246,0.22)",
              color: badge.startsWith("❌") ? "#FCA5A5" : "#93C5FD",
              padding: "6px 14px",
              borderRadius: 8,
              fontFamily: MODE7_FONTS.sans,
              fontWeight: 800,
              fontSize: 20,
            }}
          >
            {badge}
          </span>
        ) : null}
      </div>

      {/* Scrolling code viewport */}
      <div
        style={{
          position: "relative",
          height: visibleH,
          overflow: "hidden",
          transform: `translateY(${-scrollY}px)`,
        }}
      >
        {visibleDisplay.map((d, idx) => {
          const reveal = d.inserted
            ? interpolate(now, [d.delaySec, d.delaySec + 0.28], [0, 1], CREATOR_CLAMP)
            : 1;
          const isActive = activeSet.size === 0 || activeSet.has(d.lineNo);
          const nearInsert = insertCenter >= 0 && Math.abs(idx - insertCenter) <= 2 && !activeSet.has(d.lineNo);
          const dim = dimUnfocused && ((activeSet.size > 0 && !isActive) || nearInsert);
          const top = padY + idx * lineHeight;

          return (
            <div
              key={`${d.lineNo}-${idx}-${d.inserted ? "ins" : "base"}`}
              style={{
                position: "absolute",
                top,
                left: 0,
                right: 0,
                height: lineHeight * reveal,
                display: "flex",
                alignItems: "center",
                paddingLeft: 18,
                backgroundColor: d.inserted
                  ? `rgba(59,130,246,${0.18 * reveal})`
                  : isActive && activeSet.size > 0
                    ? "rgba(255,255,255,0.035)"
                    : "transparent",
                borderLeft: d.inserted ? `4px solid ${MODE7_COLORS.blueBrush}` : "4px solid transparent",
                opacity: dim ? 0.4 : reveal,
                filter: dim ? "blur(1.1px)" : undefined,
                overflow: "hidden",
              }}
            >
              {showLineNumbers ? (
                <span
                  style={{
                    width: gutter - 18,
                    color: MODE7_COLORS.ideMuted,
                    fontSize: fontSize - 6,
                    textAlign: "right",
                    paddingRight: 16,
                    userSelect: "none",
                  }}
                >
                  {d.lineNo}
                </span>
              ) : null}
              <span style={{ fontSize, whiteSpace: "pre", letterSpacing: "-0.01em" }}>
                <HighlightedLine text={d.text} />
              </span>
            </div>
          );
        })}

        {/* Line-anchored hand-drawn annotations (indices follow visible rows after inserts) */}
        {codeAnnotations.map((ann, i) => {
          const rawStart = visibleDisplay.findIndex((d) => d.lineNo === ann.line);
          const endLine = ann.endLine ?? ann.line;
          let rawEnd = -1;
          for (let j = visibleDisplay.length - 1; j >= 0; j--) {
            if (visibleDisplay[j].lineNo === endLine) {
              rawEnd = j;
              break;
            }
          }
          const startIdx = Math.max(0, rawStart < 0 ? visibleDisplay.length - 1 : rawStart);
          const endIdx = Math.max(startIdx, rawEnd < 0 ? startIdx : rawEnd);
          const span = endIdx - startIdx + 1;
          const top = padY + startIdx * lineHeight;
          const delaySec = ann.delaySec ?? 0.5;
          const left = gutter + 14;
          if (ann.kind === "box") {
            return (
              <SketchBox
                key={`ann-${i}`}
                width={width - left - 24}
                height={span * lineHeight + 12}
                delaySec={delaySec}
                style={{ left, top: top - 6 }}
              />
            );
          }
          if (ann.kind === "oval") {
            return (
              <SketchOval
                key={`ann-${i}`}
                width={Math.min(520, width - left - 60)}
                height={lineHeight + 26}
                delaySec={delaySec}
                style={{ left: left + 30, top: top - 13 }}
              />
            );
          }
          const side = ann.side || "right";
          const arrowLeft = side === "left" ? 12 : Math.max(left + 40, width - 250);
          const arrowTop =
            side === "top"
              ? top - 112
              : side === "bottom"
                ? padY + endIdx * lineHeight + lineHeight - 2
                : top - 34;
          return (
            <SketchArrowCallout
              key={`ann-${i}`}
              width={220}
              height={110}
              direction={side === "left" ? "right" : side === "bottom" ? "up" : "down"}
              label={ann.label}
              delaySec={delaySec}
              style={{ left: arrowLeft, top: arrowTop }}
            />
          );
        })}
      </div>
    </div>
  );
};
