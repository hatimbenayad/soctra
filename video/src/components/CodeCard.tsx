import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp } from "../anim";
import { THEME, type ThemePalette } from "../theme";

interface CodeCardProps {
  title: string;
  code?: string;
  language?: string;
  palette: ThemePalette;
}

const TOKEN_RE =
  /(#.*$|\/\/.*$)|("[^"]*"|'[^']*')|\b(from|import|def|return|print|class|const|let|await|async|if|else|for|in|as|with|True|False|None|new|function)\b|(\b\d+(?:\.\d+)?\b)/g;

const highlight = (line: string, palette: ThemePalette): React.ReactNode[] => {
  const out: React.ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const m of line.matchAll(TOKEN_RE)) {
    const idx = m.index ?? 0;
    if (idx > last) {
      out.push(<span key={key++}>{line.slice(last, idx)}</span>);
    }
    const [text, comment, str, keyword, num] = m;
    let color = palette.textPrimary;
    let fontStyle: "normal" | "italic" = "normal";
    if (comment) {
      color = palette.textSecondary;
      fontStyle = "italic";
    } else if (str) {
      color = palette.success;
    } else if (keyword) {
      color = palette.accent2;
    } else if (num) {
      color = palette.accent;
    }
    out.push(
      <span key={key++} style={{ color, fontStyle }}>
        {text}
      </span>,
    );
    last = idx + text.length;
  }
  if (last < line.length) {
    out.push(<span key={key++}>{line.slice(last)}</span>);
  }
  return out;
};

export const CodeCard: React.FC<CodeCardProps> = ({
  title,
  code = "",
  language = "txt",
  palette,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const lines = code.split("\n");
  const total = code.length;
  const startDelay = 14;
  const typeEnd = Math.max(startDelay + 24, Math.floor(durationInFrames * 0.62));
  const typed = Math.floor(interpolate(frame, [startDelay, typeEnd], [0, total], clamp));
  const doneTyping = typed >= total;

  let remaining = typed;
  let activeLine = 0;
  const visible = lines.map((line, i) => {
    const take = Math.max(0, Math.min(line.length, remaining));
    if (remaining >= 0 && remaining <= line.length) {
      activeLine = i;
    }
    remaining -= line.length + 1;
    return line.slice(0, take);
  });
  if (doneTyping) {
    activeLine = lines.length - 1;
  }
  const cursorOn = doneTyping ? Math.floor(frame / 15) % 2 === 0 : true;

  return (
    <div
      style={{
        width: "100%",
        backgroundColor: palette.codeBg,
        border: `2px solid ${palette.panelBorder}`,
        borderRadius: THEME.radius,
        overflow: "hidden",
        boxShadow: `0 24px 60px rgba(0, 0, 0, 0.4), 0 0 40px ${palette.glow}`,
      }}
    >
      {/* Window chrome */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 14,
          padding: "24px 30px",
          backgroundColor: palette.panelBg,
          borderBottom: `2px solid ${palette.panelBorder}`,
        }}
      >
        {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => (
          <div key={c} style={{ width: 20, height: 20, borderRadius: "50%", backgroundColor: c }} />
        ))}
        <span
          style={{
            marginLeft: 12,
            flex: 1,
            fontFamily: THEME.fonts.sans,
            fontSize: 32,
            fontWeight: 800,
            color: palette.textPrimary,
          }}
        >
          {title}
        </span>
        <span
          style={{
            fontFamily: THEME.fonts.mono,
            fontSize: 22,
            fontWeight: 800,
            color: palette.accentText,
            backgroundColor: palette.accent,
            padding: "6px 16px",
            borderRadius: 999,
            textTransform: "uppercase",
          }}
        >
          {language}
        </span>
      </div>

      {/* Code body */}
      <div style={{ padding: "28px 0 32px", fontFamily: THEME.fonts.mono, fontSize: 32, lineHeight: 1.55 }}>
        {lines.map((_, i) => {
          const isActive = i === activeLine && typed > 0;
          const shown = visible[i];
          const showCursor = i === activeLine && cursorOn && typed > 0;
          return (
            <div
              key={i}
              style={{
                display: "flex",
                minHeight: 50,
                alignItems: "center",
                backgroundColor: isActive ? palette.glow : "transparent",
                borderLeft: `5px solid ${isActive ? palette.accent : "transparent"}`,
                opacity: shown.length === 0 && !isActive ? 0.35 : 1,
              }}
            >
              <span
                style={{
                  width: 76,
                  flexShrink: 0,
                  textAlign: "right",
                  paddingRight: 24,
                  color: isActive ? palette.accent : palette.textSecondary,
                  opacity: 0.8,
                }}
              >
                {i + 1}
              </span>
              <span style={{ whiteSpace: "pre-wrap", wordBreak: "break-word", color: palette.textPrimary }}>
                {highlight(shown, palette)}
                {showCursor && (
                  <span
                    style={{
                      display: "inline-block",
                      width: 14,
                      height: 34,
                      marginLeft: 2,
                      verticalAlign: "middle",
                      backgroundColor: palette.accent,
                    }}
                  />
                )}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
