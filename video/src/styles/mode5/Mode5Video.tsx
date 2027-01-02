import React from "react";
import { Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { SceneTransitionShell } from "../../motion";
import type { ExplainerProps } from "../../types";
import { PaperStage } from "./PaperStage";
import { Mode5SceneRenderer } from "./scenes";
import { DESK_LAYOUT } from "./theme";
import { TopNarrativeCaptions } from "./TopNarrativeCaptions";

const DeskSceneWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <SceneTransitionShell enterFrames={10} exitFrames={7} pushFrom={0.99} pushTo={1.025} maxBlurPx={5}>
    {children}
  </SceneTransitionShell>
);

export const Mode5DeskVideo: React.FC<ExplainerProps> = ({
  audioFile,
  presenterImage,
  scenes,
  words,
  resolvedAssets,
  audioEnvelope,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const now = frame / fps;

  let activeScene = scenes[0];
  for (const s of scenes) {
    if (now >= s.start) {
      activeScene = s;
    }
  }

  const topComment = activeScene?.badge || activeScene?.sublabel || activeScene?.title;

  return (
    <PaperStage presenterImage={presenterImage}>
      {audioFile ? <Audio src={staticFile(audioFile)} /> : null}

      {/* Top-anchored narrative caption zone (// comment + mixed sans & crimson italic serif) */}
      <TopNarrativeCaptions words={words} comment={topComment} />

      {/* Center-lower desk prop stage */}
      <div
        style={{
          position: "absolute",
          left: DESK_LAYOUT.left,
          right: DESK_LAYOUT.right,
          top: DESK_LAYOUT.stageTop,
          bottom: DESK_LAYOUT.stageBottom,
          zIndex: 10,
        }}
      >
        {scenes.map((scene, idx) => {
          const baseFrom = Math.max(0, Math.round(scene.start * fps));
          const baseDur = Math.max(1, Math.round((scene.end - scene.start) * fps));
          const overlap = idx < scenes.length - 1 ? 5 : 0;
          return (
            <Sequence key={idx} from={baseFrom} durationInFrames={baseDur + overlap}>
              <DeskSceneWrapper>
                <Mode5SceneRenderer
                  scene={scene}
                  resolvedAssets={resolvedAssets}
                  audioEnvelope={audioEnvelope}
                />
              </DeskSceneWrapper>
            </Sequence>
          );
        })}
      </div>
    </PaperStage>
  );
};
