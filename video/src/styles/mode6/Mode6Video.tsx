import React from "react";
import { Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { SceneTransitionShell, ThemeFlipIris } from "../../motion";
import type { ExplainerProps } from "../../types";
import { Mode6SceneRenderer } from "./scenes";
import { resolveVisualAccent, VISUAL_THEME } from "./theme";
import { VisualCaptions } from "./VisualCaptions";
import { VisualStage } from "./VisualStage";

const VisualSceneWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <SceneTransitionShell enterFrames={10} exitFrames={7} pushFrom={0.985} pushTo={1.03} maxBlurPx={6}>
    {children}
  </SceneTransitionShell>
);

export const Mode6VisualVideo: React.FC<ExplainerProps> = ({
  audioFile,
  scenes,
  words,
  resolvedAssets,
  audioEnvelope,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const now = frame / fps;

  let activeIdx = 0;
  for (let i = 0; i < scenes.length; i++) {
    if (now >= scenes[i].start) {
      activeIdx = i;
    }
  }
  const activeScene = scenes[activeIdx];
  const prevScene = activeIdx > 0 ? scenes[activeIdx - 1] : undefined;
  const activeAccent = resolveVisualAccent(activeScene?.accentColor, activeIdx);
  const inverted = Boolean(activeScene?.invert);
  const prevInverted = Boolean(prevScene?.invert);
  const flipped = activeIdx > 0 && inverted !== prevInverted;
  const flipStart = activeScene ? Math.round(activeScene.start * fps) : 0;

  return (
    <div style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden" }}>
      {flipped ? (
        <div style={{ position: "absolute", inset: 0 }}>
          <VisualStage
            accent={resolveVisualAccent(prevScene?.accentColor, Math.max(0, activeIdx - 1))}
            inverted={prevInverted}
            audioEnvelope={audioEnvelope}
          />
        </div>
      ) : null}

      <ThemeFlipIris activeFlip={flipped} startFrame={flipStart} durationFrames={14}>
        <VisualStage accent={activeAccent} inverted={inverted} audioEnvelope={audioEnvelope}>
          {audioFile ? <Audio src={staticFile(audioFile)} /> : null}

          <div
            style={{
              position: "absolute",
              top: VISUAL_THEME.safeBox.top,
              left: VISUAL_THEME.safeBox.left,
              right: VISUAL_THEME.safeBox.right,
              bottom: VISUAL_THEME.safeBox.bottom,
              zIndex: 10,
            }}
          >
            {scenes.map((scene, idx) => {
              const baseFrom = Math.max(0, Math.round(scene.start * fps));
              const baseDur = Math.max(1, Math.round((scene.end - scene.start) * fps));
              const overlap = idx < scenes.length - 1 ? 5 : 0;
              const sceneAccent = resolveVisualAccent(scene.accentColor, idx);

              return (
                <Sequence key={idx} from={baseFrom} durationInFrames={baseDur + overlap}>
                  <VisualSceneWrapper>
                    <Mode6SceneRenderer
                      scene={scene}
                      accent={sceneAccent}
                      resolvedAssets={resolvedAssets}
                      audioEnvelope={audioEnvelope}
                    />
                  </VisualSceneWrapper>
                </Sequence>
              );
            })}
          </div>

          <VisualCaptions words={words} accent={activeAccent} inverted={inverted} />
        </VisualStage>
      </ThemeFlipIris>
    </div>
  );
};
