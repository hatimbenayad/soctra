import React from "react";
import { Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { SceneTransitionShell, ThemeFlipIris } from "../../motion";
import type { ExplainerProps, SceneSpec } from "../../types";
import { BorderlessCaptions } from "./BorderlessCaptions";
import { PresenterCharacter } from "./PresenterCharacter";
import { CreatorSceneRenderer } from "./scenes";
import { CreatorStage } from "./Stage";
import { MODE7_COLORS } from "./theme";

const DARK_SCENE_TYPES = new Set<SceneSpec["type"]>([
  "creator_ui_zoom",
  "creator_code_walkthrough",
  "creator_file_tree",
  "creator_split_reaction",
]);

const CAPTION_HIDDEN_TYPES = new Set<SceneSpec["type"]>([
  "creator_meme_hook",
  "creator_title_bumper",
  "creator_outro_cta",
]);

export const Mode7CreatorVideo: React.FC<ExplainerProps> = (props) => {
  const {
    audioFile,
    scenes,
    words,
    resolvedAssets,
    audioEnvelope,
    presenterImage,
    avatarCols,
    avatarRows,
    avatarBodiesImage,
    avatarBodiesCols,
    avatarBodiesRows,
    avatarEmotionsImage,
    avatarEmotionsCols,
    avatarEmotionsRows,
  } = props;
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const now = frame / fps;

  let activeIdx = 0;
  for (let i = 0; i < scenes.length; i++) {
    if (now >= scenes[i].start) activeIdx = i;
  }
  const activeScene = scenes[activeIdx];
  const prevScene = activeIdx > 0 ? scenes[activeIdx - 1] : undefined;
  const baseDark = activeScene ? DARK_SCENE_TYPES.has(activeScene.type) : false;
  const prevBaseDark = prevScene ? DARK_SCENE_TYPES.has(prevScene.type) : false;
  const dark = activeScene?.invert ? !baseDark : baseDark;
  const prevDark = prevScene?.invert ? !prevBaseDark : prevBaseDark;
  const flipped = activeIdx > 0 && dark !== prevDark;
  const flipStart = activeScene ? Math.round(activeScene.start * fps) : 0;
  const showCaptions = Boolean(activeScene && !CAPTION_HIDDEN_TYPES.has(activeScene.type));
  const activeFromFrame = activeScene ? Math.round(activeScene.start * fps) : 0;

  return (
    <div style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden" }}>
      {flipped ? (
        <div style={{ position: "absolute", inset: 0 }}>
          <CreatorStage dark={prevDark} accent={prevScene?.invert ? MODE7_COLORS.crimson : MODE7_COLORS.blueBrush}>
            <div />
          </CreatorStage>
        </div>
      ) : null}

      <ThemeFlipIris activeFlip={flipped} startFrame={flipStart} durationFrames={12}>
        <CreatorStage dark={dark} accent={activeScene?.invert ? MODE7_COLORS.crimson : MODE7_COLORS.blueBrush}>
          {audioFile ? <Audio src={staticFile(audioFile)} /> : null}

          {scenes.map((scene, idx) => {
            const from = Math.max(0, Math.round(scene.start * fps));
            const durationInFrames = Math.max(1, Math.round((scene.end - scene.start) * fps));
            const overlap = idx < scenes.length - 1 ? 4 : 0;
            return (
              <Sequence key={`${idx}-${scene.type}`} from={from} durationInFrames={durationInFrames + overlap}>
                <SceneTransitionShell enterFrames={8} exitFrames={5} pushFrom={0.99} pushTo={1.02} maxBlurPx={5}>
                  <CreatorSceneRenderer
                    scene={scene}
                    words={words}
                    resolvedAssets={resolvedAssets}
                    audioEnvelope={audioEnvelope}
                  />
                </SceneTransitionShell>
              </Sequence>
            );
          })}

          {showCaptions ? <BorderlessCaptions words={words} dark={dark} /> : null}

          <PresenterCharacter
            pose={activeScene?.avatarPose ?? (activeScene?.invert ? "pointing_one" : "neutral")}
            avatarScale={activeScene?.avatarScale ?? 1}
            presenterImage={presenterImage}
            presenterCols={avatarCols ?? 1}
            presenterRows={avatarRows ?? 1}
            bodiesImage={avatarBodiesImage}
            bodiesCols={avatarBodiesCols ?? 2}
            bodiesRows={avatarBodiesRows ?? 2}
            emotionsImage={avatarEmotionsImage}
            emotionsCols={avatarEmotionsCols ?? 3}
            emotionsRows={avatarEmotionsRows ?? 2}
            words={words}
            audioEnvelope={audioEnvelope}
            poseStartFrame={activeFromFrame}
          />
        </CreatorStage>
      </ThemeFlipIris>
    </div>
  );
};
