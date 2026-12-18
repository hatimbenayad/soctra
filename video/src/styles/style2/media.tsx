import React from "react";
import { Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { gentleFloat, softSlideIn } from "./animations";
import { loadStyle2Fonts, STYLE2 } from "./theme";

/** Floating application or repository screenshot with realistic proportions and shadow. */
export const FloatingScreenshot: React.FC<{
  src: string;
  alt?: string;
  width?: number;
  delay?: number;
}> = ({ src, alt = "Application screenshot", width = 760, delay = 8 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = softSlideIn(frame, fps, delay, 0, 32);
  const floatY = gentleFloat(frame, 30, 6);

  return (
    <div
      style={{
        width,
        maxWidth: "100%",
        borderRadius: 14,
        overflow: "hidden",
        backgroundColor: STYLE2.colors.surface,
        border: `1.5px solid ${STYLE2.colors.hairline}`,
        boxShadow: STYLE2.colors.shadowAmbient,
        transform: `translateY(${enter.y + floatY}px) scale(${enter.scale})`,
        opacity: enter.opacity,
      }}
    >
      <Img src={staticFile(src)} alt={alt} style={{ width: "100%", height: "auto", display: "block" }} />
    </div>
  );
};

/** Realistic minimal Swiss desktop browser mockup supporting real screenshots or UI preview lines. */
export const BrowserMockup: React.FC<{
  url?: string;
  screenshot?: string;
  lines?: string[];
  accentTitle?: string;
  width?: number;
  delay?: number;
}> = ({ url = "local://workspace", screenshot, lines = [], accentTitle, width = 820, delay = 8 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadStyle2Fonts();
  const enter = softSlideIn(frame, fps, delay, 0, 36);
  const floatY = gentleFloat(frame, 32, 6);

  return (
    <div
      style={{
        width,
        maxWidth: "100%",
        borderRadius: 16,
        overflow: "hidden",
        backgroundColor: STYLE2.colors.surface,
        border: `1.5px solid ${STYLE2.colors.hairline}`,
        boxShadow: STYLE2.colors.shadowAmbient,
        transform: `translateY(${enter.y + floatY}px) scale(${enter.scale})`,
        opacity: enter.opacity,
      }}
    >
      {/* Minimal browser chrome bar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "14px 20px",
          borderBottom: `1px solid ${STYLE2.colors.hairline}`,
          backgroundColor: STYLE2.colors.surfaceAlt,
        }}
      >
        <div style={{ display: "flex", gap: 8 }}>
          <span style={{ width: 11, height: 11, borderRadius: "50%", backgroundColor: STYLE2.colors.coral }} />
          <span style={{ width: 11, height: 11, borderRadius: "50%", backgroundColor: STYLE2.colors.hairline }} />
          <span style={{ width: 11, height: 11, borderRadius: "50%", backgroundColor: STYLE2.colors.hairline }} />
        </div>
        <div
          style={{
            fontFamily: fonts.mono,
            fontSize: 20,
            color: STYLE2.colors.muted,
            padding: "4px 18px",
            borderRadius: 999,
            backgroundColor: STYLE2.colors.surface,
            border: `1px solid ${STYLE2.colors.hairline}`,
          }}
        >
          {url}
        </div>
        <div style={{ width: 42 }} />
      </div>

      {/* Viewport content */}
      {screenshot ? (
        <Img src={staticFile(screenshot)} style={{ width: "100%", height: "auto", display: "block" }} />
      ) : (
        <div style={{ padding: "30px 32px", display: "flex", flexDirection: "column", gap: 18 }}>
          {accentTitle ? (
            <div style={{ fontFamily: fonts.display, fontSize: 34, fontWeight: 700, color: STYLE2.colors.ink }}>
              {accentTitle}
            </div>
          ) : null}
          {lines.map((ln, idx) => (
            <div
              key={idx}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                padding: "14px 18px",
                borderRadius: 10,
                backgroundColor: idx === 0 ? STYLE2.colors.coralSoft : STYLE2.colors.bg,
                border: `1px solid ${idx === 0 ? STYLE2.colors.coral : STYLE2.colors.hairline}`,
                fontFamily: fonts.mono,
                fontSize: 24,
                color: STYLE2.colors.ink,
              }}
            >
              <span style={{ color: STYLE2.colors.coral, fontWeight: 700 }}>0{idx + 1}</span>
              <span>{ln}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/** Realistic 9:16 minimalist smartphone frame with gentle studio float. */
export const SmartphoneMockup: React.FC<{
  title?: string;
  screenshot?: string;
  items?: string[];
  width?: number;
  delay?: number;
}> = ({ title = "Mobile Preview", screenshot, items = [], width = 340, delay = 8 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = loadStyle2Fonts();
  const enter = softSlideIn(frame, fps, delay, 28, 24);
  const floatY = gentleFloat(frame, 26, 7);

  return (
    <div
      style={{
        width,
        maxWidth: "100%",
        borderRadius: 38,
        padding: 12,
        backgroundColor: "#141414",
        boxShadow: STYLE2.colors.shadowAmbient,
        transform: `translate(${enter.x}px, ${enter.y + floatY}px) scale(${enter.scale})`,
        opacity: enter.opacity,
      }}
    >
      <div
        style={{
          borderRadius: 28,
          overflow: "hidden",
          backgroundColor: STYLE2.colors.surface,
          minHeight: 460,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div style={{ display: "flex", justifyContent: "center", paddingTop: 12, paddingBottom: 14 }}>
          <div style={{ width: 84, height: 18, borderRadius: 99, backgroundColor: "#141414" }} />
        </div>
        {screenshot ? (
          <Img src={staticFile(screenshot)} style={{ width: "100%", height: "auto", display: "block" }} />
        ) : (
          <div style={{ padding: "12px 22px 28px", display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ fontFamily: fonts.display, fontSize: 30, fontWeight: 700, color: STYLE2.colors.ink }}>
              {title}
            </div>
            <div style={{ width: 40, height: 3, backgroundColor: STYLE2.colors.coral }} />
            {items.map((it, i) => (
              <div
                key={i}
                style={{
                  fontFamily: fonts.sans,
                  fontSize: 22,
                  fontWeight: 500,
                  color: STYLE2.colors.ink,
                  paddingBottom: 12,
                  borderBottom: `1px solid ${STYLE2.colors.hairline}`,
                }}
              >
                {it}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
