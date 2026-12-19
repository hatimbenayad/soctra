import React from "react";
import { Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { ExplainerProps } from "../../types";
import { PaperStage } from "./PaperStage";
import { Mode5SceneRenderer } from "./scenes";
import { DESK_LAYOUT, deskSpring } from "./theme";
import { TopNarrativeCaptions } from "./TopNarrativeCaptions";

const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

const DeskSceneWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const enter = deskSpring(frame, fps, 0, 210, 22);
  const exitStart = Math.max(8, durationInFrames - 6);
  const exitOpacity = interpolate(frame, [exitStart, durationInFrames], [1, 0], CLAMP);
  const subtleZoom = interpolate(frame, [0, Math.max(1, durationInFrames)], [0.99, 1.02], CLAMP);

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        opacity: interpolate(enter, [0, 0.3], [0, 1], CLAMP) * exitOpacity,
        transform: `translateY(${interpolate(enter, [0, 1], [18, 0], CLAMP)}px) scale(${subtleZoom})`,
      }}
    >
      {children}
    </div>
  );
};

export const Mode5DeskVideo: React.FC<ExplainerProps> = ({
  audioFile,
  presenterImage,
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
          const overlap = idx < scenes.length - 1 ? 4 : 0;
          return (
            <Sequence key={idx} from={baseFrom} durationInFrames={baseDur + overlap}>
              <DeskSceneWrapper>
                <Mode5SceneRenderer scene={scene} />
              </DeskSceneWrapper>
            </Sequence>
          );
        })}
      </div>
    </PaperStage>
  );
};
