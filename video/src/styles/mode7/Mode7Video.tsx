import React from "react";
import { Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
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
  const baseDark = activeScene ? DARK_SCENE_TYPES.has(activeScene.type) : false;
  const dark = activeScene?.invert ? !baseDark : baseDark;
  const showCaptions = Boolean(activeScene && !CAPTION_HIDDEN_TYPES.has(activeScene.type));
  const activeFromFrame = activeScene ? Math.round(activeScene.start * fps) : 0;

  return (
    <CreatorStage dark={dark} accent={activeScene?.invert ? MODE7_COLORS.crimson : MODE7_COLORS.blueBrush}>
      {audioFile ? <Audio src={staticFile(audioFile)} /> : null}

      {scenes.map((scene, idx) => {
        const from = Math.max(0, Math.round(scene.start * fps));
        const durationInFrames = Math.max(1, Math.round((scene.end - scene.start) * fps));
        return (
          <Sequence key={`${idx}-${scene.type}`} from={from} durationInFrames={durationInFrames}>
            <CreatorSceneRenderer scene={scene} words={words} />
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
        poseStartFrame={activeFromFrame}
      />
    </CreatorStage>
  );
};
