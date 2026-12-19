import React from "react";
import { Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { ExplainerProps } from "../../types";
import { AppleCaptions } from "./AppleCaptions";
import { AppleStudioStage } from "./lighting";
import { AppleSceneRenderer } from "./scenes";
import { TalkingHeadLayer, type TalkingHeadMode } from "./TalkingHeadLayer";
import { APPLE_TOKENS, resolveAppleAccent } from "./theme";
import { AppleSceneTransition, type AppleTransitionKind } from "./transitions";

export const AppleKeynoteVideo: React.FC<ExplainerProps> = ({
  audioFile,
  sourceVideo,
  appleAccent,
  scenes,
  words,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const now = frame / fps;

  let activeScene = scenes[0];
  for (const s of scenes) {
    if (now >= s.start && now < s.end) {
      activeScene = s;
      break;
    }
  }

  const accent = resolveAppleAccent(activeScene?.accentColor ?? appleAccent);
  const inverted = Boolean(activeScene?.invert);
  const thMode: TalkingHeadMode =
    (activeScene?.talkingHeadMode as TalkingHeadMode | undefined) ?? (sourceVideo ? "pip_top" : "hidden");

  return (
    <AppleStudioStage accent={accent} inverted={inverted}>
      {audioFile ? <Audio src={staticFile(audioFile)} /> : null}

      <TalkingHeadLayer sourceVideo={sourceVideo} mode={thMode} accent={accent} />

      {/* Vertical 9:16 Safe Box: x 64..932 (868w), y 140..1310 (1170h) */}
      <div
        style={{
          position: "absolute",
          top: APPLE_TOKENS.safeBox.top,
          bottom: APPLE_TOKENS.safeBox.bottom,
          left: APPLE_TOKENS.safeBox.left,
          right: APPLE_TOKENS.safeBox.right,
          zIndex: 10,
        }}
      >
        {scenes.map((scene, idx) => {
          const baseFrom = Math.max(0, Math.round(scene.start * fps));
          const baseDur = Math.max(1, Math.round((scene.end - scene.start) * fps));
          const overlap = idx < scenes.length - 1 ? Math.round(fps * 0.16) : 0;
          const sceneAccent = resolveAppleAccent(scene.accentColor ?? appleAccent);
          const transitionKind: AppleTransitionKind =
            (scene.transition as AppleTransitionKind | undefined) ??
            (idx === 0 ? "focus_fade" : idx % 3 === 1 ? "match_zoom" : idx % 3 === 2 ? "mask_wipe" : "focus_fade");

          return (
            <Sequence key={idx} from={baseFrom} durationInFrames={baseDur + overlap}>
              <AppleSceneTransition kind={transitionKind} isFirst={idx === 0}>
                <AppleSceneRenderer scene={scene} accent={sceneAccent} />
              </AppleSceneTransition>
            </Sequence>
          );
        })}
      </div>

      <AppleCaptions words={words} accent={accent} inverted={inverted} />
    </AppleStudioStage>
  );
};
