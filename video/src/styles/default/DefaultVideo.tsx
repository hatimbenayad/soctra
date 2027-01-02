import React from "react";
import { Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { SceneTransitionShell, ThemeFlipIris } from "../../motion";
import { CAIRO_FONT_FAMILY, hasRtlWords, isRtlText } from "../../utils/rtl";
import type { ExplainerProps, WordTiming } from "../../types";
import { HeaderText } from "./HeaderText";
import { DefaultSceneRenderer } from "./scenes";
import { TactileStage } from "./Stage";
import { DEFAULT_COLORS, DEFAULT_FONTS, DEFAULT_LAYOUT } from "./theme";

const TactileCaptions: React.FC<{ words: WordTiming[]; dark?: boolean }> = ({ words, dark = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (!words.length) return null;

  const now = frame / fps;
  const chunkSize = 4;
  let activeIdx = -1;
  for (let i = 0; i < words.length; i++) {
    if (now >= words[i].start && now <= words[i].end + 0.12) {
      activeIdx = i;
      break;
    }
    if (now >= words[i].start) {
      activeIdx = i;
    }
  }
  if (activeIdx < 0) return null;

  const chunkStart = Math.floor(activeIdx / chunkSize) * chunkSize;
  const chunk = words.slice(chunkStart, chunkStart + chunkSize);
  const rtl = hasRtlWords(chunk);

  if (rtl) {
    return (
      <div
        style={{
          position: "absolute",
          left: 92,
          right: 92,
          bottom: DEFAULT_LAYOUT.captionBottom,
          display: "flex",
          justifyContent: "center",
          zIndex: 35,
          pointerEvents: "none",
        }}
      >
        <div
          dir="rtl"
          style={{
            display: "block",
            direction: "rtl",
            unicodeBidi: "normal",
            textAlign: "center",
            lineHeight: 1.3,
            padding: "14px 28px",
            borderRadius: 20,
            backgroundColor: dark ? "rgba(15, 23, 42, 0.86)" : "rgba(255, 255, 255, 0.90)",
            border: `1.5px solid ${dark ? DEFAULT_COLORS.borderDark : DEFAULT_COLORS.borderLight}`,
            boxShadow: DEFAULT_COLORS.shadowSoft,
            maxWidth: "100%",
          }}
        >
          {chunk.map((w, idx) => {
            const isCurrent = chunkStart + idx === activeIdx;
            const isKey = Boolean(w.is_keyword);
            const color = isCurrent
              ? dark
                ? DEFAULT_COLORS.navyOnDark
                : DEFAULT_COLORS.navy
              : dark
                ? "#F8FAFC"
                : DEFAULT_COLORS.inkLight;
            return (
              <React.Fragment key={`${chunkStart + idx}-${w.word}`}>
                {idx > 0 ? " " : null}
                <span
                  style={{
                    fontFamily: isRtlText(w.word) ? CAIRO_FONT_FAMILY : DEFAULT_FONTS.sans,
                    fontSize: isCurrent ? 43 : 40,
                    fontWeight: isCurrent || isKey ? 800 : 600,
                    color,
                    display: "inline",
                  }}
                >
                  {w.word}
                </span>
              </React.Fragment>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        position: "absolute",
        left: 92,
        right: 92,
        bottom: DEFAULT_LAYOUT.captionBottom,
        display: "flex",
        justifyContent: "center",
        zIndex: 35,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          display: "inline-flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "8px 14px",
          padding: "14px 28px",
          borderRadius: 20,
          backgroundColor: dark ? "rgba(15, 23, 42, 0.86)" : "rgba(255, 255, 255, 0.90)",
          border: `1.5px solid ${dark ? DEFAULT_COLORS.borderDark : DEFAULT_COLORS.borderLight}`,
          boxShadow: DEFAULT_COLORS.shadowSoft,
        }}
      >
        {chunk.map((w, idx) => {
          const isCurrent = chunkStart + idx === activeIdx;
          const isKey = Boolean(w.is_keyword);
          const color = isCurrent
            ? dark
              ? DEFAULT_COLORS.navyOnDark
              : DEFAULT_COLORS.navy
            : dark
              ? "#F8FAFC"
              : DEFAULT_COLORS.inkLight;
          return (
            <span
              key={`${chunkStart + idx}-${w.word}`}
              style={{
                fontFamily: DEFAULT_FONTS.sans,
                fontSize: 40,
                fontWeight: isCurrent || isKey ? 800 : 600,
                color,
                transform: isCurrent ? "scale(1.06)" : "scale(1)",
                display: "inline-block",
              }}
            >
              {w.word}
            </span>
          );
        })}
      </div>
    </div>
  );
};

const TactileSceneWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <SceneTransitionShell enterFrames={10} exitFrames={7} pushFrom={0.985} pushTo={1.035} maxBlurPx={6}>
    {children}
  </SceneTransitionShell>
);

export const DefaultTactileVideo: React.FC<ExplainerProps> = ({
  audioFile,
  presenterImage,
  avatarCols,
  avatarRows,
  scenes,
  words,
  resolvedAssets,
  audioEnvelope,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const now = frame / fps;

  let activeIndex = 0;
  for (let i = 0; i < scenes.length; i++) {
    if (now >= scenes[i].start) {
      activeIndex = i;
    }
  }
  const activeScene = scenes[activeIndex] || scenes[0];
  const prevScene = activeIndex > 0 ? scenes[activeIndex - 1] : undefined;
  const isDarkFlip = Boolean(activeScene?.invert);
  const prevIsDark = Boolean(prevScene?.invert);
  const themeJustFlipped = activeIndex > 0 && isDarkFlip !== prevIsDark;
  const flipStartFrame = activeScene ? Math.round(activeScene.start * fps) : 0;

  return (
    <div style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden" }}>
      {themeJustFlipped ? (
        <div style={{ position: "absolute", inset: 0 }}>
          <TactileStage
            dark={prevIsDark}
            sceneCount={scenes.length}
            activeIndex={activeIndex}
            words={words}
            audioEnvelope={audioEnvelope}
          >
            <div />
          </TactileStage>
        </div>
      ) : null}

      <ThemeFlipIris activeFlip={themeJustFlipped} startFrame={flipStartFrame} durationFrames={14}>
        <TactileStage
          dark={isDarkFlip}
          sceneCount={scenes.length}
          activeIndex={activeIndex}
          presenterImage={presenterImage}
          avatarCols={avatarCols}
          avatarRows={avatarRows}
          words={words}
          audioEnvelope={audioEnvelope}
        >
          {audioFile ? <Audio src={staticFile(audioFile)} /> : null}

          {scenes.map((scene, idx) => {
            const baseFrom = Math.max(0, Math.round(scene.start * fps));
            const baseDur = Math.max(1, Math.round((scene.end - scene.start) * fps));
            const overlap = idx < scenes.length - 1 ? 5 : 0;
            const dark = Boolean(scene.invert);
            const revealFrame =
              scene.revealTime !== undefined
                ? Math.max(0, Math.round((scene.revealTime - scene.start) * fps))
                : undefined;
            return (
              <Sequence key={idx} from={baseFrom} durationInFrames={baseDur + overlap}>
                <HeaderText line1={scene.title} line2={scene.sublabel} dark={dark} revealFrame={revealFrame} />
                <div
                  style={{
                    position: "absolute",
                    top: DEFAULT_LAYOUT.stageTop,
                    bottom: DEFAULT_LAYOUT.stageBottom,
                    left: DEFAULT_LAYOUT.left,
                    right: DEFAULT_LAYOUT.right,
                    zIndex: 10,
                  }}
                >
                  <TactileSceneWrapper>
                    <DefaultSceneRenderer
                      scene={scene}
                      resolvedAssets={resolvedAssets}
                      audioEnvelope={audioEnvelope}
                    />
                  </TactileSceneWrapper>
                </div>
              </Sequence>
            );
          })}

          <TactileCaptions words={words} dark={isDarkFlip} />
        </TactileStage>
      </ThemeFlipIris>
    </div>
  );
};
